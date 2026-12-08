/**
 * Genera las imágenes fotorrealistas verticales (9:16) de una historia de terror
 * y las guarda en public/terror/<slug>/.
 *
 * Proveedores soportados (IMAGE_PROVIDER en .env o --proveedor=...):
 * - cloudflare (gratis: 10,000 Neurons/día en Workers AI con FLUX.2 Klein 4B + edición de toma previa)
 * - openai     (gpt-image-2.6-flare + /v1/images/edits)
 * Si no se fija IMAGE_PROVIDER, elige cloudflare si existen CLOUDFLARE_ACCOUNT_ID y CLOUDFLARE_API_TOKEN; si no, openai.
 *
 * Uso:
 *   npm run visuales:terror -- <slug>                (genera solo las tomas faltantes o modificadas)
 *   npm run visuales:terror -- <slug> --solo-plan    (diseña estiloVisual y tomas en guion.json sin generar imágenes)
 *   npm run visuales:terror -- <slug> --planificar   (rediseña estiloVisual y tomas aunque ya existan, sin tocar narración ni voz)
 *   npm run visuales:terror -- <slug> --bloque=2     (solo bloque N: 0 = gancho, 1.. = escenas)
 *   npm run visuales:terror -- <slug> --proveedor=cloudflare|openai
 *   npm run visuales:terror -- <slug> --resolucion=rapida|hd|full (Cloudflare FLUX.2: 576x1024, 768x1344 [defecto], 1088x1920)
 *   npm run visuales:terror -- <slug> --continuidad  (mantiene continuidad arquitectónica automática entre escenas del mismo escenario)
 *   npm run visuales:terror -- <slug> --calidad=low|medium|high  (solo OpenAI; por defecto medium)
 *   npm run visuales:terror -- <slug> --forzar       (regenera todas las imágenes ignorando caché)
 *
 * Si el guion es anterior y no tiene `tomas`, primero le pide a Claude que diseñe `estiloVisual` y `tomas`
 * SIN tocar la narración: así se reutiliza el audio ya generado sin volver a gastar voz.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { EscenarioTerror, EstiloTerror, EstiloVisualTerror, GuionTerror, TomaTerror } from '../src/types';
import { INSTRUCCIONES_VISUALES_TERROR } from './guion';
import {
  EstiloVisualTerrorSchema,
  TomaTerrorSchema,
  conReintentos,
  dirContenido,
  dirTerrorVisuales,
  escribirJson,
  fetchConReintentos,
  leerGuion,
  parsearGuion,
  requiereEnv,
  verificarTerror,
} from './lib';

const TAMANO_OPENAI = '1024x1536';
/** Resoluciones 9:16 múltiplos de 16 para Cloudflare FLUX.2 Klein 4B (`hd` = 768x1344 por defecto). */
export const RESOLUCIONES_CF = {
  rapida: { ancho: 576, alto: 1024 },
  hd: { ancho: 768, alto: 1344 },
  full: { ancho: 1088, alto: 1920 },
} as const;
export type ResolucionCF = keyof typeof RESOLUCIONES_CF;
const CALIDADES = ['low', 'medium', 'high'] as const;
type Calidad = (typeof CALIDADES)[number];

export const resolucionCloudflare = (
  arg?: string,
  env: Record<string, string | undefined> = process.env,
): { nombre: ResolucionCF; ancho: number; alto: number } => {
  const elegido = (arg || env.CLOUDFLARE_IMAGE_SIZE || 'hd').toLowerCase().trim();
  if (elegido === 'rapida' || elegido === 'hd' || elegido === 'full') {
    return { nombre: elegido, ...RESOLUCIONES_CF[elegido] };
  }
  throw new Error(`Resolución Cloudflare no válida: "${elegido}". Usa: ${Object.keys(RESOLUCIONES_CF).join(', ')}`);
};

export const PROVEEDORES_IMAGEN = ['cloudflare', 'openai'] as const;
export type ProveedorImagen = (typeof PROVEEDORES_IMAGEN)[number];

/** Elige el proveedor de imágenes según bandera, IMAGE_PROVIDER o llaves presentes en el entorno. */
export const proveedorImagenes = (
  arg?: string,
  env: Record<string, string | undefined> = process.env,
): ProveedorImagen => {
  const elegido = (arg || env.IMAGE_PROVIDER || '').toLowerCase().trim();
  if (elegido === 'cloudflare' || elegido === 'openai') return elegido;
  if (elegido) throw new Error(`Proveedor de imágenes no válido: "${elegido}". Usa: ${PROVEEDORES_IMAGEN.join(', ')}`);
  if (env.CLOUDFLARE_ACCOUNT_ID && env.CLOUDFLARE_API_TOKEN) return 'cloudflare';
  return 'openai';
};

/** Detecta el formato real de un buffer de imagen por sus bytes mágicos. */
export const formatoDeImagen = (buf: Buffer): { ext: 'png' | 'webp' | 'jpg'; mime: string } => {
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return { ext: 'jpg', mime: 'image/jpeg' };
};

/** Prefijo fotográfico por estética para que todas las tomas mantengan textura de cámara real. */
export const ESTILO_PROMPT_PREFIJO: Record<EstiloTerror, string> = {
  cine: 'Photorealistic 35mm horror cinema film still, dark atmospheric moody lighting, shallow depth of field, natural film grain, realistic practical lights',
  vhs: 'Photorealistic found-footage night camcorder video still, raw imperfect natural lighting, candid real-life atmosphere, slight low-light sensor noise',
  cctv: 'Photorealistic fixed high-angle night vision security camera still, infrared low-light surveillance perspective, monochrome green-tinted night exposure, deep shadowy corners',
};

const REGLAS_SEGURIDAD_IMAGEN =
  'Full-bleed edge-to-edge borderless vertical photograph filling the entire 9:16 frame, no black bars, no letterboxing, no borders, no phone UI, no status bar, no icons, no readable text, no watermarks. Atmospheric psychological suspense only, no gore, no blood.';

export const promptCompleto = (toma: TomaTerror, estilo?: EstiloVisualTerror): string => {
  const estetica = estilo?.estetica ?? 'cine';
  // El sujeto específico de la toma va primero para que la biblia solo guíe la fotografía y nunca invada la escena
  const partes = [toma.prompt, ESTILO_PROMPT_PREFIJO[estetica], estilo?.biblia, REGLAS_SEGURIDAD_IMAGEN].filter(Boolean);
  return partes.join('. ').replace(/\.\s*\./g, '.');
};

export const promptEdicion = (toma: TomaTerror, estilo?: EstiloVisualTerror): string => {
  const estetica = estilo?.estetica ?? 'cine';
  return [
    'Edit this exact photograph while strictly preserving the same camera angle, room architecture, furniture, framing, and lighting style.',
    `Apply only this exact change naturally integrated into the shadows and depth of the scene: ${toma.prompt}.`,
    `Style: ${ESTILO_PROMPT_PREFIJO[estetica]}.`,
    REGLAS_SEGURIDAD_IMAGEN,
  ]
    .filter(Boolean)
    .join(' ');
};

/**
 * Prompt de continuidad arquitectónica: conserva paredes, materiales, iluminación y atmósfera
 * de una toma previa del mismo escenario, pero permite un ángulo o encuadre nuevo.
 */
export const promptContinuidad = (toma: TomaTerror, estilo?: EstiloVisualTerror): string => {
  const estetica = estilo?.estetica ?? 'cine';
  return [
    'Using this reference photograph strictly for location continuity (keep the same architectural materials, wall textures, color temperature, and atmosphere), generate a new vertical photograph with the following framing and subject:',
    `${toma.prompt}.`,
    `Style: ${ESTILO_PROMPT_PREFIJO[estetica]}.`,
    estilo?.biblia,
    REGLAS_SEGURIDAD_IMAGEN,
  ]
    .filter(Boolean)
    .join(' ');
};

export const huellaToma = (
  modelo: string,
  perfil: string,
  prompt: string,
  huellaBase?: string,
): string => createHash('sha256').update(JSON.stringify([modelo, perfil, prompt, huellaBase ?? null])).digest('hex');

class ErrorApi extends Error {
  constructor(
    public estado: number,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

const esTemporal = (e: any) => {
  if (!(e instanceof ErrorApi)) return true;
  if (e.estado >= 500) return true;
  if (e.estado === 429) return !/insufficient_quota|credit_balance_exhausted|quota|neurons/i.test(e.message);
  return false;
};

// ── OpenAI Images ────────────────────────────────────────────────────────────

async function leerBufferOpenAI(res: Response): Promise<Buffer> {
  if (!res.ok) throw new ErrorApi(res.status, `OpenAI Images (${res.status}): ${await res.text()}`);
  const data: any = await res.json();
  const item = data?.data?.[0];
  if (item?.b64_json) return Buffer.from(item.b64_json, 'base64');
  if (item?.url) {
    const imgRes = await fetch(item.url);
    if (!imgRes.ok) throw new ErrorApi(imgRes.status, `Descarga de imagen (${imgRes.status})`);
    return Buffer.from(await imgRes.arrayBuffer());
  }
  throw new Error('OpenAI no devolvió datos de imagen (ni b64_json ni url).');
}

async function generarOpenAI(prompt: string, modelo: string, calidad: Calidad): Promise<Buffer> {
  const res = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${requiereEnv('OPENAI_API_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: modelo,
      prompt,
      n: 1,
      size: TAMANO_OPENAI,
      quality: calidad,
      output_format: 'webp',
    }),
  });
  return leerBufferOpenAI(res);
}

async function editarOpenAI(imagenBase: Buffer, prompt: string, modelo: string, calidad: Calidad): Promise<Buffer> {
  const { ext, mime } = formatoDeImagen(imagenBase);
  const form = new FormData();
  form.append('model', modelo);
  form.append('prompt', prompt);
  form.append('size', TAMANO_OPENAI);
  form.append('quality', calidad);
  form.append('output_format', 'webp');
  form.append('image', new Blob([new Uint8Array(imagenBase)], { type: mime }), `base.${ext}`);

  const res = await fetch('https://api.openai.com/v1/images/edits', {
    method: 'POST',
    headers: { Authorization: `Bearer ${requiereEnv('OPENAI_API_KEY')}` },
    body: form,
  });
  return leerBufferOpenAI(res);
}

// ── Cloudflare Workers AI (FLUX) ─────────────────────────────────────────────

export const usaMultipartCloudflare = (modelo: string) => /flux-2/i.test(modelo);

async function leerBufferCloudflare(res: Response): Promise<Buffer> {
  if (!res.ok) throw new ErrorApi(res.status, `Cloudflare Workers AI (${res.status}): ${await res.text()}`);
  const tipo = (res.headers.get('content-type') || '').toLowerCase();
  if (tipo.startsWith('image/')) return Buffer.from(await res.arrayBuffer());
  const data: any = await res.json();
  if (data?.success === false) {
    throw new ErrorApi(res.status || 400, `Cloudflare Workers AI: ${JSON.stringify(data.errors ?? data)}`);
  }
  const b64: string | undefined = data?.result?.image ?? data?.image;
  if (b64) return Buffer.from(b64, 'base64');
  throw new Error(`Cloudflare Workers AI no devolvió imagen: ${JSON.stringify(data).slice(0, 220)}`);
}

async function generarCloudflare(
  prompt: string,
  modelo: string,
  imagenBase?: Buffer,
  ancho: number = RESOLUCIONES_CF.hd.ancho,
  alto: number = RESOLUCIONES_CF.hd.alto,
): Promise<Buffer> {
  const accountId = requiereEnv('CLOUDFLARE_ACCOUNT_ID').trim();
  const apiToken = requiereEnv('CLOUDFLARE_API_TOKEN').trim();
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${modelo}`;

  if (usaMultipartCloudflare(modelo)) {
    const form = new FormData();
    form.append('prompt', prompt);
    form.append('width', String(ancho));
    form.append('height', String(alto));
    if (imagenBase) {
      const { ext, mime } = formatoDeImagen(imagenBase);
      form.append('input_image_0', new Blob([new Uint8Array(imagenBase)], { type: mime }), `base.${ext}`);
    }
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiToken}` },
      body: form,
    });
    return leerBufferCloudflare(res);
  }

  // Modelos JSON (p. ej. @cf/black-forest-labs/flux-1-schnell)
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ prompt, steps: 4 }),
  });
  return leerBufferCloudflare(res);
}

// ── Planificación visual con Claude (para guiones sin `tomas`) ───────────────

const PlanTomasSchema = z.object({
  estiloVisual: EstiloVisualTerrorSchema,
  gancho: z
    .array(TomaTerrorSchema)
    .min(1)
    .max(2)
    .refine((ts) => ts.slice(1).every((t) => !!t.clave), 'Desde la segunda toma del gancho se requiere clave')
    .refine((ts) => !ts[0]?.editarAnterior, 'La primera toma del gancho no puede llevar editarAnterior'),
  escenas: z.array(
    z
      .array(TomaTerrorSchema)
      .min(1)
      .max(3)
      .refine((ts) => ts.slice(1).every((t) => !!t.clave), 'Desde la segunda toma de cada escena se requiere clave')
      .refine((ts) => !ts[0]?.editarAnterior, 'La primera toma de cada escena no puede llevar editarAnterior'),
  ),
});

/**
 * Diseña `estiloVisual` y `tomas` para un guion de terror ya existente usando Claude,
 * SIN modificar ni una letra de las narraciones (mantiene intacto el audio y timing.json).
 */
async function planificarTomas(guion: GuionTerror): Promise<GuionTerror> {
  const apiKey = requiereEnv('ANTHROPIC_API_KEY');
  const modelo = process.env.CLAUDE_MODEL || 'claude-sonnet-5-5';
  const sistema = `Eres director de fotografía de un canal de TikTok de historias de terror fotorrealistas.
Te doy un guion de terror ya grabado con voz. Tu trabajo es diseñar ÚNICAMENTE su plan visual ("estiloVisual" y las "tomas" del gancho y de cada escena), SIN cambiar la historia ni las narraciones.

Reglas:
${INSTRUCCIONES_VISUALES_TERROR}
- "escenas" en tu respuesta debe tener EXACTAMENTE el mismo número de elementos y en el mismo orden que las escenas del guion recibido.
- Cada "clave" de una toma DEBE copiarse TAL CUAL de la narración de ese bloque, respetando el orden en que se dicen.
- Alinea los cambios de toma con los momentos más inquietantes o con los eventos ya definidos del bloque.

Responde SOLO con un objeto JSON válido, sin texto adicional:
{"estiloVisual":{"estetica":"cine","biblia":"...","camaraEtiqueta":"..."},"gancho":[{"prompt":"...","camara":"acercar"}],"escenas":[[{"prompt":"...","camara":"acercar"},{"prompt":"...","clave":"...","transicion":"apagon","editarAnterior":true}]]}`;

  const resumen = {
    tema: guion.tema,
    gancho: {
      titulo: guion.gancho.titulo,
      narracion: guion.gancho.narracion,
      escenario: guion.gancho.escenario,
      luz: guion.gancho.luz ?? 'luna',
      eventos: guion.gancho.eventos ?? [],
    },
    escenas: guion.escenas.map((e, i) => ({
      indice: i + 1,
      titulo: e.titulo,
      narracion: e.narracion,
      escenario: e.escenario,
      luz: e.luz ?? 'luna',
      eventos: e.eventos ?? [],
      impacto: e.impacto,
    })),
  };

  const mensajes: { role: 'user' | 'assistant'; content: string }[] = [
    { role: 'user', content: `Diseña el plan visual fotorrealista para este guion:\n${JSON.stringify(resumen, null, 2)}` },
  ];

  let actualizado: GuionTerror | undefined;
  for (let intento = 1; ; intento++) {
    const res = await fetchConReintentos('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
        ...(process.env.ANTHROPIC_WORKSPACE_ID ? { 'anthropic-workspace-id': process.env.ANTHROPIC_WORKSPACE_ID } : {}),
      },
      body: JSON.stringify({
        model: modelo,
        max_tokens: 12000,
        output_config: { effort: 'medium' },
        system: sistema,
        messages: mensajes,
      }),
    });
    if (!res.ok) throw new Error(`Error de Anthropic (${res.status}): ${await res.text()}`);
    const data: any = await res.json();
    const texto: string = data.content?.map((c: any) => c.text ?? '').join('') ?? '';
    const json = texto.slice(texto.indexOf('{'), texto.lastIndexOf('}') + 1);

    let problema: string | undefined;
    try {
      const plan = PlanTomasSchema.parse(JSON.parse(json));
      if (plan.escenas.length !== guion.escenas.length) {
        problema = `Debes devolver exactamente ${guion.escenas.length} arreglos en "escenas" (devolviste ${plan.escenas.length}).`;
      } else {
        const candidato: GuionTerror = {
          ...guion,
          estiloVisual: plan.estiloVisual,
          gancho: { ...guion.gancho, tomas: plan.gancho },
          escenas: guion.escenas.map((e, i) => ({ ...e, tomas: plan.escenas[i] })),
        };
        actualizado = parsearGuion(candidato) as GuionTerror;
        const avisos = verificarTerror(actualizado).filter((a) => a.includes('(toma '));
        if (avisos.length) problema = `Corrige estas claves de tomas (cópialas tal cual de la narración):\n${avisos.join('\n')}`;
      }
    } catch (e: any) {
      problema = Array.isArray(e?.issues)
        ? e.issues.map((i: { path: PropertyKey[]; message: string }) => `${i.path.map(String).join('.')}: ${i.message}`).join('\n')
        : e.message;
    }

    if (!problema && actualizado) return actualizado;
    if (intento >= 3) {
      if (actualizado) {
        console.warn('⚠ Plan visual guardado con avisos:', problema);
        return actualizado;
      }
      throw new Error(`No se pudo planificar las tomas tras ${intento} intentos: ${problema}`);
    }
    console.warn(`⚠ Intento ${intento} de plan visual falló (${problema?.split('\n')[0]}); reintentando con Claude…`);
    mensajes.push({ role: 'assistant', content: texto }, { role: 'user', content: `Corrige esto y responde de nuevo SOLO con el JSON completo:\n${problema}` });
  }
}

type EntradaManifiesto = { huella: string; archivo: string; proveedor: ProveedorImagen; modo: 'generacion' | 'edicion' | 'continuidad' };
type Manifiesto = Record<string, EntradaManifiesto>;

async function main() {
  const args = process.argv.slice(2);
  const slug = args.find((a) => !a.startsWith('--'));
  if (!slug) {
    throw new Error(
      'Uso: npm run visuales:terror -- <slug> [--proveedor=cloudflare|openai] [--resolucion=rapida|hd|full] [--continuidad] [--solo-plan] [--planificar] [--bloque=N] [--calidad=low|medium|high] [--forzar]',
    );
  }
  const forzar = args.includes('--forzar');
  const soloPlan = args.includes('--solo-plan');
  const replanificar = args.includes('--planificar');
  const continuidadAuto = args.includes('--continuidad');
  const bloqueFiltroArg = args.find((a) => a.startsWith('--bloque='))?.split('=')[1];
  const bloqueFiltro = bloqueFiltroArg !== undefined ? Number(bloqueFiltroArg) : undefined;
  const provArg = args.find((a) => a.startsWith('--proveedor='))?.split('=')[1];
  const proveedor = proveedorImagenes(provArg);
  const resArg = args.find((a) => a.startsWith('--resolucion='))?.split('=')[1];
  const resCF = resolucionCloudflare(resArg);

  const calidadArg = (args.find((a) => a.startsWith('--calidad='))?.split('=')[1] || process.env.OPENAI_IMAGE_QUALITY || 'medium').toLowerCase();
  if (!(CALIDADES as readonly string[]).includes(calidadArg)) {
    throw new Error(`Calidad no válida: "${calidadArg}". Usa: ${CALIDADES.join(', ')}`);
  }
  const calidad = calidadArg as Calidad;
  const modelo =
    proveedor === 'cloudflare'
      ? process.env.CLOUDFLARE_IMAGE_MODEL || '@cf/black-forest-labs/flux-2-klein-4b'
      : process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2.6-flare';
  const perfil = proveedor === 'cloudflare' ? `${proveedor}:${resCF.ancho}x${resCF.alto}` : `${proveedor}:${calidad}:${TAMANO_OPENAI}`;
  const soportaEdicion = proveedor === 'openai' || usaMultipartCloudflare(modelo);

  const g = leerGuion(slug);
  if (g.canal !== 'terror') throw new Error(`"${slug}" es del canal "${g.canal ?? 'fiestas'}", no de terror.`);
  let guion: GuionTerror = g;

  const rutaGuion = path.join(dirContenido(slug), 'guion.json');
  const faltaPlan = !guion.estiloVisual || !guion.gancho.tomas?.length || guion.escenas.some((e) => !e.tomas?.length);
  if (faltaPlan || replanificar) {
    console.log(`  Diseñando plan visual fotorrealista para "${slug}" con Claude (sin tocar la narración ni la voz)…`);
    guion = await planificarTomas(guion);
    escribirJson(rutaGuion, guion);
    console.log(`✔ Plan visual (${guion.estiloVisual?.estetica}) guardado en content/${slug}/guion.json`);
  }

  if (soloPlan) {
    const total = (guion.gancho.tomas?.length ?? 0) + guion.escenas.reduce((a, e) => a + (e.tomas?.length ?? 0), 0);
    console.log(`  ${total} tomas planeadas. Revísalas en content/${slug}/guion.json y corre: npm run visuales:terror -- ${slug}`);
    return;
  }

  const dir = dirTerrorVisuales(slug);
  mkdirSync(dir, { recursive: true });
  const rutaManifiesto = path.join(dir, '.manifiesto.json');
  const manifiesto: Manifiesto = existsSync(rutaManifiesto) ? JSON.parse(readFileSync(rutaManifiesto, 'utf8')) : {};

  const bloques = [
    { indice: 0, nombre: 'Gancho', escenario: guion.gancho.escenario, tomas: guion.gancho.tomas ?? [] },
    ...guion.escenas.map((e, i) => ({ indice: i + 1, nombre: `Escena ${i + 1} (${e.titulo})`, escenario: e.escenario, tomas: e.tomas ?? [] })),
  ];

  console.log(
    `  Proveedor: ${proveedor} · modelo: ${modelo} · ${proveedor === 'cloudflare' ? `${resCF.ancho}x${resCF.alto} (${resCF.nombre})` : calidad} · estética: ${guion.estiloVisual?.estetica ?? 'cine'}`,
  );
  let generadas = 0;
  let reutilizadas = 0;
  /** Primera foto de cada escenario en la historia para continuidad arquitectónica entre escenas. */
  const refPorEscenario: Partial<Record<EscenarioTerror, { archivo: string; huella: string }>> = {};

  for (const bloque of bloques) {
    let archivoAnterior: string | undefined;
    let huellaAnterior: string | undefined;

    for (let j = 0; j < bloque.tomas.length; j++) {
      const toma = bloque.tomas[j];
      const claveSlot = `b${bloque.indice}-t${j}`;

      // Si filtramos por --bloque=N, igual registramos referencias ya existentes en bloques previos
      if (bloqueFiltro !== undefined && bloque.indice !== bloqueFiltro) {
        const prev = manifiesto[claveSlot];
        const prevAbs = prev?.archivo ? path.join(dir, prev.archivo) : undefined;
        if (j === 0 && prevAbs && existsSync(prevAbs) && !refPorEscenario[bloque.escenario]) {
          refPorEscenario[bloque.escenario] = { archivo: prevAbs, huella: prev.huella };
        }
        continue;
      }

      const usaEdicion = !!toma.editarAnterior && soportaEdicion && !!archivoAnterior && existsSync(archivoAnterior);
      const refEsc = refPorEscenario[bloque.escenario];
      const usaContinuidad =
        !usaEdicion &&
        soportaEdicion &&
        !!refEsc &&
        existsSync(refEsc.archivo) &&
        (!!toma.referenciaEscenario || (continuidadAuto && j === 0 && bloque.indice > 0));

      const archivoBase = usaEdicion ? archivoAnterior : usaContinuidad ? refEsc?.archivo : undefined;
      const huellaBase = usaEdicion ? huellaAnterior : usaContinuidad ? refEsc?.huella : undefined;
      const prompt = usaEdicion
        ? promptEdicion(toma, guion.estiloVisual)
        : usaContinuidad
          ? promptContinuidad(toma, guion.estiloVisual)
          : toma.editarAnterior && j > 0
            ? promptCompleto({ ...toma, prompt: `${bloque.tomas[j - 1].prompt}. Now: ${toma.prompt}` }, guion.estiloVisual)
            : promptCompleto(toma, guion.estiloVisual);
      const huella = huellaToma(modelo, perfil, prompt, huellaBase);

      const enCache = manifiesto[claveSlot];
      const rutaCacheAbs = enCache?.archivo ? path.join(dir, enCache.archivo) : undefined;
      if (!forzar && enCache?.huella === huella && rutaCacheAbs && existsSync(rutaCacheAbs)) {
        toma.imagen = `terror/${slug}/${enCache.archivo}`;
        archivoAnterior = rutaCacheAbs;
        huellaAnterior = huella;
        if (j === 0 && !refPorEscenario[bloque.escenario]) {
          refPorEscenario[bloque.escenario] = { archivo: rutaCacheAbs, huella };
        }
        reutilizadas++;
        console.log(`  [${bloque.indice}.${j}] ${enCache.archivo} · en caché`);
        continue;
      }

      const etiquetaModo = usaEdicion ? 'edición' : usaContinuidad ? 'continuidad' : 'nueva';
      process.stdout.write(`  [${bloque.indice}.${j}] ${bloque.nombre} → ${claveSlot} (${etiquetaModo})… `);
      let buf: Buffer;
      let modoReal: 'generacion' | 'edicion' | 'continuidad' = usaEdicion ? 'edicion' : usaContinuidad ? 'continuidad' : 'generacion';

      if (archivoBase) {
        try {
          const baseBuf = readFileSync(archivoBase);
          buf = await conReintentos(
            () =>
              proveedor === 'cloudflare'
                ? generarCloudflare(prompt, modelo, baseBuf, resCF.ancho, resCF.alto)
                : editarOpenAI(baseBuf, prompt, modelo, calidad),
            esTemporal,
          );
        } catch (e: any) {
          console.warn(`\n    ⚠ ${usaEdicion ? 'Edición' : 'Continuidad'} falló (${e.message.slice(0, 140)}); generando toma completa…`);
          modoReal = 'generacion';
          const fallbackPrompt =
            usaEdicion && j > 0
              ? promptCompleto({ ...toma, prompt: `${bloque.tomas[j - 1].prompt}. Now: ${toma.prompt}` }, guion.estiloVisual)
              : promptCompleto(toma, guion.estiloVisual);
          buf = await conReintentos(
            () =>
              proveedor === 'cloudflare'
                ? generarCloudflare(fallbackPrompt, modelo, undefined, resCF.ancho, resCF.alto)
                : generarOpenAI(fallbackPrompt, modelo, calidad),
            esTemporal,
          );
        }
      } else {
        buf = await conReintentos(
          () =>
            proveedor === 'cloudflare'
              ? generarCloudflare(prompt, modelo, undefined, resCF.ancho, resCF.alto)
              : generarOpenAI(prompt, modelo, calidad),
          esTemporal,
        );
      }

      const { ext } = formatoDeImagen(buf);
      const nombreArchivo = `${claveSlot}.${ext}`;
      const rutaAbs = path.join(dir, nombreArchivo);
      writeFileSync(rutaAbs, buf);
      toma.imagen = `terror/${slug}/${nombreArchivo}`;
      manifiesto[claveSlot] = { huella, archivo: nombreArchivo, proveedor, modo: modoReal };
      escribirJson(rutaManifiesto, manifiesto);
      escribirJson(rutaGuion, guion);
      archivoAnterior = rutaAbs;
      huellaAnterior = huella;
      if (j === 0 && !refPorEscenario[bloque.escenario]) {
        refPorEscenario[bloque.escenario] = { archivo: rutaAbs, huella };
      }
      generadas++;
      console.log(`listo → ${nombreArchivo} (${Math.round(buf.length / 1024)} KB)`);
    }
  }

  escribirJson(rutaGuion, guion);
  console.log(`✔ Tomas listas en public/terror/${slug}/ (${generadas} generadas, ${reutilizadas} reutilizadas).`);
  console.log(`  Siguiente: npm run fotos -- ${slug}   o   npm run render -- ${slug}`);
}

if (require.main === module) {
  main().catch((e) => {
    console.error('✖', e.message);
    process.exit(1);
  });
}

/**
 * Busca noticias de tecnología nuevas y hace sus videos solo: elige → guion → voz → render.
 * Pensado para correr programado (npm run programar), pero también a mano:
 *   npm run noticias                 corre todo (respeta maxPorDia de config/noticias.json)
 *   npm run noticias -- --prueba     solo lee los feeds y muestra qué noticia elegiría Claude (no gasta voz ni render)
 *   npm run noticias -- --feeds      solo lee los feeds (sin llaves, sin costo)
 *   npm run noticias -- --sin-render hace guion y voz, sin render
 *   npm run noticias -- --sin-voz    corre flujo completo sin gastar ElevenLabs (genera preview.mp4 + portada)
 *   npm run noticias -- --forzar     ignora el límite diario
 *
 * Estado: content/.noticias.json guarda las noticias ya usadas para no repetirlas.
 * Aviso opcional: AVISO_WEBHOOK_URL en .env (Discord, Slack o cualquier webhook que acepte JSON).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { RAIZ, dirContenido, escribirJson, fetchConReintentos, requiereEnv, slugify } from './lib';

type Config = { maxPorDia: number; porCorrida: number; horasAtras: number; feeds: { nombre: string; url: string }[] };
type Noticia = { titulo: string; link: string; medio: string; fecha?: Date; resumen: string };
type Usada = { link: string; titulo: string; tema: string; slug: string; fecha: string; estado: 'ok' | 'error'; error?: string };
type Estado = { usadas: Usada[] };

const args = process.argv.slice(2);
const PRUEBA = args.includes('--prueba');
const SOLO_FEEDS = args.includes('--feeds');
const SIN_RENDER = args.includes('--sin-render');
const SIN_VOZ = args.includes('--sin-voz');
const FORZAR = args.includes('--forzar');

const CONFIG: Config = JSON.parse(readFileSync(path.join(RAIZ, 'config', 'noticias.json'), 'utf8'));
const F_ESTADO = path.join(RAIZ, 'content', '.noticias.json');
const DIR_OUT = path.join(RAIZ, 'out');
const F_CANDADO = path.join(DIR_OUT, 'noticias.lock');
const AGENTE = 'Mozilla/5.0 (compatible; bot-video-creator/1.0)';

const log = (...m: unknown[]) => console.log(`[${new Date().toLocaleString('es-MX')}]`, ...m);
const hoy = () => new Date().toLocaleDateString('sv-SE'); // AAAA-MM-DD en hora local

// ───────────── RSS / Atom sin dependencias ─────────────

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decodificar = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTIDADES[n.toLowerCase()] ?? m);
const sinEtiquetas = (html: string) =>
  decodificar(decodificar(html).replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
const etiqueta = (xml: string, ...nombres: string[]) => {
  for (const n of nombres) {
    const m = xml.match(new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`, 'i'));
    if (m) return m[1];
  }
  return '';
};

export const parsearFeed = (xml: string, medio: string): Noticia[] =>
  (xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) ?? []).map((it) => {
    const linkAtom = it.match(/<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i) ?? it.match(/<link[^>]*href=["']([^"']+)["']/i);
    const link = sinEtiquetas(etiqueta(it, 'link')) || linkAtom?.[1] || sinEtiquetas(etiqueta(it, 'guid'));
    const fechaTxt = sinEtiquetas(etiqueta(it, 'pubDate', 'published', 'updated', 'dc:date'));
    const fecha = fechaTxt ? new Date(fechaTxt) : undefined;
    return {
      titulo: sinEtiquetas(etiqueta(it, 'title')),
      link: decodificar(link).trim(),
      medio,
      fecha: fecha && !isNaN(+fecha) ? fecha : undefined,
      resumen: sinEtiquetas(etiqueta(it, 'description', 'summary', 'content:encoded', 'content')).slice(0, 400),
    };
  });

const leerFeeds = async (): Promise<Noticia[]> => {
  const res = await Promise.all(
    CONFIG.feeds.map(async (f) => {
      try {
        const r = await fetch(f.url, { headers: { 'user-agent': AGENTE }, signal: AbortSignal.timeout(20_000) });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const items = parsearFeed(await r.text(), f.nombre);
        log(`  ${f.nombre}: ${items.length} noticias`);
        return items;
      } catch (e: any) {
        log(`  ⚠ ${f.nombre}: no se pudo leer (${e.message})`);
        return [];
      }
    }),
  );
  return res.flat();
};

export type InfoRepoGithub = {
  nombre: string;
  descripcion: string;
  lenguaje?: string;
  estrellas: number;
  tags?: string[];
};

const URL_IMAGEN_BASURA =
  /(\.svg(\?|$)|\.gif(\?|$)|^data:|\/(logos?|icons?|avatars?|gravatar|badges?|emojis?|spinner|placeholder|pixel|tracking|share|banners?|ads?|doubleclick)[._/-]|1x1|blank\.)/i;

const resolverUrl = (raw: string, baseUrl: string): string | null => {
  const limpia = decodificar(raw).trim();
  if (!limpia || limpia.startsWith('data:')) return null;
  try {
    const u = new URL(limpia, baseUrl);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
};

const claveImagen = (u: string) =>
  u
    .replace(/[?#].*$/, '')
    .replace(/[-_](?:\d{2,4}x\d{2,4}|scaled|thumb|small|medium|large)(?=\.[a-z0-9]+$)/i, '')
    .toLowerCase();

/**
 * Extrae imágenes editoriales candidatas de un HTML:
 * 1) og:image / twitter:image (casi siempre la foto principal limpia del artículo)
 * 2) imágenes dentro de <article>, descartando iconos, logos, avatars, pixeles y duplicados redimensionados.
 */
export const extraerImagenesHtml = (html: string, baseUrl: string): string[] => {
  const candidatas: string[] = [];
  const vistas = new Set<string>();
  const agregar = (raw?: string) => {
    if (!raw) return;
    const u = resolverUrl(raw, baseUrl);
    if (!u || URL_IMAGEN_BASURA.test(u)) return;
    const clave = claveImagen(u);
    if (vistas.has(clave)) return;
    vistas.add(clave);
    candidatas.push(u);
  };

  // 1) Meta tags OpenGraph / Twitter Card (en cualquier orden de atributos)
  for (const m of html.matchAll(/<meta\s+[^>]*>/gi)) {
    const tag = m[0];
    if (!/(?:property|name)\s*=\s*["'](?:og:image(?::secure_url)?|twitter:image(?::src)?)["']/i.test(tag)) continue;
    const c = tag.match(/content\s*=\s*["']([^"']+)["']/i)?.[1];
    agregar(c);
  }

  // 2) Imágenes dentro de <article> (prioriza data-src / src de tamaño editorial)
  const cuerpo = html.match(/<article[\s\S]*<\/article>/i)?.[0] ?? '';
  for (const m of cuerpo.matchAll(/<img\s+[^>]*>/gi)) {
    const tag = m[0];
    const wAttr = Number(tag.match(/\bwidth\s*=\s*["']?(\d+)/i)?.[1] ?? 0);
    if (wAttr > 0 && wAttr < 360) continue;
    const src =
      tag.match(/\bdata-(?:lazy-)?src\s*=\s*["']([^"']+)["']/i)?.[1] ??
      tag.match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1];
    agregar(src);
    if (candidatas.length >= 6) break;
  }

  return candidatas.slice(0, 6);
};

const RUTAS_NO_REPO = new Set([
  'topics', 'explore', 'trending', 'sponsors', 'orgs', 'marketplace', 'features', 'pricing', 'about',
  'login', 'signup', 'settings', 'notifications', 'pulls', 'issues', 'site', 'security', 'blog',
  'docs', 'enterprise', 'team', 'customer-stories', 'collections', 'events', 'readme', 'search',
]);

/** Detecta un repositorio `owner/repo` en la URL de la noticia o en enlaces del artículo. */
export const extraerRepoGithub = (url: string, html?: string): string | undefined => {
  const buscar = (texto: string) => {
    for (const m of texto.matchAll(/https?:\/\/(?:www\.)?github\.com\/([a-z0-9_.-]+)\/([a-z0-9_.-]+)(?:[/?#"'\s<]|$)/gi)) {
      const owner = m[1];
      const repo = m[2].replace(/\.git$/i, '');
      if (RUTAS_NO_REPO.has(owner.toLowerCase()) || !repo || repo.startsWith('.')) continue;
      return `${owner}/${repo}`;
    }
    return undefined;
  };
  return buscar(url) ?? (html ? buscar(html.match(/<article[\s\S]*<\/article>/i)?.[0] ?? html) : undefined);
};

/** Lee formato y dimensiones reales (px) directamente de un buffer PNG, JPEG o WebP sin dependencias. */
export const medidasImagen = (buf: Buffer): { ext: 'png' | 'jpg' | 'webp'; ancho: number; alto: number } | null => {
  if (buf.length < 24) return null;

  // PNG: firma 8 bytes + IHDR width/height en bytes 16..23
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    const ancho = buf.readUInt32BE(16);
    const alto = buf.readUInt32BE(20);
    return ancho > 0 && alto > 0 ? { ext: 'png', ancho, alto } : null;
  }

  // WebP: RIFF....WEBP + chunk VP8 / VP8L / VP8X
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP' && buf.length >= 30) {
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8X') {
      const ancho = 1 + buf.readUIntLE(24, 3);
      const alto = 1 + buf.readUIntLE(27, 3);
      return ancho > 0 && alto > 0 ? { ext: 'webp', ancho, alto } : null;
    }
    if (chunk === 'VP8 ' && buf[23] === 0x9d && buf[24] === 0x01 && buf[25] === 0x2a) {
      const ancho = buf.readUInt16LE(26) & 0x3fff;
      const alto = buf.readUInt16LE(28) & 0x3fff;
      return ancho > 0 && alto > 0 ? { ext: 'webp', ancho, alto } : null;
    }
    if (chunk === 'VP8L' && buf[20] === 0x2f) {
      const bits = buf.readUInt32LE(21);
      const ancho = (bits & 0x3fff) + 1;
      const alto = ((bits >> 14) & 0x3fff) + 1;
      return ancho > 0 && alto > 0 ? { ext: 'webp', ancho, alto } : null;
    }
    return null;
  }

  // JPEG: 0xFF 0xD8 + búsqueda de marcador SOF0/SOF1/SOF2
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = buf[i + 1];
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        const alto = buf.readUInt16BE(i + 5);
        const ancho = buf.readUInt16BE(i + 7);
        return ancho > 0 && alto > 0 ? { ext: 'jpg', ancho, alto } : null;
      }
      if (i + 3 >= buf.length) break;
      const len = buf.readUInt16BE(i + 2);
      if (len < 2) break;
      i += 2 + len;
    }
  }
  return null;
};

export const leerRepoGithub = async (ownerRepo: string): Promise<InfoRepoGithub | undefined> => {
  try {
    const headers: Record<string, string> = { 'user-agent': AGENTE, accept: 'application/vnd.github+json' };
    if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    const r = await fetch(`https://api.github.com/repos/${ownerRepo}`, { headers, signal: AbortSignal.timeout(12_000) });
    if (!r.ok) return undefined;
    const d: any = await r.json();
    if (!d?.full_name || typeof d.stargazers_count !== 'number') return undefined;
    return {
      nombre: String(d.full_name).slice(0, 38),
      descripcion: String(d.description || 'Proyecto open source en GitHub').slice(0, 120),
      lenguaje: d.language ? String(d.language).slice(0, 20) : undefined,
      estrellas: d.stargazers_count,
      tags: Array.isArray(d.topics) ? d.topics.map((t: unknown) => String(t).slice(0, 18)).filter(Boolean).slice(0, 4) : undefined,
    };
  } catch {
    return undefined;
  }
};

/** Descarga hasta `max` fotos reales válidas en `public/noticias/<slug>/` y devuelve rutas relativas a `public/`. */
export const descargarImagenesNoticia = async (urls: string[], slug: string, max = 2): Promise<string[]> => {
  if (!urls.length) return [];
  const dir = path.join(RAIZ, 'public', 'noticias', slug);
  const guardadas: string[] = [];

  for (const u of urls) {
    if (guardadas.length >= max) break;
    try {
      const r = await fetch(u, { headers: { 'user-agent': AGENTE, accept: 'image/webp,image/png,image/jpeg,*/*;q=0.8' }, signal: AbortSignal.timeout(15_000) });
      if (!r.ok) continue;
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 10_000 || buf.length > 10_000_000) continue;
      const meta = medidasImagen(buf);
      if (!meta) continue;
      const ratio = meta.ancho / meta.alto;
      if (meta.ancho < 480 || meta.alto < 250 || ratio > 2.8 || ratio < 0.45) continue;
      mkdirSync(dir, { recursive: true });
      const nombre = `foto-${guardadas.length + 1}.${meta.ext}`;
      writeFileSync(path.join(dir, nombre), buf);
      guardadas.push(`noticias/${slug}/${nombre}`);
    } catch {
      // Imagen inaccesible o bloqueada por hotlink: simplemente probamos la siguiente
    }
  }
  return guardadas;
};

/** Lee texto, imágenes editoriales candidatas y posible repo GitHub en una sola petición HTTP. */
export const leerArticuloConMedios = async (
  url: string,
): Promise<{ titulo?: string; texto?: string; imagenesUrl: string[]; repoGithub?: string }> => {
  try {
    const r = await fetch(url, { headers: { 'user-agent': AGENTE }, signal: AbortSignal.timeout(20_000) });
    if (!r.ok) return { imagenesUrl: [], repoGithub: extraerRepoGithub(url) };
    const htmlCrudo = await r.text();
    const imagenesUrl = extraerImagenesHtml(htmlCrudo, url);
    const repoGithub = extraerRepoGithub(url, htmlCrudo);
    const titulo = sinEtiquetas(htmlCrudo.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '') || undefined;
    const html = htmlCrudo.replace(/<(script|style|noscript|svg|nav|footer|aside|form)[\s\S]*?<\/\1>/gi, ' ');
    const cuerpo = html.match(/<article[\s\S]*<\/article>/i)?.[0] ?? html;
    const parrafos = (cuerpo.match(/<p[\s>][\s\S]*?<\/p>/gi) ?? []).map(sinEtiquetas).filter((p, i, xs) => p.length > 60 && xs.indexOf(p) === i);
    const texto = parrafos.join('\n\n').slice(0, 9000);
    return { titulo, texto: texto.length > 300 ? texto : undefined, imagenesUrl, repoGithub };
  } catch {
    return { imagenesUrl: [], repoGithub: extraerRepoGithub(url) };
  }
};

/** Texto principal de un artículo (sus párrafos), para que el guion no invente. */
export const leerArticulo = async (url: string): Promise<string | undefined> => (await leerArticuloConMedios(url)).texto;

// ───────────── Estado ─────────────

const normalizarLink = (l: string) => l.replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase();
const leerEstado = (): Estado => (existsSync(F_ESTADO) ? JSON.parse(readFileSync(F_ESTADO, 'utf8')) : { usadas: [] });
const guardarEstado = (e: Estado) => escribirJson(F_ESTADO, e);

// ───────────── Claude elige ─────────────

// Elegir titulares es una clasificación sencilla: Haiku cuesta una fracción de centavo. El guion sigue con CLAUDE_MODEL.
const MODELO_ELEGIR = process.env.CLAUDE_MODEL_ELEGIR || 'claude-haiku-5-5';

const llamarClaude = async (system: string, contenido: string, maxTokens = 8000): Promise<string> => {
  const res = await fetchConReintentos('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${requiereEnv('ANTHROPIC_API_KEY')}`,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
      ...(process.env.ANTHROPIC_WORKSPACE_ID ? { 'anthropic-workspace-id': process.env.ANTHROPIC_WORKSPACE_ID } : {}),
    },
    body: JSON.stringify({
      model: MODELO_ELEGIR,
      // Haiku 5.5 piensa antes de responder y eso cuenta en max_tokens: margen amplio, solo se cobra lo usado.
      max_tokens: maxTokens,
      output_config: { effort: 'low' },
      system,
      messages: [{ role: 'user', content: contenido }],
    }),
  });
  if (!res.ok) throw new Error(`Error de la API (${res.status}): ${await res.text()}`);
  const data: any = await res.json();
  if (data.stop_reason === 'max_tokens') log('⚠ La respuesta de Claude se cortó por max_tokens.');
  return data.content?.map((c: any) => c.text ?? '').join('') ?? '';
};

const SISTEMA_ELEGIR = `Eres el editor de un canal de TikTok en español de México sobre noticias de tecnología para público general (y gente que programa).
De una lista de titulares eliges las noticias que mejor funcionarían como video corto.

Buenas: lanzamientos y anuncios grandes (IA, celulares, consolas, apps populares), caídas de servicios masivos, cambios que afectan a usuarios comunes, seguridad y filtraciones relevantes, movimientos fuertes de empresas tech, noticias curiosas que generan conversación.
Malas: reseñas, ofertas y descuentos, guías o tutoriales, artículos de opinión, rumores sin fuente, notas muy técnicas o de nicho, política sin ángulo tecnológico, tragedias, temas que ya se cubrieron (te paso la lista).
Si varios titulares son la misma historia, cuenta como una sola: elige el que parezca tener más información.
Si ninguna vale la pena, no elijas ninguna: es mejor no publicar que publicar relleno.

Responde SOLO con JSON:
{"elegidas":[{"id":3,"tema":"Título corto en español de la noticia (máx 60 caracteres, sirve como nombre del video)","motivo":"por qué funciona en TikTok"}]}`;

const elegir = async (candidatas: Noticia[], cuantas: number, yaHechos: string[]) => {
  const lista = candidatas
    .map((n, i) => `${i}. [${n.medio}${n.fecha ? `, hace ${Math.round((Date.now() - +n.fecha) / 3.6e6)} h` : ''}] ${n.titulo}${n.resumen ? ` — ${n.resumen.slice(0, 160)}` : ''}`)
    .join('\n');
  const texto = await llamarClaude(
    SISTEMA_ELEGIR,
    `Elige hasta ${cuantas} noticia(s).\n\nTemas ya cubiertos (no repetir la misma historia):\n${yaHechos.slice(-40).map((t) => `- ${t}`).join('\n') || '(ninguno)'}\n\nTitulares:\n${lista}`,
  );
  const json = JSON.parse(texto.slice(texto.indexOf('{'), texto.lastIndexOf('}') + 1));
  return (json.elegidas ?? [])
    .filter((e: any) => Number.isInteger(e.id) && candidatas[e.id] && typeof e.tema === 'string' && e.tema.trim())
    .slice(0, cuantas)
    .map((e: any) => ({ noticia: candidatas[e.id], tema: e.tema.trim() as string, motivo: String(e.motivo ?? '') }));
};

// ───────────── Pasos del video ─────────────

const correr = (script: string, ...a: string[]) =>
  execFileSync('npx', ['tsx', '--env-file-if-exists=.env', `scripts/${script}.ts`, ...a], {
    stdio: 'inherit',
    cwd: RAIZ,
    shell: process.platform === 'win32',
  });

const avisar = async (mensaje: string) => {
  const url = process.env.AVISO_WEBHOOK_URL;
  if (!url) return;
  try {
    await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ content: mensaje, text: mensaje }) });
  } catch (e: any) {
    log('⚠ No se pudo enviar el aviso:', e.message);
  }
};

/** Evita que dos corridas (la de la mañana atrasada y la de la tarde) choquen. */
const tomarCandado = () => {
  mkdirSync(DIR_OUT, { recursive: true });
  if (existsSync(F_CANDADO) && Date.now() - statSync(F_CANDADO).mtimeMs < 3 * 3.6e6) {
    // Si el proceso que lo creó ya no existe (se cerró la terminal, Ctrl+C), el candado está huérfano.
    const pid = Number(readFileSync(F_CANDADO, 'utf8'));
    let vivo = false;
    try {
      process.kill(pid, 0);
      vivo = true;
    } catch {}
    if (vivo) return false;
  }
  writeFileSync(F_CANDADO, String(process.pid));
  return true;
};

async function main() {
  log('Leyendo feeds…');
  const todas = await leerFeeds();
  const estado = leerEstado();
  const usadas = new Set(estado.usadas.map((u) => normalizarLink(u.link)));
  const limite = Date.now() - CONFIG.horasAtras * 3.6e6;

  const vistas = new Set<string>();
  const candidatas = todas
    .filter((n) => n.titulo && n.link && (!n.fecha || +n.fecha >= limite) && !usadas.has(normalizarLink(n.link)))
    .filter((n) => {
      const k = normalizarLink(n.link);
      return vistas.has(k) ? false : (vistas.add(k), true);
    })
    .sort((a, b) => +(b.fecha ?? 0) - +(a.fecha ?? 0))
    .slice(0, 80);
  log(`${candidatas.length} noticias nuevas de las últimas ${CONFIG.horasAtras} h.`);

  if (SOLO_FEEDS) {
    for (const n of candidatas.slice(0, 30)) console.log(`  · [${n.medio}] ${n.titulo}`);
    return;
  }

  const hechasHoy = estado.usadas.filter((u) => u.estado === 'ok' && u.fecha.startsWith(hoy())).length;
  const restantes = FORZAR ? CONFIG.porCorrida : Math.min(CONFIG.porCorrida, CONFIG.maxPorDia - hechasHoy);
  if (restantes <= 0) return log(`Ya van ${hechasHoy} video(s) hoy (máximo ${CONFIG.maxPorDia}). Nada que hacer.`);
  if (!candidatas.length) return log('No hay noticias nuevas.');

  const yaHechos = [...estado.usadas.map((u) => u.tema), ...readdirSync(path.join(RAIZ, 'content')).filter((d) => !d.startsWith('.'))];
  const elegidas = await elegir(candidatas, restantes, yaHechos);
  if (!elegidas.length) return log('Claude no encontró ninguna noticia que valga un video. Se intenta en la siguiente corrida.');

  for (const { noticia, tema, motivo } of elegidas) {
    const slug = slugify(tema);
    log(`▶ ${tema}\n    ${noticia.medio}: ${noticia.link}\n    Por qué: ${motivo}`);
    if (PRUEBA) continue;

    const registro: Usada = { link: noticia.link, titulo: noticia.titulo, tema, slug, fecha: new Date().toLocaleString('sv-SE'), estado: 'ok' };
    try {
      if (existsSync(path.join(dirContenido(slug), 'guion.json'))) throw new Error(`Ya existe content/${slug}: se omite para no sobrescribirlo`);
      const { texto, imagenesUrl, repoGithub } = await leerArticuloConMedios(noticia.link);
      log(texto ? `  Artículo leído (${texto.length} caracteres).` : '  ⚠ No se pudo leer el artículo: el guion usará solo el titular y el resumen.');
      const imagenes = await descargarImagenesNoticia(imagenesUrl, slug, 2);
      if (imagenes.length) log(`  Imágenes reales guardadas (${imagenes.length}): ${imagenes.join(', ')}`);
      const github = repoGithub ? await leerRepoGithub(repoGithub) : undefined;
      if (github) log(`  Repo GitHub detectado: ${github.nombre} (★ ${github.estrellas})`);

      const fuente = {
        titulo: noticia.titulo,
        medio: noticia.medio,
        link: noticia.link,
        fecha: noticia.fecha?.toLocaleDateString('es-MX', { dateStyle: 'long' }),
        resumen: noticia.resumen,
        texto,
        ...(imagenes.length ? { imagenes } : {}),
        ...(github ? { github } : {}),
      };
      const fFuente = path.join(dirContenido(slug), 'fuente.json');
      escribirJson(fFuente, fuente);

      correr('guion', `--noticia=${path.relative(RAIZ, fFuente)}`, tema);
      if (!SIN_VOZ) correr('voz', slug);
      if (!SIN_RENDER) {
        correr('render', ...(SIN_VOZ ? [slug, '--sin-voz'] : [slug]));
        try {
          correr('portada', slug);
        } catch (e: any) {
          log(`  ⚠ No se pudo generar la portada automática (${e.message})`);
        }
      }
      const destino = SIN_RENDER ? `content/${slug}` : SIN_VOZ ? `out/${slug}-preview.mp4` : `out/${slug}.mp4`;
      log(`✔ Listo: ${destino}`);
      if (!SIN_VOZ) await avisar(`🎬 Video nuevo listo para revisar: ${tema}\n${destino}\nFuente: ${noticia.link}`);
    } catch (e: any) {
      registro.estado = 'error';
      registro.error = String(e.message).slice(0, 300);
      log(`✖ Falló "${tema}": ${registro.error}`);
      await avisar(`⚠ El bot no pudo hacer el video "${tema}": ${registro.error}`);
    }
    // Se marca como usada aunque falle, para no reintentar la misma noticia en cada corrida.
    estado.usadas.push(registro);
    guardarEstado(estado);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  if (!tomarCandado()) {
    log('Otra corrida sigue en curso (out/noticias.lock). Si no es así, borra ese archivo.');
    process.exit(0);
  }
  main()
    .catch((e) => {
      log('✖', e.message);
      process.exitCode = 1;
    })
    .finally(() => rmSync(F_CANDADO, { force: true }));
}

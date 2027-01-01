/**
 * Genera la voz IA de cada bloque del guion y guarda las duraciones reales.
 * Uso: npm run voz -- <slug>            (reutiliza los bloques cuyo texto no cambió)
 *      npm run voz -- <slug> --forzar   (genera todo otra vez)
 * Proveedor según TTS_PROVIDER en .env: "openai" (default) o "elevenlabs".
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Alineacion, palabrasDeAlineacion } from '../src/subtitulos';
import { Canal, Palabra, PersonajeComedia } from '../src/types';
import { canalDe, conReintentos, dirAudio, dirContenido, duracionAudio, escribirJson, leerGuion, narraciones, requiereEnv, vozDeCanal, vozDePersonaje } from './lib';

const INSTRUCCIONES: Record<Canal, string> = {
  fiestas:
    'Habla en español de México, con tono cálido, alegre y cercano, como una mamá que comparte un tip con una amiga. Ritmo ágil pero claro.',
  codigo:
    'Habla en español de México, como un profesor joven y paciente que explica programación a alguien que empieza. Claro, con energía, sin prisa en los conceptos clave.',
  terror:
    'Habla en español de México, como un narrador de historias de terror a media noche. Voz grave, baja y pausada, casi un susurro en los momentos de tensión. Deja silencios antes de lo que da miedo.',
  oracion:
    'Habla en español de México, como quien guía una oración en voz baja: cálido, sereno y pausado, con fe y sin dramatismo. Deja pausas breves entre frases.',
  comedia:
    'Habla en español de México, en tono natural de comedia de oficina entre programadores. Expresivo, con buen ritmo cómico.',
  cerrajeria:
    'Habla en español de México como un maestro cerrajero e ingeniero mecánico en un documental técnico: voz grave, serena, precisa y fascinante, con pausas breves al revelar datos curiosos.',
};

const INSTRUCCIONES_COMEDIA: Record<PersonajeComedia, string> = {
  junior: 'Habla en español de México como un programador junior de 23 años nervioso, acelerado y un poco en pánico tratando de justificarse.',
  pm: 'Habla en español de México como un Project Manager corporativo estresado, serio y urgente revisando su tablet.',
  senior: 'Habla en español de México como un programador senior veterano de 50 años, voz grave, cansada, sarcástica y completamente imperturbable.',
  qa: 'Habla en español de México como una ingeniera de QA de 27 años brillante, irónica, tranquila y con una pizca de picardía al encontrar bugs imposibles.',
  cliente: 'Habla en español de México como un empresario cliente VIP de 48 años excesivamente entusiasta, confiado y desconectado de la realidad técnica.',
};

const VOZ_OPENAI_COMEDIA: Record<PersonajeComedia, string> = {
  junior: 'echo',
  pm: 'alloy',
  senior: 'onyx',
  qa: 'nova',
  cliente: 'fable',
};

/**
 * Sin voice_settings: ElevenLabs usa los ajustes guardados de la voz elegida, como en su web.
 * Antes se forzaban stability/similarity/style y la voz sonaba distinta y más "leída" que en la web.
 */
const AJUSTES_ELEVENLABS = 'ajustes-de-la-voz';

/** previous_text/next_text dan continuidad entre bloques, pero eleven_v3 todavía los rechaza (400 unsupported_model). */
const aceptaContexto = (modelo: string) => !modelo.startsWith('eleven_v3');

type Contexto = { antes?: string; despues?: string };

type Resultado = { audio: Buffer; palabras?: Palabra[] };
type EntradaManifiesto = { huella: string; palabras?: Palabra[] };

/** Error de la API con su código, para decidir si vale la pena reintentar. */
class ErrorApi extends Error {
  constructor(
    public estado: number,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

// Sin estado es un fallo de red; 429 y 5xx son temporales. Nada de esto generó audio cobrable.
const esTemporal = (e: any) => !(e instanceof ErrorApi) || e.estado === 429 || e.estado >= 500;

/** Voz por canal (ver vozDeCanal): terror siempre usa ELEVENLABS_VOICE_ID_TERROR y programación nunca la usa. */
const vozElevenLabs = (canal: Canal) => vozDeCanal(canal);

const modeloOpenAI = () => process.env.OPENAI_TTS_MODEL || 'gpt-4o-mini-tts';
/** Con OpenAI, terror puede tener su propia voz (OPENAI_TTS_VOICE_TERROR); por defecto "onyx", la más grave. */
const vozOpenAI = (canal: Canal) =>
  canal === 'terror'
    ? process.env.OPENAI_TTS_VOICE_TERROR || 'onyx'
    : canal === 'cerrajeria'
      ? process.env.OPENAI_TTS_VOICE_CERRAJERIA || 'onyx'
      : process.env.OPENAI_TTS_VOICE || 'coral';
/** eleven_v4: el que el usuario usaba en sus primeros videos; expresivo y acepta contexto entre bloques. */
const modeloElevenLabs = () => process.env.ELEVENLABS_MODEL || 'eleven_v4';

async function ttsOpenAI(texto: string, canal: Canal, personaje?: PersonajeComedia): Promise<Resultado> {
  const res = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: { Authorization: `Bearer ${requiereEnv('OPENAI_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: modeloOpenAI(),
      voice: personaje ? VOZ_OPENAI_COMEDIA[personaje] : vozOpenAI(canal),
      input: texto,
      instructions: personaje ? INSTRUCCIONES_COMEDIA[personaje] : INSTRUCCIONES[canal],
      response_format: 'mp3',
    }),
  });
  if (!res.ok) throw new ErrorApi(res.status, `OpenAI TTS (${res.status}): ${await res.text()}`);
  return { audio: Buffer.from(await res.arrayBuffer()) };
}

const pedirElevenLabs = (ruta: string, texto: string, voiceId: string, contexto: Contexto = {}) => {
  const modelo = modeloElevenLabs();
  const conContexto = aceptaContexto(modelo) ? { previous_text: contexto.antes || undefined, next_text: contexto.despues || undefined } : {};
  return fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}${ruta}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': requiereEnv('ELEVENLABS_API_KEY'), 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: texto, model_id: modelo, ...conContexto }),
  });
};

async function ttsElevenLabs(texto: string, voiceId: string, contexto: Contexto = {}): Promise<Resultado> {
  const res = await pedirElevenLabs('/with-timestamps', texto, voiceId, contexto);
  if (res.ok) {
    const datos: { audio_base64: string; alignment?: Alineacion } = await res.json();
    return {
      audio: Buffer.from(datos.audio_base64, 'base64'),
      palabras: datos.alignment ? palabrasDeAlineacion(datos.alignment) : undefined,
    };
  }
  if (res.status === 401 || res.status === 403 || esTemporal(new ErrorApi(res.status, ''))) {
    throw new ErrorApi(res.status, `ElevenLabs (${res.status}): ${await res.text()}`);
  }
  // Si el modelo no da tiempos por palabra, se genera normal y el subtítulo se reparte por longitud.
  const simple = await pedirElevenLabs('', texto, voiceId, contexto);
  if (!simple.ok) throw new ErrorApi(simple.status, `ElevenLabs (${simple.status}): ${await simple.text()}`);
  return { audio: Buffer.from(await simple.arrayBuffer()) };
}

async function main() {
  const args = process.argv.slice(2);
  const slug = args.find((a) => !a.startsWith('--'));
  if (!slug) throw new Error('Uso: npm run voz -- <slug> [--forzar]');
  const forzar = args.includes('--forzar');
  const guion = leerGuion(slug);
  const canal = canalDe(guion);
  const proveedor = (process.env.TTS_PROVIDER || 'openai').toLowerCase();
  const esEleven = proveedor === 'elevenlabs';
  const hablantes: (PersonajeComedia | undefined)[] =
    guion.canal === 'comedia'
      ? [guion.gancho.hablante, ...guion.escenas.map((e) => e.hablante), guion.cierre.hablante ?? 'junior']
      : narraciones(guion).map(() => undefined);

  if (guion.canal === 'comedia' && esEleven) {
    const usados = [...new Set(hablantes.filter((h): h is PersonajeComedia => Boolean(h)))];
    const faltan = usados.filter((p) => !vozDePersonaje(p).propia);
    console.log(`  Canal comedia · multi-voz ElevenLabs (${usados.length} personajes: ${usados.join(', ')})`);
    if (faltan.length) {
      console.log(`  Tip: puedes personalizar ELEVENLABS_VOICE_ID_${faltan.map((p) => p.toUpperCase()).join(' / _')} en .env (usando voz distinta por defecto para invitados).`);
    }
  } else {
    const vozBase = esEleven ? vozElevenLabs(canal) : vozOpenAI(canal);
    console.log(`  Canal ${canal} · voz ${vozBase}`);
  }

  const firmaDe = (p?: PersonajeComedia) =>
    esEleven
      ? [proveedor, p ? vozDePersonaje(p).id : vozElevenLabs(canal), modeloElevenLabs(), AJUSTES_ELEVENLABS]
      : [proveedor, p ? VOZ_OPENAI_COMEDIA[p] : vozOpenAI(canal), modeloOpenAI(), p ? INSTRUCCIONES_COMEDIA[p] : INSTRUCCIONES[canal]];
  const huellaDe = (texto: string, p?: PersonajeComedia) => createHash('sha256').update(JSON.stringify([...firmaDe(p), texto])).digest('hex');

  const dir = dirAudio(slug);
  mkdirSync(dir, { recursive: true });
  const fManifiesto = path.join(dir, 'manifiesto.json');

  // Se cargan en memoria antes de escribir: un bloque pudo cambiar de posición en el guion.
  const anteriores: (EntradaManifiesto & { audio: Buffer })[] = [];
  if (!forzar && existsSync(fManifiesto)) {
    const manifiesto: EntradaManifiesto[] = JSON.parse(readFileSync(fManifiesto, 'utf8'));
    manifiesto.forEach((m, i) => {
      const f = path.join(dir, `bloque-${i}.mp3`);
      if (m && existsSync(f)) anteriores.push({ ...m, audio: readFileSync(f) });
    });
  }

  const textos = narraciones(guion);
  const manifiesto: EntradaManifiesto[] = [];
  const duraciones: number[] = [];
  let ahorrados = 0;

  for (let i = 0; i < textos.length; i++) {
    const p = hablantes[i];
    process.stdout.write(`  Voz bloque ${i + 1}/${textos.length}${p ? ` (${p})` : ''}… `);
    const archivo = path.join(dir, `bloque-${i}.mp3`);
    const huella = huellaDe(textos[i], p);
    const previo = anteriores.find((a) => a.huella === huella);
    let palabras: Palabra[] | undefined;
    if (previo) {
      writeFileSync(archivo, previo.audio);
      palabras = previo.palabras;
      ahorrados += textos[i].length;
    } else {
      // En comedia solo se pasa contexto entre bloques consecutivos del mismo personaje para no mezclar prosodias.
      const antes = !p || hablantes[i - 1] === p ? textos[i - 1] : undefined;
      const despues = !p || hablantes[i + 1] === p ? textos[i + 1] : undefined;
      const voiceId = esEleven ? (p ? vozDePersonaje(p).id : vozElevenLabs(canal)) : '';
      const r = await conReintentos(
        () => (esEleven ? ttsElevenLabs(textos[i], voiceId, { antes, despues }) : ttsOpenAI(textos[i], canal, p)),
        esTemporal,
      );
      writeFileSync(archivo, r.audio);
      palabras = r.palabras;
    }
    manifiesto[i] = { huella, palabras };
    // Se guarda en cada bloque: si algo falla, lo ya pagado no se vuelve a generar.
    writeFileSync(fManifiesto, JSON.stringify(manifiesto));
    const d = await duracionAudio(archivo);
    duraciones.push(Math.round(d * 100) / 100);
    console.log(`${d.toFixed(1)} s${previo ? ' (reutilizada)' : ''}`);
  }

  const conPalabras = manifiesto.every((m) => m.palabras?.length);
  escribirJson(path.join(dirContenido(slug), 'timing.json'), {
    conAudio: true,
    duraciones,
    ...(conPalabras ? { palabras: manifiesto.map((m) => m.palabras) } : {}),
  });
  const total = duraciones.reduce((a, b) => a + b, 0) + duraciones.length * 0.4;
  console.log(`✔ Voz lista (${proveedor}). Duración total ≈ ${total.toFixed(1)} s`);
  if (ahorrados) console.log(`  Reutilizados ${ahorrados} caracteres que no cambiaron.`);
  console.log(conPalabras ? '  Subtítulos: palabra por palabra.' : '  Subtítulos: repartidos por longitud (sin tiempos por palabra).');
  if (total < 62) {
    console.warn('⚠ El video dura menos de 62 s: no calificaría para Creator Rewards. Alarga la narración del guion.');
  }
  console.log(`  Siguiente: npm run render -- ${slug}`);
}

main().catch((e) => {
  console.error('✖', e.message);
  process.exit(1);
});

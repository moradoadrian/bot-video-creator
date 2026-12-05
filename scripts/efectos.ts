/**
 * Genera con ElevenLabs (Sound Effects) los efectos del canal de terror y los guarda en public/sfx/eleven/.
 * Se generan UNA vez: los videos reutilizan los archivos, así que renderizar no gasta créditos.
 * Uso: npm run efectos:terror                 (solo los que faltan)
 *      npm run efectos:terror -- puerta golpe  (solo esos)
 *      npm run efectos:terror -- --forzar      (todos otra vez; vuelve a cobrar)
 * Costo: 40 créditos por segundo de audio (la duración se fija abajo). Uso comercial: solo con plan de pago.
 * Si un efecto no existe, la plantilla usa el sonido sintetizado de npm run sonidos.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { RAIZ, conReintentos, requiereEnv } from './lib';

type Efecto = { texto: string; segundos: number; bucle?: boolean; pico: number };

/** Descripción en inglés (el modelo la sigue mejor), duración y volumen máximo al normalizar (0–1). */
export const EFECTOS_TERROR: Record<string, Efecto> = {
  ambiente: {
    texto: 'Dark horror ambience at night inside an empty old house, low rumbling drone, faint distant wind, very subtle and steady, no music, no voices',
    segundos: 30,
    bucle: true,
    pico: 0.45,
  },
  puerta: { texto: 'Heavy old wooden door slowly creaking open in a silent empty house, eerie, close perspective, horror film', segundos: 3, pico: 0.7 },
  golpe: { texto: 'Deep cinematic horror impact hit, low boom with a dark reverb tail, jump scare', segundos: 2.5, pico: 0.9 },
  latido: { texto: 'Two slow heavy muffled heartbeats, deep and tense, horror', segundos: 2, pico: 0.8 },
  zumbido: { texto: 'Old fluorescent ceiling light flickering with electrical buzzing, then cutting out to silence', segundos: 2, pico: 0.5 },
  susurro: { texto: 'Soft dark breathy whoosh of something passing very close in the dark, quiet and subtle', segundos: 2, pico: 0.35 },
  vidrio: { texto: 'A hand slowly pressing and sliding on a cold fogged window glass, faint squeak, eerie silence', segundos: 2, pico: 0.6 },
};

const MUESTRAS = 44100;
export const DIR_EFECTOS = path.join(RAIZ, 'public', 'sfx', 'eleven');

const wav = (m: Float32Array) => {
  const datos = Buffer.alloc(m.length * 2);
  m.forEach((v, i) => datos.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), i * 2));
  const cab = Buffer.alloc(44);
  cab.write('RIFF', 0);
  cab.writeUInt32LE(36 + datos.length, 4);
  cab.write('WAVEfmt ', 8);
  cab.writeUInt32LE(16, 16);
  cab.writeUInt16LE(1, 20);
  cab.writeUInt16LE(1, 22);
  cab.writeUInt32LE(MUESTRAS, 24);
  cab.writeUInt32LE(MUESTRAS * 2, 28);
  cab.writeUInt16LE(2, 32);
  cab.writeUInt16LE(16, 34);
  cab.write('data', 36);
  cab.writeUInt32LE(datos.length, 40);
  return Buffer.concat([cab, datos]);
};

/**
 * MP3 → WAV mono 44.1 kHz con el FFmpeg que trae Remotion, y el pico llevado a `pico`:
 * así cada efecto suena parejo sin importar qué tan fuerte lo devuelva ElevenLabs.
 */
export const mp3AWavNormalizado = (mp3: string, salida: string, pico: number) => {
  const crudo = `${salida}.tmp.wav`;
  // En Windows npx corre por la shell, que no escapa argumentos: rutas relativas al proyecto, sin espacios
  const rel = (f: string) => path.relative(RAIZ, path.resolve(f)).split(path.sep).join('/');
  execFileSync('npx', ['remotion', 'ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', rel(mp3), '-ac', '1', '-ar', String(MUESTRAS), '-c:a', 'pcm_s16le', rel(crudo)], {
    cwd: RAIZ,
    shell: process.platform === 'win32',
  });
  const b = readFileSync(crudo);
  rmSync(crudo);
  for (let i = 12; i < b.length; ) {
    const id = b.toString('ascii', i, i + 4);
    const n = b.readUInt32LE(i + 4);
    if (id === 'data') {
      const m = new Float32Array(n / 2).map((_, k) => b.readInt16LE(i + 8 + 2 * k) / 32768);
      const max = m.reduce((a, v) => Math.max(a, Math.abs(v)), 0) || 1;
      writeFileSync(salida, wav(m.map((v) => (v / max) * pico)));
      return;
    }
    i += 8 + n + (n % 2);
  }
  throw new Error(`${mp3}: FFmpeg no devolvió audio`);
};

async function generar(nombre: string, e: Efecto) {
  const res = await fetch('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', {
    method: 'POST',
    headers: { 'xi-api-key': requiereEnv('ELEVENLABS_API_KEY'), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: e.texto,
      duration_seconds: e.segundos,
      prompt_influence: 0.5,
      loop: e.bucle ?? false,
      model_id: process.env.ELEVENLABS_SFX_MODEL || 'eleven_text_to_sound_v3',
    }),
  });
  if (!res.ok) {
    const err: any = new Error(`ElevenLabs (${res.status}): ${await res.text()}`);
    err.estado = res.status;
    throw err;
  }
  return Buffer.from(await res.arrayBuffer());
}

async function main() {
  const args = process.argv.slice(2);
  const forzar = args.includes('--forzar');
  const pedidos = args.filter((a) => !a.startsWith('--'));
  const desconocidos = pedidos.filter((p) => !EFECTOS_TERROR[p]);
  if (desconocidos.length) throw new Error(`No existe: ${desconocidos.join(', ')}. Efectos: ${Object.keys(EFECTOS_TERROR).join(', ')}`);
  const nombres = pedidos.length ? pedidos : Object.keys(EFECTOS_TERROR);
  mkdirSync(DIR_EFECTOS, { recursive: true });

  const faltan = nombres.filter((n) => forzar || pedidos.length || !existsSync(path.join(DIR_EFECTOS, `${n}.wav`)));
  if (!faltan.length) {
    console.log('✔ Todos los efectos ya existen. Usa --forzar o nombra uno (npm run efectos:terror -- puerta) para regenerarlo.');
    return;
  }
  const creditos = faltan.reduce((a, n) => a + EFECTOS_TERROR[n].segundos * 40, 0);
  console.log(`  Generando ${faltan.length} efecto(s): ${faltan.join(', ')} · ≈ ${creditos} créditos`);

  for (const n of faltan) {
    const e = EFECTOS_TERROR[n];
    process.stdout.write(`  ${n} (${e.segundos} s)… `);
    // Solo se reintentan cortes de red, 429 y 5xx: un error 4xx no generó audio y no conviene repetirlo
    const mp3 = await conReintentos(() => generar(n, e), (x: any) => !x.estado || x.estado === 429 || x.estado >= 500);
    const fMp3 = path.join(DIR_EFECTOS, `${n}.mp3`);
    writeFileSync(fMp3, mp3);
    mp3AWavNormalizado(fMp3, path.join(DIR_EFECTOS, `${n}.wav`), e.pico);
    console.log('listo');
  }
  console.log(`✔ Efectos en public/sfx/eleven/. Los siguientes render de terror ya los usan (no hace falta regenerar la voz).`);
}

if (require.main === module) {
  main().catch((e) => {
    console.error('✖', e.message);
    process.exit(1);
  });
}

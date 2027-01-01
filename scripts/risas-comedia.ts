/**
 * Genera con ElevenLabs (Sound Effects) las pistas de risas de público estilo sitcom en public/sfx/comedia/.
 * Se generan UNA vez y se reutilizan en todos los videos de comedia.
 * Uso: npx tsx --env-file-if-exists=.env scripts/risas-comedia.ts
 *      npx tsx --env-file-if-exists=.env scripts/risas-comedia.ts --forzar
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { RAIZ, conReintentos, requiereEnv } from './lib';

type PistaRisa = { texto: string; segundos: number };

export const DIR_RISAS = path.join(RAIZ, 'public', 'sfx', 'comedia');

export const RISAS_SITCOM: Record<string, PistaRisa> = {
  'risa-corta': {
    texto: 'Warm TV sitcom live studio audience short chuckle and amused laughter after a witty office joke, natural room tone, clean fade out, no music, no dialogue',
    segundos: 2.3,
  },
  'risa-fuerte': {
    texto: 'Warm TV sitcom live studio audience hearty laughter after a big comedy punchline, enthusiastic friendly crowd laughing together, clean fade out, no music, no dialogue',
    segundos: 3.6,
  },
  'risa-ooh': {
    texto: 'TV sitcom live studio audience surprised amused ooooh reaction with light chuckles after a funny plot twist, natural studio acoustics, clean fade out, no music, no dialogue',
    segundos: 2.1,
  },
};

async function generar(e: PistaRisa, modelId: string) {
  const res = await fetch('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', {
    method: 'POST',
    headers: { 'xi-api-key': requiereEnv('ELEVENLABS_API_KEY'), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: e.texto,
      duration_seconds: e.segundos,
      prompt_influence: 0.55,
      loop: false,
      model_id: modelId,
    }),
  });
  if (!res.ok) {
    const err: any = new Error(`ElevenLabs (${res.status}): ${await res.text()}`);
    err.estado = res.status;
    throw err;
  }
  return Buffer.from(await res.arrayBuffer());
}

async function generarConFallback(e: PistaRisa) {
  const preferido = process.env.ELEVENLABS_SFX_MODEL || 'eleven_text_to_sound_v3';
  try {
    return await conReintentos(() => generar(e, preferido), (x: any) => !x.estado || x.estado === 429 || x.estado >= 500);
  } catch (err: any) {
    if (err.estado === 400 && preferido !== 'eleven_text_to_sound_v2') {
      return await conReintentos(() => generar(e, 'eleven_text_to_sound_v2'), (x: any) => !x.estado || x.estado === 429 || x.estado >= 500);
    }
    throw err;
  }
}

async function main() {
  const forzar = process.argv.includes('--forzar');
  mkdirSync(DIR_RISAS, { recursive: true });
  const nombres = Object.keys(RISAS_SITCOM);
  const faltan = nombres.filter((n) => forzar || !existsSync(path.join(DIR_RISAS, `${n}.mp3`)));
  if (!faltan.length) {
    console.log('✔ Todas las pistas de risas ya existen en public/sfx/comedia/.');
    return;
  }

  for (const n of faltan) {
    const spec = RISAS_SITCOM[n];
    process.stdout.write(`  ${n} (${spec.segundos} s)… `);
    const mp3 = await generarConFallback(spec);
    writeFileSync(path.join(DIR_RISAS, `${n}.mp3`), mp3);
    console.log(`listo (${(mp3.length / 1024).toFixed(1)} KB)`);
  }
  console.log('✔ Pistas de risas de sitcom listas en public/sfx/comedia/.');
}

if (require.main === module) {
  main().catch((e) => {
    console.error('✖', e.message);
    process.exit(1);
  });
}

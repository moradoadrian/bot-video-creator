/**
 * Voz del promocional de SAVIA, con tiempos por palabra.
 * Uso: npx tsx --env-file=.env scripts/savia-voz.ts [id-de-bloque…]   (sin ids: solo los que faltan)
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { palabrasDeAlineacion } from '../src/subtitulos';
import { conReintentos, duracionAudio, escribirJson, requiereEnv, RAIZ } from './lib';

async function main() {
  const dir = path.join(RAIZ, 'content', 'savia-promo');
  const guion = JSON.parse(readFileSync(path.join(dir, 'guion.json'), 'utf8'));
  const fTiming = path.join(dir, 'timing.json');
  const timing: Record<string, unknown> = existsSync(fTiming) ? JSON.parse(readFileSync(fTiming, 'utf8')) : {};
  const pedidos = process.argv.slice(2);
  const bloques: { id: string; texto: string }[] = guion.bloques;
  for (const [i, b] of bloques.entries()) {
    const archivo = path.join(RAIZ, 'public', 'savia', 'voz', `${b.id}.mp3`);
    if (pedidos.length ? !pedidos.includes(b.id) : existsSync(archivo) && timing[b.id]) continue;
    const datos = await conReintentos(
      async () => {
        const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${guion.voz.id}/with-timestamps?output_format=mp3_44100_128`, {
          method: 'POST',
          headers: { 'xi-api-key': requiereEnv('ELEVENLABS_API_KEY'), 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: b.texto,
            model_id: process.env.ELEVENLABS_MODEL || 'eleven_v4',
            previous_text: bloques[i - 1]?.texto,
            next_text: bloques[i + 1]?.texto,
          }),
        });
        if (!res.ok) throw new Error(`ElevenLabs (${res.status}): ${await res.text()}`);
        return res.json();
      },
      (e: any) => !/\((4\d\d)\)/.test(e.message),
    );
    writeFileSync(archivo, Buffer.from(datos.audio_base64, 'base64'));
    timing[b.id] = { duracion: await duracionAudio(archivo), palabras: palabrasDeAlineacion(datos.alignment) };
    escribirJson(fTiming, timing);
    console.log(b.id, (timing[b.id] as { duracion: number }).duracion.toFixed(2), 's');
  }
}
main().catch((e) => {
  console.error('✖', e.message);
  process.exit(1);
});

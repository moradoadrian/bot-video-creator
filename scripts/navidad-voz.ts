/**
 * Voz del video de Navidad: una sola toma con la voz del canal de código (eleven_v4, ajustes propios de la voz).
 * Guarda public/navidad/voz.mp3 y public/navidad/voz.json (palabras con sus tiempos).
 * Uso: npx tsx --env-file-if-exists=.env scripts/navidad-voz.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { palabrasDeAlineacion } from '../src/subtitulos';
import { RAIZ, vozDeCanal } from './lib';

export const NARRACION_NAVIDAD =
  '¿Te acuerdas de tu primer árbol de asteriscos en la consola? Este año lo construimos juntos, línea por línea. ' +
  'Y hoy te escribo una carta: gracias por aprender conmigo, por cada comentario y por cada bug que arreglamos juntos. ' +
  '¡Feliz Navidad, comunidad! Que el próximo año todo compile a la primera.';

async function main() {
  const modelo = process.env.ELEVENLABS_MODEL || 'eleven_v4';
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${vozDeCanal('codigo')}/with-timestamps?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY ?? '', 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: NARRACION_NAVIDAD, model_id: modelo }),
  });
  if (!res.ok) throw new Error(`ElevenLabs (${res.status}): ${await res.text()}`);
  const datos = await res.json();
  const dir = path.join(RAIZ, 'public', 'navidad');
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'voz.mp3'), Buffer.from(datos.audio_base64, 'base64'));
  const palabras = palabrasDeAlineacion(datos.alignment);
  writeFileSync(path.join(dir, 'voz.json'), JSON.stringify({ modelo, palabras }, null, 2) + '\n');
  console.log(`  Voz lista: ${palabras.length} palabras, ${palabras.at(-1)?.fin.toFixed(2)} s`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

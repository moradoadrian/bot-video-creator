/**
 * Renderiza el video final y el texto para publicarlo.
 * Uso: npm run render -- <slug>            (usa la voz generada)
 *      npm run render -- <slug> --sin-voz  (preview sin audio, duraciones estimadas)
 *      npm run render -- <slug> --tramo=31,34  (solo esos segundos, para revisar movimiento: out/<slug>-tramo.mp4)
 */
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromiumOptions } from './navegador';
import { COMPOSICION, RAIZ, prepararGuionCodigo, canalDe, leerGuion, leerMarca, leerTiming, timingEstimado, verificarCerrajeria, verificarCodigo, verificarOracion, verificarTerror, verificarVisuales, choquesDeImpacto } from './lib';

async function main() {
  const slug = process.argv.slice(2).find((a) => !a.startsWith('--'));
  if (!slug) throw new Error('Uso: npm run render -- <slug> [--sin-voz]');
  const sinVoz = process.argv.includes('--sin-voz');
  const tramo = process.argv.find((a) => a.startsWith('--tramo='))?.split('=')[1]?.split(',').map(Number);

  const guion = leerGuion(slug);
  const timing = sinVoz ? timingEstimado(guion) : leerTiming(slug, guion);
  if (!timing.conAudio && !sinVoz) console.warn('⚠ No hay voz generada; se renderiza sin audio. Corre: npm run voz -- ' + slug);
  const canal = canalDe(guion);
  if (guion.canal === 'codigo') {
    // duraciones trae primero el gancho; las escenas empiezan en el índice 1
    for (const a of [...verificarCodigo(guion.escenas, false, timing.duraciones.slice(1)), ...verificarVisuales(guion), ...choquesDeImpacto(guion)]) console.warn('⚠', a);
  }
  if (guion.canal === 'terror') for (const a of verificarTerror(guion, true)) console.warn('⚠', a);
  if (guion.canal === 'cerrajeria') for (const a of verificarCerrajeria(guion)) console.warn('⚠', a);
  if (guion.canal === 'oracion') {
    for (const a of verificarOracion(guion)) console.warn('⚠', a);
    const sinClip = guion.escenas.flatMap((e) => e.fondos).filter((f) => !f.video).length;
    if (sinClip) console.warn(`⚠ ${sinClip} fondos sin video (se ve niebla). Corre: npm run fondos:oracion -- ${slug}`);
  }
  const inputProps = {
    guion: guion.canal === 'codigo' ? prepararGuionCodigo(guion) : guion,
    timing,
    marca: leerMarca(canal),
  } as Record<string, unknown>;

  console.log('  Empaquetando…');
  const serveUrl = await bundle({ entryPoint: path.join(RAIZ, 'src', 'index.ts'), publicDir: path.join(RAIZ, 'public') });
  const browserExecutable = process.env.CHROME_PATH || null;
  const composition = await selectComposition({ serveUrl, id: COMPOSICION[canal], inputProps, browserExecutable, chromiumOptions });

  const outDir = path.join(RAIZ, 'out');
  mkdirSync(outDir, { recursive: true });
  // Una vista previa nunca reemplaza el video final
  const salida = path.join(outDir, tramo ? `${slug}-tramo.mp4` : sinVoz ? `${slug}-preview.mp4` : `${slug}.mp4`);
  const ultimoFrame = composition.durationInFrames - 1;
  const frameRange: [number, number] | undefined = tramo
    ? [Math.min(ultimoFrame, Math.round(tramo[0] * composition.fps)), Math.min(ultimoFrame, Math.round(tramo[1] * composition.fps))]
    : undefined;
  let ultimo = -1;
  await renderMedia({
    composition,
    serveUrl,
    // Con poca memoria: RENDER_HILOS=2 npm run render -- <slug>
    ...(process.env.RENDER_HILOS ? { concurrency: Number(process.env.RENDER_HILOS), offthreadVideoCacheSizeInBytes: 1024 ** 3 } : {}),
    codec: 'h264',
    frameRange,
    crf: 17,
    x264Preset: 'medium',
    imageFormat: 'png',
    outputLocation: salida,
    inputProps,
    browserExecutable,
    chromiumOptions,
    onProgress: ({ progress }) => {
      const p = Math.floor(progress * 10) * 10;
      if (p !== ultimo) {
        ultimo = p;
        process.stdout.write(`  Render ${p}%\r`);
      }
    },
  });

  if (tramo) {
    console.log(`\n✔ Tramo: out/${slug}-tramo.mp4 (${tramo[0]}–${tramo[1]} s)`);
    return;
  }
  const seg = composition.durationInFrames / composition.fps;
  if (sinVoz) {
    console.log(`\n✔ Vista previa sin voz: out/${slug}-preview.mp4 (${seg.toFixed(1)} s)`);
    return;
  }
  const post = [
    `${guion.descripcion}`,
    '',
    guion.hashtags.join(' '),
    '',
    '— Checklist antes de publicar —',
    '[ ] Activar "Contenido generado por IA" en Más opciones (la voz es IA).',
    '[ ] Revisar que el video dure más de 1 minuto' + (seg < 61 ? `  ⚠ ahora dura ${seg.toFixed(1)} s` : ` (dura ${seg.toFixed(1)} s ✔)`),
    ...(canal === 'oracion'
      ? ['[ ] El video ya trae música propia: no agregues otra encima.', `[ ] Confirmar el versículo (${guion.canal === 'oracion' ? guion.versiculo.cita : ''}) en tu Biblia.`]
      : ['[ ] Agregar música de la biblioteca comercial de TikTok a volumen bajo (opcional).']),
    ...(canal === 'codigo' ? ['[ ] Revisar que el código y la salida se vean completos en pantalla.'] : []),
    ...(canal === 'terror' ? ['[ ] Si la historia parece real, aclara en la descripción que es ficción.'] : []),
    '[ ] Fijar un comentario con una pregunta para generar conversación.',
  ].join('\n');
  writeFileSync(path.join(outDir, `${slug}.txt`), post + '\n');

  console.log(`\n✔ Video: out/${slug}.mp4 (${seg.toFixed(1)} s)`);
  console.log(`✔ Texto para publicar: out/${slug}.txt`);
}

main().catch((e) => {
  console.error('✖', e.message);
  process.exit(1);
});

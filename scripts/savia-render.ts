/**
 * Promocional de SAVIA. Solo empaqueta public/savia, no todo public/.
 * Uso: npx tsx scripts/savia-render.ts                       → out/savia-promo.mp4
 *      npx tsx scripts/savia-render.ts --fotos=1,5.5 --a=dir  → fotogramas de esos segundos, para revisar
 */
import { bundle } from '@remotion/bundler';
import { openBrowser, renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { execSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromiumOptions } from './navegador';

const RAIZ = path.join(__dirname, '..');
const opcion = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1];

async function main() {
  const tmp = mkdtempSync(path.join(tmpdir(), 'savia-'));
  const browserExecutable = process.env.CHROME_PATH || null;
  try {
    cpSync(path.join(RAIZ, 'public', 'savia'), path.join(tmp, 'public', 'savia'), { recursive: true });
    const serveUrl = await bundle({ entryPoint: path.join(RAIZ, 'src', 'index.ts'), publicDir: path.join(tmp, 'public'), outDir: path.join(tmp, 'web') });
    const composition = await selectComposition({ serveUrl, id: 'SaviaPromo', browserExecutable, chromiumOptions });
    const fotos = opcion('fotos')?.split(',').map(Number);
    if (fotos) {
      const dir = opcion('a') ?? path.join(RAIZ, 'out');
      mkdirSync(dir, { recursive: true });
      const navegador = await openBrowser('chrome', { browserExecutable, chromiumOptions });
      const cola = [...fotos];
      const turno = async () => {
        for (let s = cola.shift(); s !== undefined; s = cola.shift()) {
          await renderStill({ composition, serveUrl, puppeteerInstance: navegador, chromiumOptions, frame: Math.round(s * composition.fps), scale: 0.4, imageFormat: 'jpeg', output: path.join(dir, `f-${s.toFixed(1).padStart(4, '0')}.jpg`) });
        }
      };
      await Promise.all([turno(), turno(), turno(), turno()]);
      await navegador.close({ silent: true });
      return;
    }
    const salida = path.join(RAIZ, 'out', 'savia-promo.mp4');
    const crudo = path.join(tmp, 'crudo.mp4');
    let ultimo = -1;
    await renderMedia({
      composition, serveUrl, browserExecutable, chromiumOptions, codec: 'h264', crf: 17, x264Preset: 'medium', imageFormat: 'jpeg', jpegQuality: 95, audioBitrate: '256k', outputLocation: crudo, colorSpace: 'bt709',
      onProgress: ({ progress }) => {
        const p = Math.floor(progress * 10) * 10;
        if (p !== ultimo) console.log(`  ${(ultimo = p)}%`);
      },
    });
    // Volumen de redes sociales (-14 LUFS) sin recomprimir la imagen
    execSync(`npx remotion ffmpeg -y -v error -i "${crudo}" -c:v copy -af loudnorm=I=-14:TP=-1.5:LRA=9 -ar 48000 -c:a aac -b:a 256k -movflags +faststart "${salida}"`, { cwd: RAIZ, stdio: 'inherit' });
    console.log('✔ out/savia-promo.mp4');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
main().catch((e) => {
  console.error('✖', e);
  process.exit(1);
});

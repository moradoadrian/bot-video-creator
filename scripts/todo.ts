/**
 * Todo el flujo en un comando: guion → voz → render.
 * Uso: npm run todo -- "tema del video"
 *      npm run todo -- --canal=codigo "tema del video"
 *      npm run todo -- --canal=terror "tema del video"
 *      npm run todo -- --canal=oracion ["intención"] [--fecha=AAAA-MM-DD]   (guion → fondos → voz → render → portada)
 * Recomendado: usar los pasos por separado para revisar el guion antes de la voz.
 */
import { execFileSync } from 'node:child_process';
import { RAIZ, slugify } from './lib';

const args = process.argv.slice(2);
const canal = args
  .filter((a) => a === '--canal=codigo' || a === '--canal=terror' || a === '--canal=oracion' || a === '--canal=comedia' || a === '--canal=cerrajeria')
  .slice(0, 1);
const fecha = args.find((a) => a.startsWith('--fecha='));
const esOracion = canal[0] === '--canal=oracion';
const tema = args.filter((a) => !a.startsWith('--')).join(' ').trim();
if (!tema && !esOracion) {
  console.error('Uso: npm run todo -- "tema del video"');
  process.exit(1);
}
const hoy = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
// Debe coincidir con el slug que pone guion.ts
const slug = esOracion ? `oracion-${fecha?.slice('--fecha='.length) ?? hoy()}` : slugify(tema);
const correr = (script: string, ...args: string[]) =>
  execFileSync('npx', ['tsx', '--env-file-if-exists=.env', `scripts/${script}.ts`, ...args], { stdio: 'inherit', cwd: RAIZ, shell: process.platform === 'win32' });

correr('guion', ...(tema ? [tema] : []), ...canal, ...(fecha ? [fecha] : []));
if (canal[0] === '--canal=terror') correr('visuales-terror', slug);
if (esOracion) correr('fondos-oracion', slug);
correr('voz', slug);
correr('render', slug);
if (esOracion || canal[0] === '--canal=comedia' || canal[0] === '--canal=cerrajeria') correr('portada', slug);

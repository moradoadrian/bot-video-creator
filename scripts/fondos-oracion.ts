/**
 * Elige los paisajes de fondo de una oración y anota en el guion qué clip usa cada escena.
 * Uso: npm run fondos:oracion -- <slug>            (solo los que faltan)
 *      npm run fondos:oracion -- <slug> --forzar   (vuelve a elegir todos)
 *
 * Fuentes, en este orden (la primera que esté disponible):
 *   1. PEXELS_API_KEY en .env   → busca videos verticales en Pexels (gratis, sin derechos).
 *   2. PIXABAY_API_KEY en .env  → busca en Pixabay (gratis, sin derechos; la llave sale al crear cuenta).
 *   3. public/oracion/biblioteca/*.mp4 → tus propios clips, sin llave. Nombra los archivos con lo que
 *      muestran ("cascada-bosque.mp4", "lago-niebla.mp4") y se eligen por parecido con "busqueda".
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { RAIZ, dirContenido, dirOracionFondos, escribirJson, leerGuion } from './lib';

type Candidato = { id: string; duracion: number; ancho: number; alto: number; descargar?: string; local?: string; autor: string; url: string };

/** Clips ya usados en oraciones anteriores, para no repetir el mismo paisaje cada día. */
const fUsados = path.join(RAIZ, 'public', 'oracion', 'usados.json');
const leerUsados = (): string[] => (existsSync(fUsados) ? JSON.parse(readFileSync(fUsados, 'utf8')).map(String) : []);
const BIBLIOTECA = path.join(RAIZ, 'public', 'oracion', 'biblioteca');

async function pexels(consulta: string, clave: string): Promise<Candidato[]> {
  const url = `https://api.pexels.com/videos/search?${new URLSearchParams({ query: consulta, orientation: 'portrait', size: 'medium', per_page: '30' })}`;
  const res = await fetch(url, { headers: { Authorization: clave } });
  if (!res.ok) throw new Error(`Pexels (${res.status}): ${await res.text()}`);
  const { videos } = (await res.json()) as {
    videos: { id: number; url: string; duration: number; user: { name: string }; video_files: { link: string; width: number; height: number; file_type: string }[] }[];
  };
  return videos.flatMap((v) => {
    const f = v.video_files
      .filter((x) => x.file_type === 'video/mp4' && x.height > x.width && x.width >= 720 && x.width <= 1440)
      .sort((a, b) => Math.abs(a.width - 1080) - Math.abs(b.width - 1080))[0];
    return f ? [{ id: `pexels-${v.id}`, duracion: v.duration, ancho: f.width, alto: f.height, descargar: f.link, autor: v.user.name, url: v.url }] : [];
  });
}

/** Solo naturaleza: fuera los clips con personas, ciudad, coches o símbolos (según sus etiquetas). */
const PROHIBIDAS = /\b(people|person|man|woman|men|women|girl|boy|child|children|kid|couple|family|human|crowd|walking|umbrella|city|street|building|buildings|car|cars|traffic|town|urban|church|cross|text|logo|christmas|neon)\b/i;
const tieneGenteOCiudad = (etiquetas: string) => PROHIBIDAS.test(etiquetas);

/** Pixabay casi no tiene videos verticales: se aceptan horizontales y la plantilla los recorta al centro. */
async function pixabay(consulta: string, clave: string): Promise<Candidato[]> {
  const url = `https://pixabay.com/api/videos/?${new URLSearchParams({ key: clave, q: consulta, per_page: '50', safesearch: 'true', video_type: 'film' })}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Pixabay (${res.status}): ${await res.text()}`);
  type Archivo = { url: string; width: number; height: number };
  const { hits } = (await res.json()) as { hits: { id: number; pageURL: string; duration: number; user: string; tags: string; videos: Record<string, Archivo> }[] };
  return hits.flatMap((h) => {
    if (tieneGenteOCiudad(h.tags)) return [];
    // El tamaño más chico que todavía llena el alto de 1920 al recortar (o el más grande si ninguno llega)
    const tamaños = ['medium', 'large', 'small'].map((k) => h.videos[k]).filter((a) => a?.url && a.width > 0);
    const f = tamaños.find((a) => a.height >= 1080) ?? tamaños[0];
    return f ? [{ id: `pixabay-${h.id}`, duracion: h.duration, ancho: f.width, alto: f.height, descargar: f.url, autor: h.user, url: h.pageURL }] : [];
  });
}

const palabras = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length > 2);

/** Sinónimos inglés → español para que "misty forest" encuentre "bosque-niebla.mp4". */
const SINONIMOS: Record<string, string[]> = {
  forest: ['bosque'], pine: ['pino', 'pinos'], misty: ['niebla', 'neblina'], fog: ['niebla', 'neblina'], waterfall: ['cascada'],
  lake: ['lago'], mountain: ['montana', 'montanas'], mountains: ['montana', 'montanas'], rain: ['lluvia'], rainy: ['lluvia'],
  road: ['camino', 'carretera'], clouds: ['nubes'], ocean: ['mar', 'oceano'], sea: ['mar'], waves: ['olas'], sunrise: ['amanecer'],
  sunset: ['atardecer'], river: ['rio'], stream: ['arroyo', 'rio'], snow: ['nieve'], autumn: ['otono'], sky: ['cielo'], valley: ['valle'],
};

function biblioteca(consulta: string): Candidato[] {
  if (!existsSync(BIBLIOTECA)) return [];
  const buscadas = new Set(palabras(consulta).flatMap((w) => [w, ...(SINONIMOS[w] ?? [])]));
  return readdirSync(BIBLIOTECA)
    .filter((f) => /\.(mp4|mov|webm)$/i.test(f))
    .map((f) => ({ f, puntos: palabras(f).filter((w) => buscadas.has(w)).length }))
    .sort((a, b) => b.puntos - a.puntos)
    .map(({ f }) => ({ id: `local-${f}`, duracion: 99, ancho: 1080, alto: 1920, local: `oracion/biblioteca/${f}`, autor: 'biblioteca propia', url: '' }));
}

async function main() {
  const args = process.argv.slice(2);
  const slug = args.find((a) => !a.startsWith('--'));
  if (!slug) throw new Error('Uso: npm run fondos:oracion -- <slug> [--forzar]');
  const forzar = args.includes('--forzar');
  const guion = leerGuion(slug);
  if (guion.canal !== 'oracion') throw new Error(`${slug} no es una oración`);

  const { PEXELS_API_KEY: kPexels, PIXABAY_API_KEY: kPixabay } = process.env;
  const fuente = kPexels ? 'Pexels' : kPixabay ? 'Pixabay' : 'biblioteca';
  const buscar = (q: string): Promise<Candidato[]> | Candidato[] => (kPexels ? pexels(q, kPexels) : kPixabay ? pixabay(q, kPixabay) : biblioteca(q));
  if (fuente === 'biblioteca' && !biblioteca('x').length) {
    throw new Error(
      'No hay de dónde sacar paisajes. Pon PIXABAY_API_KEY en .env (gratis en https://pixabay.com/api/docs/ al crear tu cuenta) ' +
        'o guarda clips .mp4 en public/oracion/biblioteca/.',
    );
  }
  console.log(`  Fuente de paisajes: ${fuente}`);

  mkdirSync(dirOracionFondos(slug), { recursive: true });
  const usados = leerUsados();
  const enEste = new Set<string>();

  for (const [i, escena] of guion.escenas.entries()) {
    for (const [k, fondo] of escena.fondos.entries()) {
      if (!forzar && fondo.video && existsSync(path.join(RAIZ, 'public', fondo.video))) {
        enEste.add(fondo.video);
        continue;
      }
      process.stdout.write(`  Escena ${i + 1}, clip ${k + 1}: "${fondo.busqueda}"… `);
      const todos = (await buscar(fondo.busqueda)).filter((c) => c.duracion >= 8 && !enEste.has(c.id));
      // Al recortar a vertical, un clip de menos de 1080 de alto se ve borroso: solo se usa si no hay otro
      const nitidos = todos.filter((c) => Math.min(c.ancho, c.alto) >= 1080);
      const candidatos = nitidos.length ? nitidos : todos;
      // Primero los que nunca se han usado; si ya se usaron todos, el que se usó hace más tiempo
      const elegido =
        candidatos.find((c) => !usados.includes(c.id)) ?? [...candidatos].sort((a, b) => usados.indexOf(a.id) - usados.indexOf(b.id))[0];
      if (!elegido) {
        console.log('sin resultados; se queda la niebla. Cambia "busqueda" en el guion.');
        continue;
      }
      let video = elegido.local;
      if (!video) {
        video = `oracion/${slug}/e${i}-${k}.mp4`;
        const res = await fetch(elegido.descargar!);
        if (!res.ok) throw new Error(`No se pudo bajar ${elegido.id} (${res.status})`);
        writeFileSync(path.join(RAIZ, 'public', video), Buffer.from(await res.arrayBuffer()));
      }
      Object.assign(fondo, { video, autor: elegido.autor, url: elegido.url || undefined });
      enEste.add(elegido.id);
      usados.push(elegido.id);
      console.log(`${elegido.local ? path.basename(elegido.local) : `${elegido.ancho}×${elegido.alto}, ${elegido.duracion} s`} · ${elegido.autor}`);
    }
  }

  escribirJson(path.join(dirContenido(slug), 'guion.json'), guion);
  escribirJson(fUsados, usados.slice(-400));
  console.log(`✔ Fondos listos (${fuente}).`);
  console.log(`  Siguiente: npm run voz -- ${slug}`);
}

main().catch((e) => {
  console.error('✖', e.message);
  process.exit(1);
});

/**
 * Panel local para hacer videos desde el navegador.
 * Uso: npm run panel            → http://127.0.0.1:4400
 *
 * Solo escucha en esta computadora. Usa los mismos scripts de la terminal (guion, voz, render, portada),
 * así que un video se puede empezar aquí y terminar allá, o al revés.
 */
import { ChildProcess, spawn, spawnSync } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { IncomingMessage, ServerResponse, createServer } from 'node:http';
import path from 'node:path';
import type { Guion, Timing } from '../src/types';
import {
  RAIZ,
  prepararGuionCodigo,
  canalDe,
  choquesDeImpacto,
  dirContenido,
  escribirJson,
  leerMarca,
  narraciones,
  parsearGuion,
  slugify,
  timingEstimado,
  verificarCodigo,
  verificarTerror,
  verificarVisuales,
} from './lib';

const PUERTO = Number(process.env.PANEL_PUERTO) || 4400;
const DIST = path.join(RAIZ, 'out', '.panel');
const OUT = path.join(RAIZ, 'out');
const PUBLIC = path.join(RAIZ, 'public');
const TSX = require.resolve('tsx/cli');

class ErrorHttp extends Error {
  constructor(
    public estado: number,
    mensaje: string,
    public detalle?: unknown,
  ) {
    super(mensaje);
  }
}

const slugValido = (s: unknown): string => {
  if (typeof s !== 'string' || !/^[a-z0-9-]+$/.test(s)) throw new ErrorHttp(400, 'Nombre de video no válido');
  return s;
};
const fGuion = (slug: string) => path.join(dirContenido(slug), 'guion.json');
const fecha = (f: string) => (existsSync(f) ? statSync(f).mtimeMs : 0);

// ───────────── Guion y voz ─────────────

const limpio = (t: string) => t.replace(/\s+/g, ' ').trim();

/** La voz guardada, solo si dice exactamente lo que dice el guion; si el texto cambió, undefined. */
const vozVigente = (slug: string, g: Guion): Timing | undefined => {
  const f = path.join(dirContenido(slug), 'timing.json');
  if (!existsSync(f)) return undefined;
  const t: Timing = JSON.parse(readFileSync(f, 'utf8'));
  const textos = narraciones(g);
  if (!t.conAudio || t.duraciones.length !== textos.length) return undefined;
  if (!textos.every((_, i) => existsSync(path.join(PUBLIC, 'audio', slug, `bloque-${i}.mp3`)))) return undefined;
  // Sin tiempos por palabra no se puede comparar el texto: se mira cuál archivo es más nuevo
  if (!t.palabras) return fecha(f) >= fecha(fGuion(slug)) ? t : undefined;
  return textos.every((x, i) => limpio(x) === (t.palabras![i] ?? []).map((p) => p.texto).join(' ')) ? t : undefined;
};

const estadoDe = (slug: string, g: Guion) => {
  const guion = fecha(fGuion(slug));
  const voz = vozVigente(slug, g);
  const fTiming = path.join(dirContenido(slug), 'timing.json');
  const video = fecha(path.join(OUT, `${slug}.mp4`));
  const portada = fecha(path.join(OUT, `${slug}-portada.png`));
  return {
    voz: voz ? 'lista' : existsSync(fTiming) ? 'vieja' : 'falta',
    video: !video ? 'falta' : !voz || video < guion || video < fecha(fTiming) ? 'vieja' : 'lista',
    portada: !portada ? 'falta' : portada < guion ? 'vieja' : 'lista',
    versionVideo: video,
    versionPortada: portada,
  };
};

const listar = () =>
  readdirSync(path.join(RAIZ, 'content'), { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(fGuion(d.name)))
    .flatMap((d) => {
      try {
        const g = JSON.parse(readFileSync(fGuion(d.name), 'utf8')) as Guion;
        return [
          {
            slug: d.name,
            titulo: g.gancho?.titulo || d.name,
            tema: g.tema ?? '',
            canal: canalDe(g),
            fecha: fecha(fGuion(d.name)),
            estado: estadoDe(d.name, g),
          },
        ];
      } catch {
        return [];
      }
    })
    .sort((a, b) => b.fecha - a.fecha);

const leerCrudo = (slug: string): Guion => {
  if (!existsSync(fGuion(slug))) throw new ErrorHttp(404, 'Ese video ya no existe');
  return JSON.parse(readFileSync(fGuion(slug), 'utf8'));
};

const revisar = (data: unknown): Guion => {
  try {
    return parsearGuion(data);
  } catch (e: any) {
    if (Array.isArray(e?.issues)) {
      throw new ErrorHttp(
        422,
        'Falta corregir algo',
        e.issues.map((i: any) => ({ ruta: i.path, codigo: i.code, mensaje: i.message, maximo: i.maximum, minimo: i.minimum, origen: i.origin })),
      );
    }
    throw new ErrorHttp(400, e.message);
  }
};

const previa = (slug: string, data: unknown) => {
  const g = revisar(data);
  const voz = vozVigente(slug, g);
  const avisos =
    g.canal === 'codigo'
      ? [...verificarCodigo(g.escenas, false, voz?.duraciones.slice(1)), ...verificarVisuales(g), ...choquesDeImpacto(g)]
      : g.canal === 'terror'
        ? verificarTerror(g, true)
        : [];
  return {
    props: { guion: g.canal === 'codigo' ? prepararGuionCodigo(g) : g, timing: voz ?? timingEstimado(g), marca: leerMarca(canalDe(g)) },
    avisos,
    estado: estadoDe(slug, g),
    caracteres: narraciones(g).join('').length,
  };
};

/** Guion mínimo para empezar sin gastar en Claude. */
const plantilla = (slug: string, tema: string): Guion => ({
  canal: 'codigo',
  lenguaje: 'javascript',
  slug,
  tema,
  etiqueta: 'Programación',
  gancho: { titulo: tema.slice(0, 40), narracion: 'Escribe aquí la frase que atrapa en dos segundos.' },
  escenas: ['¿Qué es?', '¿Cómo funciona?', '¿Por qué importa?'].map((titulo) => ({ titulo, narracion: 'Escribe aquí lo que dice la voz en esta escena.' })),
  cierre: { titulo: '¿Tú qué opinas?', narracion: 'Cuéntame en los comentarios y sígueme para más.' },
  descripcion: '',
  hashtags: ['#programacion', '#tecnologia', '#DevMorado'],
});

// ───────────── Tareas (una a la vez: el render usa toda la máquina) ─────────────

type Tarea = {
  id: number;
  tipo: string;
  slug?: string;
  nombre: string;
  estado: 'corriendo' | 'lista' | 'error' | 'cancelada';
  log: string[];
  avance?: number;
  inicio: number;
  fin?: number;
};
let tarea: Tarea | undefined;
let proceso: ChildProcess | undefined;
let contador = 0;

const matar = () => {
  if (!proceso?.pid) return;
  // En Windows, matar el proceso no mata a sus hijos (el Chromium del render)
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(proceso.pid), '/T', '/F'], { windowsHide: true });
  else proceso.kill('SIGTERM');
};

const anotar = (t: Tarea, texto: string) => {
  const lineas = texto
    .split(/[\r\n]+/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim());
  for (const linea of lineas) {
    const render = linea.match(/Render (\d+)%/);
    const voz = linea.match(/Voz bloque (\d+)\/(\d+)/);
    if (render) t.avance = Number(render[1]) / 100;
    else if (voz) t.avance = Number(voz[1]) / Number(voz[2]);
    if (!render) t.log.push(linea);
    // El slug del guion lo decide el script cuando el tema sale de un enlace
    const hecho = linea.match(/content\/([a-z0-9-]+)\/guion\.json/);
    if (hecho) t.slug = hecho[1];
  }
  if (t.log.length > 300) t.log.splice(0, t.log.length - 300);
};

const ocupado = () => tarea?.estado === 'corriendo';

const iniciar = (tipo: string, nombre: string, pasos: string[][], slug?: string): Tarea => {
  if (ocupado()) throw new ErrorHttp(409, `Espera a que termine: ${tarea!.nombre.toLowerCase()}`);
  const t: Tarea = { id: ++contador, tipo, slug, nombre, estado: 'corriendo', log: [], inicio: Date.now() };
  tarea = t;
  const siguiente = (i: number) => {
    if (i >= pasos.length) {
      t.estado = 'lista';
      t.fin = Date.now();
      return;
    }
    const [script, ...args] = pasos[i];
    t.avance = undefined;
    // Sin shell: lo que escribe el usuario viaja como argumento, nunca como comando
    const p = spawn(process.execPath, [TSX, '--env-file-if-exists=.env', `scripts/${script}.ts`, ...args], { cwd: RAIZ, windowsHide: true });
    proceso = p;
    p.stdout.setEncoding('utf8').on('data', (d) => anotar(t, d));
    p.stderr.setEncoding('utf8').on('data', (d) => anotar(t, d));
    let cerrado = false;
    const acabar = (codigo: number | null) => {
      if (cerrado) return;
      cerrado = true;
      if (t.estado === 'cancelada') return;
      if (codigo === 0) return siguiente(i + 1);
      t.estado = 'error';
      t.fin = Date.now();
    };
    p.on('error', (e) => {
      anotar(t, `✖ ${e.message}`);
      acabar(1);
    });
    p.on('close', acabar);
  };
  siguiente(0);
  return t;
};

const OPCIONES_GUION: Record<string, string[]> = {
  codigo: ['--canal=codigo'],
  avanzado: ['--canal=codigo', '--nivel=avanzado'],
  terror: ['--canal=terror'],
  fiestas: [],
};

const crearTarea = (b: any): Tarea => {
  if (b.tipo === 'guion') {
    const tema = String(b.tema ?? '').trim().replace(/^-+/, '').slice(0, 200);
    const url = String(b.url ?? '').trim();
    if (url) {
      if (!/^https?:\/\//i.test(url)) throw new ErrorHttp(400, 'El enlace debe empezar con http:// o https://');
      return iniciar('guion', 'Escribiendo el guion', [['fuente', url, ...(tema ? [tema] : [])]]);
    }
    const slug = slugify(tema);
    if (!slug) throw new ErrorHttp(400, 'Escribe de qué trata el video');
    if (existsSync(fGuion(slug))) throw new ErrorHttp(409, 'Ya hay un video con ese tema');
    if (!Object.hasOwn(OPCIONES_GUION, b.canal)) throw new ErrorHttp(400, 'Canal no válido');
    return iniciar('guion', 'Escribiendo el guion', [['guion', ...OPCIONES_GUION[b.canal], tema]], slug);
  }
  const slug = slugValido(b.slug);
  const g = revisar(leerCrudo(slug));
  if (b.tipo === 'voz') return iniciar('voz', 'Generando la voz', [['voz', slug]], slug);
  if (b.tipo === 'imagenes') return iniciar('imagenes', 'Generando las imágenes', [['visuales-terror', slug]], slug);
  if (b.tipo === 'portada') return iniciar('portada', 'Creando la portada', [['portada', slug]], slug);
  if (b.tipo === 'render') {
    if (!vozVigente(slug, g)) throw new ErrorHttp(409, 'El texto cambió desde la última voz: genera la voz primero');
    const conPortada = g.canal === 'codigo' || g.canal === 'terror';
    return iniciar('render', 'Creando el video', [['render', slug], ...(conPortada ? [['portada', slug]] : [])], slug);
  }
  throw new ErrorHttp(400, 'Tarea desconocida');
};

// ───────────── HTTP ─────────────

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const json = (res: ServerResponse, estado: number, data: unknown) => {
  res.writeHead(estado, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(data));
};

const leerCuerpo = async (req: IncomingMessage, max: number): Promise<Buffer> => {
  const trozos: Buffer[] = [];
  let n = 0;
  for await (const t of req) {
    n += t.length;
    if (n > max) throw new ErrorHttp(413, `El archivo pesa más de ${Math.round(max / 1e6)} MB`);
    trozos.push(t as Buffer);
  }
  return Buffer.concat(trozos);
};

/** Sirve un archivo de `base` (con Range, para adelantar audio y video). false si no existe o se sale de la carpeta. */
const servir = (req: IncomingMessage, res: ServerResponse, base: string, rel: string): boolean => {
  const f = path.resolve(base, '.' + path.posix.normalize('/' + rel));
  if (!f.startsWith(base + path.sep) || !existsSync(f)) return false;
  const st = statSync(f);
  if (!st.isFile()) return false;
  const etag = `"${st.size}-${Math.round(st.mtimeMs)}"`;
  const cab: Record<string, string | number> = {
    'content-type': TIPOS[path.extname(f).toLowerCase()] ?? 'application/octet-stream',
    'cache-control': 'no-cache',
    'accept-ranges': 'bytes',
    etag,
  };
  const rango = req.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
  if (!rango && req.headers['if-none-match'] === etag) {
    res.writeHead(304, cab).end();
    return true;
  }
  let ini = 0;
  let fin = st.size - 1;
  if (rango && (rango[1] || rango[2])) {
    if (rango[1]) {
      ini = Number(rango[1]);
      if (rango[2]) fin = Math.min(fin, Number(rango[2]));
    } else ini = Math.max(0, st.size - Number(rango[2]));
    if (ini > fin) {
      res.writeHead(416, { 'content-range': `bytes */${st.size}` }).end();
      return true;
    }
    res.writeHead(206, { ...cab, 'content-range': `bytes ${ini}-${fin}/${st.size}`, 'content-length': fin - ini + 1 });
  } else res.writeHead(200, { ...cab, 'content-length': st.size });
  if (req.method === 'HEAD' || !st.size) {
    res.end();
    return true;
  }
  const flujo = createReadStream(f, { start: ini, end: fin });
  flujo.on('error', () => res.destroy());
  res.on('close', () => flujo.destroy());
  flujo.pipe(res);
  return true;
};

const abrirFuera = (programa: string, ...args: string[]) =>
  spawn(programa, args, { detached: true, stdio: 'ignore' })
    .on('error', () => {})
    .unref();

const api = async (req: IncomingMessage, res: ServerResponse, url: URL) => {
  const [, , recurso, param] = url.pathname.split('/');
  const cuerpo = async () => {
    const datos = await leerCuerpo(req, 2e6);
    try {
      return JSON.parse(datos.toString('utf8'));
    } catch {
      throw new ErrorHttp(400, 'Datos no válidos');
    }
  };
  switch (`${req.method} ${recurso}`) {
    case 'GET videos': {
      if (!param) return json(res, 200, listar());
      const slug = slugValido(param);
      return json(res, 200, { guion: leerCrudo(slug), version: fecha(fGuion(slug)) });
    }
    case 'PUT videos': {
      const slug = slugValido(param);
      const { guion, version } = await cuerpo();
      // Si el archivo cambió por fuera (terminal, Claude), no se pisa sin avisar
      if (fecha(fGuion(slug)) !== version) throw new ErrorHttp(409, 'El guion cambió fuera de esta página. Recarga para ver la versión nueva.');
      if (ocupado() && tarea!.slug === slug) throw new ErrorHttp(409, 'Espera a que termine la tarea de este video para guardar');
      revisar({ ...guion, slug });
      escribirJson(fGuion(slug), { ...guion, slug });
      return json(res, 200, { version: fecha(fGuion(slug)) });
    }
    case 'POST videos': {
      const tema = String((await cuerpo()).tema ?? '').trim();
      const slug = slugify(tema);
      if (!slug) throw new ErrorHttp(400, 'Escribe de qué trata el video');
      if (existsSync(fGuion(slug))) throw new ErrorHttp(409, 'Ya hay un video con ese tema');
      escribirJson(fGuion(slug), plantilla(slug, tema));
      return json(res, 201, { slug });
    }
    case 'POST previa': {
      const slug = slugValido(param);
      return json(res, 200, previa(slug, { ...(await cuerpo()), slug }));
    }
    case 'GET tarea':
      return json(res, 200, tarea ?? null);
    case 'POST tarea':
      return json(res, 201, crearTarea(await cuerpo()));
    case 'DELETE tarea':
      if (ocupado()) {
        tarea!.estado = 'cancelada';
        tarea!.fin = Date.now();
        matar();
      }
      return json(res, 200, tarea ?? null);
    case 'POST medios': {
      const slug = slugValido(param);
      leerCrudo(slug);
      const original = url.searchParams.get('nombre') ?? '';
      const ext = path.extname(original).toLowerCase();
      if (!/^\.(png|jpe?g|webp|mp4|webm|mov)$/.test(ext)) throw new ErrorHttp(400, 'Usa una imagen png, jpg o webp, o un video mp4, webm o mov');
      const datos = await leerCuerpo(req, 200e6);
      if (!datos.length) throw new ErrorHttp(400, 'El archivo está vacío');
      const dir = path.join(PUBLIC, slug);
      mkdirSync(dir, { recursive: true });
      const nombre = slugify(path.basename(original, path.extname(original))) || 'imagen';
      let archivo = nombre + ext;
      for (let n = 2; existsSync(path.join(dir, archivo)); n++) archivo = `${nombre}-${n}${ext}`;
      writeFileSync(path.join(dir, archivo), datos);
      return json(res, 201, { src: `${slug}/${archivo}` });
    }
    case 'POST abrir': {
      const f = path.join(OUT, `${slugValido(param)}.mp4`);
      if (!existsSync(f)) throw new ErrorHttp(404, 'Todavía no hay video');
      if (process.platform === 'win32') abrirFuera('explorer', `/select,${f}`);
      else abrirFuera(process.platform === 'darwin' ? 'open' : 'xdg-open', OUT);
      return json(res, 200, {});
    }
  }
  throw new ErrorHttp(404, 'No existe');
};

const HOSTS = new Set([`127.0.0.1:${PUERTO}`, `localhost:${PUERTO}`]);

/** Otra página abierta en el navegador no debe poder gastar tu voz ni leer tus guiones. */
const permitido = (req: IncomingMessage) => {
  if (!HOSTS.has(req.headers.host ?? '')) return false;
  if (req.method === 'GET' || req.method === 'HEAD') return true;
  const origen = req.headers.origin;
  return req.headers['x-panel'] === '1' && (!origen || HOSTS.has(origen.replace(/^http:\/\//, '')));
};

const servidor = createServer(async (req, res) => {
  try {
    if (!permitido(req)) throw new ErrorHttp(403, 'Acceso no permitido');
    const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    const rel = decodeURIComponent(url.pathname);
    if (rel.startsWith('/out/')) {
      if (/^\/out\/[a-z0-9-]+\.(mp4|png|txt)$/.test(rel) && servir(req, res, OUT, rel.slice(5))) return;
    } else if (servir(req, res, DIST, rel === '/' ? 'index.html' : rel) || servir(req, res, PUBLIC, rel)) return;
    throw new ErrorHttp(404, 'No existe');
  } catch (e: any) {
    if (res.headersSent) return void res.destroy();
    if (!(e instanceof ErrorHttp)) console.error(e);
    json(res, e instanceof ErrorHttp ? e.estado : 500, { error: e.message, detalle: e.detalle });
  }
});

async function main() {
  console.log('  Preparando el panel…');
  const { build } = await import('vite');
  await build({
    configFile: false,
    root: path.join(RAIZ, 'panel'),
    publicDir: false,
    logLevel: 'error',
    build: { outDir: DIST, emptyOutDir: true, chunkSizeWarningLimit: 20_000 },
  });
  const abrir = () => {
    if (process.platform === 'win32' && !process.env.PANEL_SIN_ABRIR) abrirFuera('explorer', `http://127.0.0.1:${PUERTO}`);
  };
  servidor.on('error', (e: NodeJS.ErrnoException) => {
    if (e.code === 'EADDRINUSE') abrir();
    console.error(e.code === 'EADDRINUSE' ? `✖ El panel ya está abierto en http://127.0.0.1:${PUERTO}` : `✖ ${e.message}`);
    process.exit(1);
  });
  servidor.listen(PUERTO, '127.0.0.1', () => {
    const dir = `http://127.0.0.1:${PUERTO}`;
    console.log(`✔ Panel listo: ${dir}\n  Deja esta ventana abierta. Para cerrarlo: Ctrl+C`);
    abrir();
  });
  const salir = () => {
    if (ocupado()) matar();
    process.exit(0);
  };
  process.on('SIGINT', salir);
  process.on('SIGTERM', salir);
}

main().catch((e) => {
  console.error('✖', e.message);
  process.exit(1);
});

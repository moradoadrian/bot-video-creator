/**
 * Sonidos de los videos de noticias: grabaciones reales en dominio público (CC0) en public/sfx/cc0.
 * Sin música ni nada con licencia que pueda recibir reclamos. Fuentes en public/sfx/cc0/CREDITOS.md.
 *
 * Reglas (tomadas de la guía de sonido de stickman-video-director):
 * - Cada sonido corresponde a algo que se ve: un objeto que aparece, choca, cambia de estado.
 * - Un mismo tipo de evento alterna entre variantes para no repetir la muestra idéntica.
 * - Pocos golpes fuertes: los cortes y la palabra clave; lo demás es acompañamiento.
 *
 * Los volúmenes vienen de medir cada archivo (RMS) y llevarlo al nivel de su papel, para que la
 * mezcla quede pareja bajo la voz. Sin React: se puede probar.
 */
import { tiemposTerminal, tiemposTitular } from './components/Escenas';
import { Visual } from './types';

type Sonido = { archivos: string[]; volumen: number; dur: number };

const s = (archivos: string[], volumen: number, dur: number): Sonido => ({ archivos: archivos.map((a) => `cc0/${a}.wav`), volumen, dur });

export const BANCO = {
  /** Barrido de aire en el corte entre escenas (vienen muy fuertes de origen: RMS −4 dB). */
  corte: s(['swish-1', 'swish-3', 'swish-4', 'swish-6', 'swish-8'], 0.22, 0.15),
  /** El golpe sordo que marca el corte. */
  golpeCorte: s(['impactSoft_heavy_000', 'impactSoft_heavy_002'], 0.8, 0.57),
  /** Una tarjeta o un elemento de diagrama que cae en su lugar. */
  aparece: s(['drop_002', 'drop_003'], 0.6, 0.19),
  /** Llega una notificación al celular. */
  notificacion: s(['confirmation_002'], 0.55, 0.54),
  /** Salta la alerta del sistema. */
  alerta: s(['error_005'], 0.9, 0.5),
  /** La cifra empieza a contar (tono que sube). */
  cifraInicio: s(['phaserUp3'], 0.5, 0.54),
  /** Una barra de la gráfica crece. */
  barra: s(['phaserUp1', 'phaserUp2', 'phaserUp4', 'phaserUp5'], 0.6, 0.52),
  /** La ventana del titular se abre (hoja de papel). */
  pagina: s(['bookFlip3'], 1, 0.23),
  /** El marcador pasa sobre el titular. */
  marcador: s(['swish-13'], 0.12, 0.07),
  /** La terminal teclea un comando. */
  comando: s(['select_001', 'select_002'], 0.45, 0.04),
  terminalOk: s(['confirmation_001'], 0.33, 0.29),
  terminalError: s(['error_002'], 0.65, 0.17),
  /** El cursor da clic en un botón (la estrella del repo): clic seco de interfaz, más presente que la tecla. */
  clic: s(['select_002'], 0.8, 0.04),
  /** Cada palabra del golpe de texto. */
  palabra: s(['impactPunch_medium_000', 'impactPunch_medium_001', 'impactPunch_medium_003'], 0.55, 0.46),
  /** La palabra resaltada del golpe de texto: el golpe más fuerte. */
  palabraClave: s(['impactPunch_heavy_002'], 0.85, 0.46),
} as const;

export type Efecto = { archivo: string; en: number[]; volumen: number; frames: number };

/** Reparte los momentos entre las variantes de un sonido (la k-ésima vez usa la variante k), agrupados por archivo. */
export const efectos = (sonido: Sonido, en: number[], fps = 30, desde = 0): Efecto[] => {
  const porArchivo = new Map<string, number[]>();
  en.filter((t) => Number.isFinite(t) && t >= 0).forEach((t, k) => {
    const a = sonido.archivos[(k + desde) % sonido.archivos.length];
    porArchivo.set(a, [...(porArchivo.get(a) ?? []), t]);
  });
  return [...porArchivo].map(([archivo, ts]) => ({ archivo, en: ts, volumen: sonido.volumen, frames: Math.ceil(sonido.dur * fps) + 2 }));
};

/**
 * Sonidos de un visual de noticia. `ms` son los momentos de sus claves (los mismos que usa el visual).
 * Las escenas animadas suenan a lo que hacen; los diagramas de siempre, a una pieza que cae en su lugar.
 */
export const sonidosDeVisual = (v: Visual, ms: number[], fps = 30): Efecto[] => {
  switch (v.tipo) {
    case 'celular':
      return efectos(BANCO.notificacion, ms, fps);
    case 'alerta':
      return efectos(BANCO.alerta, ms.slice(0, 1), fps);
    case 'cifra':
      // Sin remate al final: el confeti del anillo sale en silencio (el usuario no quiere ese sonido)
      return efectos(BANCO.cifraInicio, [ms[0]], fps);
    case 'grafica':
      return efectos(BANCO.barra, ms, fps);
    case 'titular': {
      const { tEscribe, tMarca } = tiemposTitular(v, ms);
      return [...efectos(BANCO.pagina, [tEscribe], fps), ...(Number.isFinite(tMarca) ? efectos(BANCO.marcador, [tMarca], fps) : [])];
    }
    case 'terminal': {
      const ts = tiemposTerminal(v.lineas, ms[0] + 0.15);
      const de = (tipo: string) => v.lineas.map((l, i) => ((l.tipo ?? 'comando') === tipo ? ts[i].desde : NaN));
      return [
        ...efectos(BANCO.comando, de('comando'), fps),
        ...efectos(BANCO.terminalOk, de('ok'), fps),
        ...efectos(BANCO.terminalError, de('error'), fps),
      ];
    }
    case 'gala':
    case 'imagen':
      // Las fotos entran con su cortinilla: suena el aire de la cortinilla, no una pieza que cae
      return efectos(BANCO.marcador, ms, fps);
    case 'tendencia':
      return efectos(BANCO.barra, ms, fps);
    case 'escala':
    case 'dispositivo3d':
    case 'diff':
    case 'timeline':
    case 'mapa3d':
    case 'cita':
      return efectos(BANCO.aparece, ms, fps);
    case 'chat-ia':
      return [...efectos(BANCO.comando, ms.slice(0, 1), fps), ...efectos(BANCO.notificacion, ms.slice(1, 2), fps)];
    case 'repo':
      // La tarjeta cae y luego solo suena el clic del cursor en ★ Star (tClick = ms[0] + 1.35 en RepoGitHub), sin remate
      return [...efectos(BANCO.aparece, ms.slice(0, 1), fps), ...efectos(BANCO.clic, ms.slice(0, 1).map((t) => t + 1.32), fps)];
    case 'morph':
      return [
        ...efectos(BANCO.marcador, ms, fps),
        ...(v.salida && ms.length ? efectos(BANCO.terminalOk, [ms[ms.length - 1] + 0.65], fps) : []),
      ];
    default:
      return efectos(BANCO.aparece, ms, fps);
  }
};

/** Sonidos del golpe de texto: un golpe por palabra, el más fuerte en la resaltada. */
export const sonidosDeImpacto = (frase: string, tiempos: number[], resaltar: string | undefined, fps = 30): Efecto[] => {
  const palabras = frase.split(/\s+/).filter(Boolean);
  const esClave = (i: number) => !!resaltar && palabras[i] === resaltar;
  return [
    ...efectos(BANCO.palabra, tiempos.map((t, i) => (esClave(i) ? NaN : t)), fps),
    ...efectos(BANCO.palabraClave, tiempos.filter((_, i) => esClave(i)), fps),
  ];
};

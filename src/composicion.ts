/**
 * Composición de las escenas de noticias en 1080×1920: zonas seguras de las plataformas,
 * qué maqueta usa cada escena según su visual y dónde va cada pieza. Sin React, para poder probarlo.
 */
import type { Visual } from './types';

/**
 * Zona segura común a TikTok, Reels y Shorts. Arriba van las pestañas, a la derecha la columna de botones
 * y abajo el usuario, la descripción y la música: nada importante debe quedar ahí.
 */
export const ZONA = {
  arriba: 150,
  abajo: 1590,
  izquierda: 50,
  derecha: 1080 - 145,
} as const;

/** Franja de los subtítulos: siempre la misma, debajo del contenido. */
export const SUBTITULOS = { arriba: 1330, abajo: 1560 } as const;

/** El contenido de cada escena termina aquí para no chocar con los subtítulos. */
export const FIN_CONTENIDO = 1300;

/**
 * Maqueta de una escena:
 * - `medio`: una foto o captura es la protagonista (titular más compacto, foto grande y rótulo aparte).
 * - `dato`: una cifra o gráfica; el titular cede espacio al número.
 * - `lista`: elementos que se van sumando (tarjetas, verificaciones, línea de tiempo).
 * - `documento`: una ventana que se lee (titular de la fuente, chat, terminal, cita).
 * - `diagrama`: procesos y relaciones (flujo, red, versus…).
 * - `completa`: ocupa toda la pantalla con su propia cámara (gala, recorrido).
 */
export type Maqueta = 'medio' | 'dato' | 'lista' | 'documento' | 'diagrama' | 'completa';

const MAQUETAS: Record<Visual['tipo'], Maqueta> = {
  imagen: 'medio',
  dispositivo3d: 'medio',
  cifra: 'dato',
  grafica: 'dato',
  tendencia: 'dato',
  escala: 'dato',
  tarjetas: 'lista',
  verificar: 'lista',
  timeline: 'lista',
  cascada: 'lista',
  titular: 'documento',
  'chat-ia': 'documento',
  terminal: 'documento',
  cita: 'documento',
  repo: 'documento',
  diff: 'documento',
  morph: 'documento',
  celular: 'documento',
  alerta: 'documento',
  flujo: 'diagrama',
  red: 'diagrama',
  versus: 'diagrama',
  suma: 'diagrama',
  mapa3d: 'diagrama',
  recorrido: 'completa',
  gala: 'completa',
};

export const maquetaDe = (v?: Visual): Maqueta => (v ? MAQUETAS[v.tipo] : 'diagrama');

/** Líneas que ocupa un titular de `n` caracteres a `fs` px en `ancho` px (Bricolage 800: ~0.53 em por carácter). */
export const lineasTitulo = (n: number, fs: number, ancho: number) => Math.max(1, Math.ceil((n * fs * 0.53) / ancho));

/** Tamaño del titular de escena por maqueta: grande cuando el texto manda, más compacto cuando manda la imagen o el dato. */
const TAM_TITULO: Record<Maqueta, number> = { lista: 92, documento: 88, diagrama: 88, dato: 80, medio: 78, completa: 68 };

/** Renglón superior de la escena: número, línea y temática. Es donde aterriza la pieza de la transición. */
export const RENGLON = { top: 198, alto: 52, x: 70 } as const;

export type Disposicion = {
  maqueta: Maqueta;
  titulo: { top: number; fs: number; lineas: number; ancho: number };
  visual: { top: number; alto: number; left: number; ancho: number };
};

/** Dónde va el titular y cuánto espacio le queda al visual. */
export const disposicionEscena = (titulo: string, v?: Visual): Disposicion => {
  const maqueta = maquetaDe(v);
  const ancho = ZONA.derecha - RENGLON.x - 10;
  let fs = TAM_TITULO[maqueta];
  let lineas = lineasTitulo(titulo.length, fs, ancho);
  // Un titular de tres líneas se come la escena: baja un poco el tamaño antes que dejarlo así
  while (lineas > 2 && fs > 66) {
    fs -= 4;
    lineas = lineasTitulo(titulo.length, fs, ancho);
  }
  const topTitulo = RENGLON.top + RENGLON.alto + 22;
  const finTitulo = topTitulo + Math.round(lineas * fs * 0.98);
  const topVisual = finTitulo + (maqueta === 'medio' ? 34 : 44);
  const todoAncho = v?.tipo === 'recorrido' || v?.tipo === 'gala';
  return {
    maqueta,
    titulo: { top: topTitulo, fs, lineas, ancho },
    visual: {
      top: topVisual,
      alto: FIN_CONTENIDO - topVisual,
      left: todoAncho ? 0 : ZONA.izquierda,
      ancho: todoAncho ? 1080 : ZONA.derecha - ZONA.izquierda,
    },
  };
};

/** Encuadre de una foto dentro de un panel: tamaño a dibujar y desplazamiento para que llene sin deformarse. */
export type EncuadreFoto = { ancho: number; alto: number; x: number; y: number };

/** Cuánto más alto que su proporción natural puede ser el panel: recorta como máximo un 20 % del ancho de la foto. */
export const RECORTE_MAX = 1.25;

/**
 * Alto del panel de una foto según su proporción: las horizontales no dejan franjas vacías arriba y abajo
 * (y se recortan un poco de los lados para ganar presencia), y las verticales (capturas de apps o webs)
 * aprovechan el alto disponible para recorrerse con la cámara.
 */
export const altoPanelFoto = (medidas: { ancho: number; alto: number } | undefined, anchoPanel: number, altoMax: number, recorte = RECORTE_MAX) => {
  if (!medidas) return altoMax;
  const natural = anchoPanel * (medidas.alto / medidas.ancho);
  // Mínimo razonable para una panorámica; máximo, lo que deja libre el rótulo
  return Math.round(Math.max(Math.min(altoMax, 470), Math.min(altoMax, natural * recorte)));
};

/**
 * Recorte inteligente tipo "cover" con punto de interés: la foto llena el panel y el punto (`fx`, `fy`, 0–100)
 * queda lo más centrado posible sin dejar bordes vacíos. `zoom` ≥ 1 acerca alrededor de ese punto.
 */
export const encuadrarFoto = (
  medidas: { ancho: number; alto: number },
  panel: { ancho: number; alto: number },
  fx = 50,
  fy = 40,
  zoom = 1,
): EncuadreFoto => {
  const escala = Math.max(panel.ancho / medidas.ancho, panel.alto / medidas.alto) * Math.max(1, zoom);
  const ancho = medidas.ancho * escala;
  const alto = medidas.alto * escala;
  const centrar = (tam: number, libre: number, f: number) => Math.min(0, Math.max(libre - tam, libre / 2 - (tam * f) / 100));
  return { ancho, alto, x: centrar(ancho, panel.ancho, fx), y: centrar(alto, panel.alto, fy) };
};

/**
 * Recorrido de cámara sobre una captura más alta que su panel (una web o una app): baja despacio
 * de arriba hacia abajo, con pausa al inicio y al final. Devuelve el punto de interés vertical (0–100).
 */
export const recorridoVertical = (t: number, duracion: number) => {
  const inicio = 0.8;
  const fin = Math.max(inicio + 0.5, duracion - 1.2);
  const k = Math.min(1, Math.max(0, (t - inicio) / (fin - inicio)));
  const suave = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
  return 8 + 84 * suave;
};

/**
 * Si la pregunta del cierre es de dos opciones ("¿PHP o Rust?", "¿Burbuja o futuro?"), devuelve las dos
 * para mostrarlas como encuesta. Cada opción debe ser corta (máximo 3 palabras) para que se lea como botón.
 */
export const opcionesEncuesta = (pregunta: string): [string, string] | null => {
  const m = pregunta.trim().match(/^¿\s*(.+?)\s+o\s+(.+?)\s*\?$/i);
  if (!m) return null;
  const corta = (s: string) => s.split(/\s+/).length <= 3 && s.length <= 18;
  const limpiar = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  return corta(m[1]) && corta(m[2]) ? [limpiar(m[1]), limpiar(m[2])] : null;
};

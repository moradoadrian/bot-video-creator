/** Duración de los bloques en frames. Sin React ni CSS, para usarlo también desde los scripts. */
export const FPS = 30;
/** Respiro breve al final de cada bloque (~7 frames): ritmo ágil alineado al cruce de transición. */
export const PAD_SEG = 0.22;

/** Frames de cada bloque (gancho, escenas…, cierre) a partir de las duraciones de audio. */
export const framesPorBloque = (duraciones: number[]) => duraciones.map((d) => Math.round((d + PAD_SEG) * FPS));

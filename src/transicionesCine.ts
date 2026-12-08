/**
 * Reglas y matemática de transiciones cinematográficas (@remotion/transitions).
 * Mantener `TRANS_CINE_FRAMES` par asegura que cada transición esté centrada
 * exactamente en el frame del corte sin desplazar el audio ni cambiar la duración total.
 */
export const TRANS_CINE_FRAMES = 12;
export const MITAD_TRANS = TRANS_CINE_FRAMES / 2;

export type TipoCorteCine = 'zoom' | 'slide-right' | 'wipe-diag' | 'slide-up';

/**
 * Alterna transiciones limpias y editoriales entre bloques:
 * - Corte 0 (Gancho → Escena 1) y último corte (→ Cierre): zoom óptico cinematográfico.
 * - Cortes intermedios: alterna slide, wipe diagonal y zoom para mantener ritmo sin fatiga.
 */
export const tipoCorteCine = (indiceCorte: number, totalCortes: number): TipoCorteCine => {
  if (indiceCorte === 0 || indiceCorte === totalCortes - 1) return 'zoom';
  const ciclo: TipoCorteCine[] = ['slide-right', 'wipe-diag', 'zoom', 'slide-up'];
  return ciclo[(indiceCorte - 1) % ciclo.length];
};

/**
 * Duración extendida de cada secuencia dentro de `<TransitionSeries>` para que la suma total
 * tras restar `(N - 1) * TRANS_CINE_FRAMES` sea EXACTAMENTE igual a `sum(frames)`.
 */
export const duracionSecuenciaTransicion = (durBase: number, idx: number, totalBloques: number): number => {
  if (totalBloques <= 1) return durBase;
  const extraInicio = idx > 0 ? MITAD_TRANS : 0;
  const extraFin = idx < totalBloques - 1 ? MITAD_TRANS : 0;
  return durBase + extraInicio + extraFin;
};

/** Calcula el total de frames resultante de un `<TransitionSeries>` con nuestras duraciones extendidas. */
export const totalFramesConTransiciones = (frames: number[]): number => {
  if (frames.length <= 1) return frames[0] ?? 0;
  const suma = frames.reduce((acc, f, i) => acc + duracionSecuenciaTransicion(f, i, frames.length), 0);
  return suma - (frames.length - 1) * TRANS_CINE_FRAMES;
};

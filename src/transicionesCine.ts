/**
 * Reglas y matemática de transiciones cinematográficas (@remotion/transitions).
 * Mantener `TRANS_CINE_FRAMES` par asegura que cada transición esté centrada
 * exactamente en el frame del corte sin desplazar el audio ni cambiar la duración total.
 */
import type { Maqueta } from './composicion';
import type { TipoCorteCine } from './tematica';

export type { TipoCorteCine };

export const TRANS_CINE_FRAMES = 12;
export const MITAD_TRANS = TRANS_CINE_FRAMES / 2;

/** El corte que mejor recibe a cada maqueta: a una foto se entra con zoom, a una lista como tarjeta, a un dato enfocando. */
const CORTE_PARA: Partial<Record<Maqueta, TipoCorteCine>> = {
  medio: 'zoom',
  lista: 'tarjeta',
  dato: 'desenfoque',
};

/**
 * Plan de cortes de un video de noticias. `entrantes[k]` es la maqueta del bloque que entra en el corte k
 * (null para el cierre). El primer corte usa el sello del tema; cada corte prefiere el que va con lo que entra,
 * nunca repite el anterior y, si hace falta, sigue la rotación del tema.
 */
export const planDeCortes = (cortesTema: TipoCorteCine[], entrantes: (Maqueta | null)[]): TipoCorteCine[] => {
  const plan: TipoCorteCine[] = [];
  entrantes.forEach((m, k) => {
    const previo = plan[k - 1];
    const candidatos: TipoCorteCine[] = [
      ...(k === 0 ? [cortesTema[0]] : []),
      ...(m === null ? (['desenfoque', 'zoom'] as TipoCorteCine[]) : []),
      ...(m && CORTE_PARA[m] ? [CORTE_PARA[m]!] : []),
      ...cortesTema.slice(k % cortesTema.length),
      ...cortesTema,
      'zoom',
      'desenfoque',
    ];
    // Sin repetir los dos cortes anteriores y, si se puede, uno que aún no se haya usado en el video
    const recientes = plan.slice(-2);
    const libres = candidatos.filter((c) => !recientes.includes(c));
    plan.push(libres.find((c) => !plan.includes(c)) ?? libres[0] ?? candidatos.find((c) => c !== previo) ?? 'zoom');
  });
  return plan;
};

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

/**
 * "Cámara" de cada bloque: entra un poco acercada y se asienta, avanza con un zoom lento
 * y da un golpe de acercamiento en los momentos clave (línea resaltada, consola, elemento de un diagrama).
 * Todo en segundos, sin depender de React, para poder probarlo.
 */

/** Cuánto se acerca a lo largo de todo el bloque. */
export const ZOOM_LENTO = 0.03;
/** Acercamiento extra al empezar el bloque, que se asienta enseguida. */
export const ZOOM_ENTRADA = 0.06;
/** Tamaño del golpe en un momento clave. */
export const ZOOM_GOLPE = 0.045;
/** Golpes más juntos que esto se ignoran: la cámara no debe temblar. */
export const SEPARACION_MIN = 1.2;

const ENTRADA = 0.5;
const SUBIDA = 0.12;
const BAJADA = 1.0;

const easeOut = (x: number) => 1 - (1 - x) ** 3;
const easeInOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const fijar01 = (x: number) => Math.min(1, Math.max(0, x));

/** Ordena los momentos, descarta los que caen fuera del bloque y los demasiado juntos. */
export const golpesDeCamara = (tiempos: number[], duracion: number, separacion = SEPARACION_MIN) => {
  const golpes: number[] = [];
  for (const t of tiempos.filter(Number.isFinite).sort((a, b) => a - b)) {
    if (t < 0.3 || t > duracion - 0.3) continue;
    if (golpes.length && t - golpes[golpes.length - 1] < separacion) continue;
    golpes.push(t);
  }
  return golpes;
};

/** Forma de un golpe: sube rápido y regresa suave. dt = segundos desde el golpe. */
const golpe = (dt: number) => {
  if (dt < 0 || dt > SUBIDA + BAJADA) return 0;
  return dt < SUBIDA ? easeOut(dt / SUBIDA) : 1 - easeInOut((dt - SUBIDA) / BAJADA);
};

/** Escala de la cámara en el segundo t del bloque. */
export const zoomCamara = (t: number, duracion: number, golpes: number[]) => {
  const lento = ZOOM_LENTO * fijar01(t / Math.max(0.1, duracion));
  const entrada = ZOOM_ENTRADA * (1 - easeOut(fijar01(t / ENTRADA)));
  const g = golpes.reduce((m, t0) => Math.max(m, golpe(t - t0)), 0);
  return 1 + lento + entrada + ZOOM_GOLPE * g;
};

// ── Reencuadres (videos de noticias) ──
// Cada golpe cambia el encuadre como si fuera un corte de edición: la toma salta a otra posición,
// un poco más cerca o más lejos y apenas girada. Si pasa mucho sin golpes, se agregan de relleno.

/** Encuadres por los que va saltando la cámara. Desplazamientos chicos: las tarjetas no deben salirse del cuadro. */
export const TOMAS = [
  { x: 0, y: 0, giro: 0, zoom: 0 },
  { x: 10, y: -16, giro: -1, zoom: 0.02 },
  { x: -6, y: 10, giro: 0.8, zoom: 0.015 },
  { x: 8, y: -24, giro: 0, zoom: 0.025 },
  { x: -4, y: -8, giro: -0.6, zoom: 0.02 },
];
/** Lo que tarda en llegar a la toma nueva. */
export const CAMBIO_TOMA = 0.3;
/** Más tiempo que esto sin cambiar de toma se siente estático. */
export const HUECO_MAX = 3;

const easeOutExpo = (x: number) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x));

/** Agrega golpes de relleno donde pasan más de `hueco` segundos sin ninguno. Devuelve los de relleno aparte, para su sonido. */
export const conRelleno = (golpes: number[], duracion: number, hueco = HUECO_MAX) => {
  const fin = duracion - 0.8;
  const relleno: number[] = [];
  let previo = 0;
  for (const g of [...golpes, fin]) {
    const n = Math.floor((g - previo) / hueco);
    for (let k = 1; k <= n; k++) {
      const t = previo + ((g - previo) * k) / (n + 1);
      if (t > 0.6 && t < fin) relleno.push(t);
    }
    previo = g;
  }
  return { golpes: [...golpes, ...relleno].sort((a, b) => a - b), relleno };
};

/** Encuadre en el segundo t: desplazamiento, giro, zoom extra y desenfoque mientras viaja. */
export const reencuadre = (t: number, golpes: number[]) => {
  const pasados = golpes.filter((g) => t >= g);
  const k = pasados.length;
  const actual = TOMAS[k % TOMAS.length];
  if (k === 0) return { ...actual, desenfoque: 0 };
  const previa = TOMAS[(k - 1) % TOMAS.length];
  const dt = t - pasados[k - 1];
  const p = easeOutExpo(fijar01(dt / CAMBIO_TOMA));
  const mezcla = (a: number, b: number) => a + (b - a) * p;
  return {
    x: mezcla(previa.x, actual.x),
    y: mezcla(previa.y, actual.y),
    giro: mezcla(previa.giro, actual.giro),
    zoom: mezcla(previa.zoom, actual.zoom),
    // Desenfoque de movimiento solo en el arranque del salto
    desenfoque: 2.5 * (1 - fijar01(dt / (CAMBIO_TOMA * 0.6))),
  };
};

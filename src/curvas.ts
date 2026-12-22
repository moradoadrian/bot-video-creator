/**
 * Curvas de animación compartidas por las plantillas de código y noticias.
 * Una sola fuente para que todo el video se mueva con la misma "física": nada lineal en
 * entradas, salidas ni cambios de estado. Sin React, para poder probarlas.
 */
import type { SpringConfig } from 'remotion';

export const fijar01 = (x: number) => Math.min(1, Math.max(0, x));

/** Arranca lento y acelera: para lo que se va (salidas). */
export const easeIn = (x: number) => fijar01(x) ** 3;
/** Sale rápido y frena suave (cúbica). */
export const easeOut = (x: number) => 1 - (1 - fijar01(x)) ** 3;
/** Frenado exponencial: llega casi de golpe y se asienta largo, como un editor a mano. */
export const easeOutExpo = (x: number) => {
  const p = fijar01(x);
  return p === 1 ? 1 : 1 - 2 ** (-10 * p);
};
/** Acelera y frena: para cambios de estado de ida y vuelta. */
export const easeInOut = (x: number) => {
  const p = fijar01(x);
  return p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
};

/** Resortes de la marca: `firme` sin rebote visible, `suave` para fondos, `vivo` con un rebote ligero. */
export const RESORTE: Record<'firme' | 'suave' | 'vivo', Partial<SpringConfig>> = {
  firme: { damping: 19, stiffness: 210, mass: 0.86 },
  suave: { damping: 22, stiffness: 120, mass: 1 },
  vivo: { damping: 14, stiffness: 180, mass: 0.8 },
};

/** Opciones listas para `interpolate` de Remotion: sin salirse del rango y con curva. */
export const FIJAR = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
/** Entradas y apariciones: arrancan rápido y frenan suave. */
export const CON_FRENO = { ...FIJAR, easing: easeOut };
/** Revelados largos (máscaras, líneas): llegan casi de golpe y se asientan. */
export const CON_FRENO_EXPO = { ...FIJAR, easing: easeOutExpo };
/** Viajes de ida y vuelta (paquetes, barridos de luz): aceleran y frenan. */
export const CON_VAIVEN = { ...FIJAR, easing: easeInOut };
/** Salidas: arrancan lento y aceleran al irse. */
export const CON_ARRANQUE = { ...FIJAR, easing: easeIn };

import React from 'react';
import { interpolate } from 'remotion';
import { CON_FRENO, easeOut } from '../../curvas';

const fijar = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const suave = easeOut;

/**
 * Cómo aparece una foto o un clip dentro de su panel. Ninguno deforma la imagen: solo recortan,
 * enfocan, iluminan o escalan de forma uniforme.
 * - obturador: destello blanco como al tomar la foto.
 * - enfoque: llega desenfocada y la lente la enfoca.
 * - franjas: se arma en franjas verticales, una tras otra.
 * - revelado: sale del gris y la oscuridad hasta el color, como una foto revelándose.
 * - encendido (clips): se abre desde una línea de luz al centro, como una pantalla que se enciende.
 */
export type EfectoEntrada = 'obturador' | 'enfoque' | 'franjas' | 'revelado' | 'encendido';

const PARA_FOTOS: EfectoEntrada[] = ['obturador', 'franjas', 'enfoque', 'revelado'];
const PARA_CLIPS: EfectoEntrada[] = ['encendido', 'enfoque'];

/** Número estable a partir de un texto (la ruta de la foto), para variar sin azar. */
export const semillaDe = (s: string) => {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
};

/** Efecto de cada foto o clip de una escena: fotos seguidas nunca repiten efecto. */
export const efectoDeMedio = (semilla: number, i: number, video: boolean): EfectoEntrada => {
  const lista = video ? PARA_CLIPS : PARA_FOTOS;
  return lista[(semilla + i) % lista.length];
};

/** Estilo de la imagen mientras entra (p de 0 a 1). */
export const estiloEfecto = (e: EfectoEntrada, p: number, ancho: number, alto: number): React.CSSProperties => {
  if (p >= 1) return {};
  const q = suave(p);
  switch (e) {
    case 'obturador':
      return { filter: `brightness(${(1 + 1.4 * (1 - q)).toFixed(3)}) contrast(${(1 - 0.25 * (1 - q)).toFixed(3)})`, transform: `scale(${(1.04 - 0.04 * q).toFixed(4)})` };
    case 'enfoque':
      return { filter: `blur(${(16 * (1 - q)).toFixed(2)}px)`, transform: `scale(${(1.07 - 0.07 * q).toFixed(4)})` };
    case 'revelado':
      return { filter: `grayscale(${(1 - q).toFixed(3)}) sepia(${(0.35 * (1 - q)).toFixed(3)}) brightness(${(0.25 + 0.75 * q).toFixed(3)})` };
    case 'encendido': {
      // Primero la línea se estira a lo ancho, luego se abre de arriba abajo
      const abreX = interpolate(p, [0, 0.35], [0, 1], CON_FRENO);
      const abreY = suave(interpolate(p, [0.3, 1], [0, 1], fijar));
      const mx = ((1 - abreX) * ancho) / 2;
      const my = Math.max(0, ((1 - abreY) * alto) / 2 - 2);
      return { clipPath: `inset(${my.toFixed(1)}px ${mx.toFixed(1)}px)`, filter: `brightness(${(1 + 0.8 * (1 - abreY)).toFixed(3)})` };
    }
    case 'franjas': {
      const N = 6;
      const w = ancho / N;
      const puntos: string[] = [];
      for (let k = 0; k < N; k++) {
        const a = suave(interpolate(p, [k * 0.1, k * 0.1 + 0.5], [0, 1], fijar));
        if (a <= 0) continue;
        // Cada franja baja desde arriba
        const x0 = k * w;
        const x1 = x0 + w + 0.5;
        const y1 = a * alto;
        puntos.push(`${x0.toFixed(1)}px 0px`, `${x1.toFixed(1)}px 0px`, `${x1.toFixed(1)}px ${y1.toFixed(1)}px`, `${x0.toFixed(1)}px ${y1.toFixed(1)}px`, `${x0.toFixed(1)}px 0px`);
      }
      return { clipPath: puntos.length ? `polygon(evenodd, ${puntos.join(', ')})` : 'inset(50%)' };
    }
  }
};

/** Lo que se dibuja encima mientras entra: el destello del obturador, la línea de encendido o el filo de las franjas. */
export const capaEfecto = (e: EfectoEntrada, p: number, acento: string, ancho: number, alto: number): React.ReactNode => {
  if (p >= 1 || p <= 0) return null;
  if (e === 'obturador') {
    const flash = (1 - suave(p * 1.6)) ** 2;
    return <div style={{ position: 'absolute', inset: 0, background: '#fff', opacity: flash * 0.85, pointerEvents: 'none' }} />;
  }
  if (e === 'encendido') {
    const abreX = interpolate(p, [0, 0.35], [0, 1], CON_FRENO);
    const op = interpolate(p, [0, 0.1, 0.5, 0.8], [0, 1, 1, 0], fijar);
    const abreY = suave(interpolate(p, [0.3, 1], [0, 1], fijar));
    const y = alto / 2;
    const dy = (abreY * alto) / 2;
    const linea = (top: number) => (
      <div
        style={{
          position: 'absolute',
          left: ((1 - abreX) * ancho) / 2,
          width: abreX * ancho,
          top: top - 2,
          height: 4,
          background: '#fff',
          boxShadow: `0 0 18px ${acento}, 0 0 42px ${acento}`,
          opacity: op,
        }}
      />
    );
    return (
      <>
        {linea(y - dy)}
        {dy > 2 && linea(y + dy)}
      </>
    );
  }
  if (e === 'franjas') {
    // Filo de color al pie de cada franja mientras baja
    const N = 6;
    const w = ancho / N;
    return (
      <>
        {Array.from({ length: N }, (_, k) => {
          const a = suave(interpolate(p, [k * 0.1, k * 0.1 + 0.5], [0, 1], fijar));
          if (a <= 0 || a >= 1) return null;
          return <div key={k} style={{ position: 'absolute', left: k * w, width: w, top: a * alto - 3, height: 6, background: acento, boxShadow: `0 0 14px ${acento}`, opacity: 0.9 }} />;
        })}
      </>
    );
  }
  return null;
};

/**
 * Golpe de texto: la frase más fuerte de una escena cae en grande al centro, cada palabra en el
 * instante en que la voz la dice. Llega desde cerca de la cámara (grande, girada y desenfocada) y
 * aterriza con rebote; la pantalla tiembla un poco con cada una. La palabra resaltada va sobre una
 * placa del color de acento. Al final todo sale atravesando la cámara.
 */
import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { FONDO, TINTA, TITULO } from '../temaCodigo';
import { normalizar } from '../momentos';
import { fijar, sacudida } from './visualComun';
import { CON_ARRANQUE, CON_FRENO } from '../curvas';

const ENTRA = 0.2;
const SALE = 0.25;

/** Cuánto pesa el golpe en el segundo t: 0 fuera, 1 mientras se lee. Sirve para oscurecer el fondo y ocultar el subtítulo. */
export const pesoImpacto = (t: number, desde: number, hasta: number) =>
  Math.min(interpolate(t, [desde, desde + ENTRA], [0, 1], CON_FRENO), interpolate(t, [hasta - SALE, hasta], [1, 0], CON_ARRANQUE));

/** Tamaño de letra para que la palabra más larga quepa en el ancho y la frase en máximo tres líneas. */
export const tamImpacto = (palabras: string[], ancho: number) => {
  const larga = Math.max(...palabras.map((p) => p.length));
  const total = palabras.join(' ').length;
  return Math.round(Math.min(150, ancho / (larga * 0.62), (ancho * 3) / (total * 0.62)));
};

export const TextoCinetico: React.FC<{
  frase: string;
  /** Segundo (del bloque) en que la voz dice cada palabra de la frase. */
  tiempos: number[];
  desde: number;
  hasta: number;
  resaltar?: string;
  acento: string;
}> = ({ frase, tiempos, desde, hasta, resaltar, acento }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  if (t < desde || t > hasta) return null;
  const palabras = frase.split(/\s+/).filter(Boolean);
  const peso = pesoImpacto(t, desde, hasta);
  const salida = interpolate(t, [hasta - SALE, hasta], [0, 1], CON_ARRANQUE);
  const ANCHO = 860;
  const fs = tamImpacto(palabras, ANCHO);
  const temblor = tiempos.reduce((a, tw) => a + sacudida(t, tw, 0.22, 7, 110), 0);
  const clave = resaltar ? normalizar(resaltar) : null;
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {/* El fondo se oscurece para que la frase mande */}
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse at 50% 45%, rgba(10,8,24,${0.55 * peso}) 0%, rgba(6,4,16,${0.85 * peso}) 75%)` }} />
      <div
        style={{
          position: 'absolute',
          left: 60,
          width: ANCHO,
          top: 420,
          height: 760,
          display: 'flex',
          flexWrap: 'wrap',
          alignContent: 'center',
          justifyContent: 'center',
          columnGap: fs * 0.28,
          rowGap: fs * 0.12,
          transform: `translate(${temblor}px, ${temblor * 0.6}px) scale(${1 + 0.35 * salida ** 2})`,
          opacity: 1 - salida,
          filter: salida > 0.02 ? `blur(${14 * salida ** 2}px)` : undefined,
        }}
      >
        {palabras.map((p, i) => {
          const tw = tiempos[i] - 0.04;
          if (t < tw) {
            // Ocupa su lugar desde el principio: las palabras ya puestas no se mueven cuando llega otra
            return (
              <span key={i} style={{ fontFamily: TITULO, fontWeight: 800, fontSize: fs, lineHeight: 1.05, visibility: 'hidden', textTransform: 'uppercase', padding: '0 0.12em' }}>
                {p}
              </span>
            );
          }
          const s = spring({ frame: (t - tw) * fps, fps, config: { damping: 10, stiffness: 240 } });
          const destacada = clave !== null && normalizar(p) === clave;
          const lado = i % 2 ? 1 : -1;
          return (
            <span
              key={i}
              style={{
                display: 'inline-block',
                fontFamily: TITULO,
                fontWeight: 800,
                fontSize: fs,
                lineHeight: 1.05,
                textTransform: 'uppercase',
                padding: '0 0.12em',
                borderRadius: fs * 0.14,
                color: destacada ? FONDO : TINTA,
                background: destacada ? acento : 'transparent',
                boxShadow: destacada ? `0 0 ${46 * s}px ${acento}AA, 0 18px 44px rgba(0,0,0,0.6)` : 'none',
                textShadow: destacada ? 'none' : `0 ${fs * 0.06}px 0 rgba(0,0,0,0.45), 0 0 30px rgba(0,0,0,0.5)`,
                opacity: Math.min(1, s * 2.2),
                transform: `scale(${1.9 - 0.9 * s}) rotate(${(1 - s) * 10 * lado + (destacada ? -2 : 0)}deg) translateY(${(1 - s) * -40}px)`,
                filter: s < 0.85 ? `blur(${(1 - s) * 10}px)` : undefined,
              }}
            >
              {p}
            </span>
          );
        })}
      </div>
    </div>
  );
};

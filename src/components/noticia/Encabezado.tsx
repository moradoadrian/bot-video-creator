import React from 'react';
import { interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { Disposicion, RENGLON } from '../../composicion';
import { DESPUES } from '../../transiciones';
import { FONDO, MONO, TABULAR, TENUE, TINTA, TITULO } from '../../temaCodigo';
import { SALIDA_TITULO, TituloPorPalabras } from '../Titulares';
import { CON_ARRANQUE } from '../../curvas';

const fijar = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const easeOut = (x: number) => 1 - (1 - x) ** 3;

/**
 * Encabezado de una escena de noticia: un renglón con el número (donde aterriza la pieza de la transición),
 * una línea que se dibuja y la temática; debajo, el titular grande que llega palabra por palabra
 * y se despide en cascada antes del corte.
 */
export const EncabezadoNoticia: React.FC<{
  numero: number;
  total: number;
  titulo: string;
  tema: string;
  acento: string;
  disp: Disposicion;
}> = ({ numero, total, titulo, tema, acento, disp }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const linea = easeOut(interpolate(frame, [4, 20], [0, 1], fijar));
  const letras = Math.floor(interpolate(frame, [8, 8 + tema.length * 0.9], [0, tema.length], fijar));
  const sale = interpolate(frame, [durationInFrames - SALIDA_TITULO, durationInFrames - 1], [0, 1], CON_ARRANQUE);
  return (
    <>
      <div
        style={{
          position: 'absolute',
          top: RENGLON.top,
          left: RENGLON.x,
          height: RENGLON.alto,
          display: 'flex',
          alignItems: 'center',
          gap: 18,
          opacity: 1 - sale,
        }}
      >
        <div
          style={{
            height: RENGLON.alto,
            boxSizing: 'border-box',
            display: 'flex',
            alignItems: 'center',
            fontFamily: MONO,
            fontWeight: 700,
            fontSize: 30,
            color: FONDO,
            background: acento,
            borderRadius: 12,
            padding: '0 16px',
            boxShadow: `inset 0 1px 0 rgba(255,255,255,0.4), 0 8px 22px ${acento}44`,
            ...TABULAR,
            // La trae la pieza de la transición: aparece cuando aterriza y se va cuando despega
            opacity: frame < DESPUES ? 0 : 1,
            transform: `scale(${frame < DESPUES ? 0 : 1 + 0.06 * Math.max(0, 1 - (frame - DESPUES) / 5)})`,
          }}
        >
          {numero}/{total}
        </div>
        <div style={{ width: 64 * linea, height: 3, borderRadius: 2, background: `${acento}AA` }} />
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 24, letterSpacing: '0.16em', color: TENUE, whiteSpace: 'pre' }}>
          {tema.toUpperCase().slice(0, letras)}
        </div>
      </div>
      <TituloPorPalabras
        conRaya={false}
        editorial
        conSalida
        texto={titulo}
        acento={acento}
        style={{
          position: 'absolute',
          top: disp.titulo.top,
          left: RENGLON.x,
          width: disp.titulo.ancho,
          fontFamily: TITULO,
          fontWeight: 800,
          fontSize: disp.titulo.fs,
          lineHeight: 0.98,
          letterSpacing: '-0.035em',
          color: TINTA,
          textWrap: 'balance',
        }}
      />
    </>
  );
};

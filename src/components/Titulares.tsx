import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { EDITORIAL, TABULAR } from '../temaCodigo';

/** La palabra que se remarca en el gancho: la que trae un número, o si no la más larga. */
export const palabraFuerte = (palabras: string[]) => {
  const conNumero = palabras.findIndex((p) => /\d/.test(p));
  if (conNumero >= 0) return conNumero;
  let mejor = -1;
  palabras.forEach((p, i) => {
    if (p.replace(/[^\p{L}]/gu, '').length >= 5 && (mejor < 0 || p.length > palabras[mejor].length)) mejor = i;
  });
  return mejor;
};

/**
 * Elige qué palabra adopta el contraste editorial en serif itálica (Instrument Serif):
 * si la palabra fuerte es alfabética (sin números/siglas cortas), ella misma lleva el serif itálico;
 * si la palabra fuerte es un número o sigla (p. ej. "2026" o "3D"), la palabra alfabética más larga
 * aporta el contraste editorial en tinta clara mientras el número queda en geométrica bold.
 */
export const indiceEditorial = (palabras: string[], fuerte: number): number => {
  const esAlfabetica = (p: string) => {
    const letras = p.replace(/[^\p{L}]/gu, '');
    return letras.length >= 4 && !/\d/.test(p) && !/^[A-Z0-9]{2,4}$/.test(p.replace(/[^A-Za-z0-9]/g, ''));
  };
  if (fuerte >= 0 && esAlfabetica(palabras[fuerte])) return fuerte;
  let mejor = -1;
  palabras.forEach((p, i) => {
    if (i !== fuerte && esAlfabetica(p) && p.replace(/[^\p{L}]/gu, '').length >= 5) {
      if (mejor < 0 || p.length > palabras[mejor].length) mejor = i;
    }
  });
  return mejor;
};

export const easeExpoOut = (x: number) => (x >= 1 ? 1 : x <= 0 ? 0 : 1 - 2 ** (-10 * x));
const easeInCubic = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x ** 3);

/** Cuadros que dura la salida del titular al final del bloque. */
export const SALIDA_TITULO = 9;

/**
 * Revelación editorial por palabras (masked slide-up con desaceleración Expo Out):
 * combina Bricolage Grotesque compacta con acento en serif itálica (Instrument Serif)
 * cuando `editorial` está activo (noticias tech).
 * Con `conSalida`, en los últimos cuadros del bloque cada palabra sube y se esconde tras su máscara,
 * en cascada, para que el titular se despida antes del corte.
 */
export const TituloPorPalabras: React.FC<{
  texto: string;
  acento: string;
  style: React.CSSProperties;
  sinRaya?: boolean;
  conRaya?: boolean;
  editorial?: boolean;
  conSalida?: boolean;
}> = ({ texto, acento, style, sinRaya, conRaya = true, editorial = false, conSalida = false }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const palabras = texto.split(/\s+/).filter(Boolean);
  const fuerte = palabraFuerte(palabras);
  const serifIdx = editorial ? indiceEditorial(palabras, fuerte) : -1;
  // Adelantado: la primera palabra ya aparece desde el cuadro 0
  const ADELANTO = 5;
  const RETRASO = 2.2;
  const DUR_PALABRA = 14;
  const tFin = Math.round(palabras.length * RETRASO) + 2;
  const raya = easeExpoOut((frame - tFin) / 14);
  const restantes = durationInFrames - frame;
  return (
    <div style={{ letterSpacing: '-0.035em', ...style }}>
      {palabras.map((p, i) => {
        const f = frame + ADELANTO - i * RETRASO;
        const s = f < 0 ? 0 : easeExpoOut(f / DUR_PALABRA);
        // Salida en cascada: la primera palabra se va primero
        const sale = conSalida ? easeInCubic((SALIDA_TITULO - restantes + 1 - i * 0.8) / (SALIDA_TITULO * 0.7)) : 0;
        const falta = 1 - s;
        const esFuerte = i === fuerte;
        const esSerif = i === serifIdx;
        const golpe = esFuerte && f > 0 ? Math.exp(-Math.max(0, f - 5) / 6) * Math.max(0, Math.sin(Math.min(f, 15) / 3)) * 0.045 : 0;
        return (
          <React.Fragment key={i}>
            <span
              style={{
                display: 'inline-block',
                overflow: 'hidden',
                verticalAlign: 'baseline',
                paddingTop: '0.1em',
                paddingBottom: '0.18em',
                paddingRight: esSerif ? '0.08em' : undefined,
                marginTop: '-0.1em',
                marginBottom: '-0.18em',
                marginRight: esSerif ? '-0.06em' : undefined,
              }}
            >
              <span
                style={{
                  display: 'inline-block',
                  opacity: Math.min(1, s * 2.4) * (1 - sale * 0.6),
                  fontFamily: esSerif ? EDITORIAL : undefined,
                  fontStyle: esSerif ? 'italic' : undefined,
                  fontWeight: esSerif ? 400 : undefined,
                  fontSize: esSerif ? '1.16em' : undefined,
                  letterSpacing: esSerif ? '-0.01em' : undefined,
                  ...(esFuerte && /\d/.test(p) ? TABULAR : {}),
                  color: esFuerte ? acento : undefined,
                  textShadow: esFuerte ? `0 0 32px ${acento}4D` : 'none',
                  transform: `translateY(${(falta - sale) * 108}%) scale(${1 + golpe})`,
                  transformOrigin: 'left bottom',
                }}
              >
                {p}
              </span>
            </span>{' '}
          </React.Fragment>
        );
      })}
      {/* Al final del gancho la raya despega y se convierte en el número de la primera escena */}
      {conRaya && (
        <div
          style={{
            height: 14,
            width: 320 * raya,
            borderRadius: 7,
            background: `linear-gradient(90deg, ${acento}CC, ${acento})`,
            boxShadow: `0 0 22px ${acento}55`,
            marginTop: 22,
            opacity: sinRaya ? 0 : 1,
          }}
        />
      )}
    </div>
  );
};

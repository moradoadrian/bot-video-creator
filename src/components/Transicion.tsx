/**
 * Transición editorial entre dos bloques: la pieza de la escena que termina despega, se
 * transforma (morph con @remotion/paths) en una cápsula luminosa al centro, cambia de
 * número justo en el corte con un pulso limpio y aterriza transformada en la pieza siguiente.
 */
import { interpolatePath, translatePath } from '@remotion/paths';
import { makeRect } from '@remotion/shapes';
import React from 'react';
import { AbsoluteFill, interpolateColors, useCurrentFrame } from 'remotion';
import { FONDO, MONO, SIN_LIGADURAS } from '../temaCodigo';
import { CENTRO, Pieza } from '../transiciones';

const fijar01 = (x: number) => Math.min(1, Math.max(0, x));
const easeIn = (x: number) => fijar01(x) ** 3;
/** Frenado firme con un asentamiento muy sutil (sin rebote caricaturesco). */
const easeOutCrisp = (x: number) => {
  const p = fijar01(x) - 1;
  return 1 + 1.15 * p ** 3 + 0.15 * p ** 2;
};

const contorno = (p: Pieza) => {
  const r = Math.min(p.radio, p.alto / 2, p.ancho / 2);
  return translatePath(makeRect({ width: p.ancho, height: p.alto, cornerRadius: r }).path, p.x, p.y);
};

// Cápsula/orbe limpio al centro de la pantalla (reemplaza la estrella de 9 puntas)
const ORBE_TAM = 126;
const ORBE_CAJA: Pieza = {
  x: CENTRO.x + (CENTRO.ancho - ORBE_TAM) / 2,
  y: CENTRO.y + (CENTRO.alto - ORBE_TAM) / 2,
  ancho: ORBE_TAM,
  alto: ORBE_TAM,
  radio: ORBE_TAM / 2,
};
const ORBE = contorno(ORBE_CAJA);

const mezcla = (a: Pieza, b: Pieza, p: number): Pieza => ({
  x: a.x + (b.x - a.x) * p,
  y: a.y + (b.y - a.y) * p,
  ancho: a.ancho + (b.ancho - a.ancho) * p,
  alto: a.alto + (b.alto - a.alto) * p,
  radio: a.radio + (b.radio - a.radio) * p,
});

export const Transicion: React.FC<{
  desde: Pieza;
  hacia: Pieza;
  colorDesde: string;
  colorHacia: string;
  textoDesde: string;
  textoHacia: string;
  antes: number;
  despues: number;
  /** En noticias dinámicas evita anillos y láseres centrales para no competir con el corte de pantalla completa. */
  sutil?: boolean;
}> = ({ desde, hacia, colorDesde, colorHacia, textoDesde, textoHacia, antes, despues, sutil = false }) => {
  const frame = useCurrentFrame();

  /** Forma, caja y color en el frame f (puede ser fraccionario, para la estela). */
  const estado = (f: number) => {
    if (f < antes) {
      const p = easeIn(f / antes);
      return { d: interpolatePath(p, contorno(desde), ORBE), caja: mezcla(desde, ORBE_CAJA, p), color: colorDesde, p: p * 0.5 };
    }
    const p = easeOutCrisp((f - antes) / despues);
    const p01 = fijar01(p);
    return {
      d: interpolatePath(p01, ORBE, contorno(hacia)),
      caja: mezcla(ORBE_CAJA, hacia, p),
      color: interpolateColors(fijar01((f - antes) / (despues * 0.55)), [0, 1], [colorDesde, colorHacia]),
      p: 0.5 + 0.5 * p01,
    };
  };

  const ahora = estado(frame);
  // Al aterrizar le cede el lugar a la pieza real de inmediato, para que no se vea doble
  const desvanece = 1 - fijar01((frame - antes - despues + 1) / 2);
  // El número hace un micro-fade limpio justo en el corte
  const opacidadTexto = Math.min(1, Math.abs(frame - antes) / 2.2);
  const texto = frame < antes ? textoDesde : textoHacia;
  const fs = Math.min(ahora.caja.alto * 0.55, ahora.caja.ancho / Math.max(1, texto.length * 0.6 + 0.6));
  const anillo = frame >= antes ? fijar01((frame - antes) / 11) : 0;
  const cx = CENTRO.x + CENTRO.ancho / 2;
  const cy = CENTRO.y + CENTRO.alto / 2;
  const destelloCentro = Math.max(0, 1 - Math.abs(frame - antes) / 5);
  const estela = [0.9, 1.8, 2.7, 3.6, 4.5].map((k, i) => ({
    ...estado(Math.max(0, frame - k)),
    o: (sutil ? 0.55 : 1) * [0.22, 0.15, 0.1, 0.06, 0.03][i],
  }));

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', opacity: desvanece }}>
      {/* Pulso de luz radial + haz horizontal sutil justo en el corte (solo cuando manda esta transición) */}
      {!sutil && destelloCentro > 0 && (
        <>
          <div
            style={{
              position: 'absolute',
              left: cx - 220,
              top: cy - 220,
              width: 440,
              height: 440,
              borderRadius: '50%',
              background: `radial-gradient(circle, ${colorHacia}55 0%, ${colorHacia}18 42%, transparent 72%)`,
              opacity: destelloCentro,
              transform: `scale(${0.7 + (1 - destelloCentro) * 0.6})`,
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: cx - 340,
              top: cy - 2,
              width: 680,
              height: 4,
              borderRadius: 2,
              background: `linear-gradient(90deg, transparent, ${colorHacia}, transparent)`,
              opacity: destelloCentro * 0.75,
              transform: `scaleX(${0.4 + destelloCentro * 0.7})`,
            }}
          />
        </>
      )}

      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        {!sutil && frame >= antes && anillo < 1 && (
          <>
            <circle
              cx={cx}
              cy={cy}
              r={72 + 190 * (1 - (1 - anillo) ** 3)}
              fill="none"
              stroke={colorHacia}
              strokeWidth={4 * (1 - anillo)}
              opacity={(1 - anillo) * 0.75}
            />
            <circle
              cx={cx}
              cy={cy}
              r={54 + 120 * (1 - (1 - anillo) ** 2)}
              fill="none"
              stroke="rgba(244,241,255,0.65)"
              strokeWidth={1.8 * (1 - anillo)}
              opacity={(1 - anillo) * 0.5}
            />
          </>
        )}
        {estela.map((e, i) => (
          <path key={i} d={e.d} fill={e.color} opacity={e.o} />
        ))}
        <path
          d={ahora.d}
          fill={ahora.color}
          stroke="rgba(244,241,255,0.35)"
          strokeWidth={1.5}
          style={{ filter: `drop-shadow(0 0 18px ${ahora.color}66)` }}
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          left: ahora.caja.x,
          top: ahora.caja.y,
          width: ahora.caja.ancho,
          height: ahora.caja.alto,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: MONO,
          fontWeight: 700,
          fontSize: fs,
          color: FONDO,
          whiteSpace: 'pre',
          ...SIN_LIGADURAS,
          opacity: opacidadTexto,
          transform: `scale(${0.88 + 0.12 * opacidadTexto})`,
        }}
      >
        {texto}
      </div>
    </AbsoluteFill>
  );
};

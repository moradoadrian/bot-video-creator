/** Piezas compartidas por los diagramas (Visual.tsx) y las escenas animadas (Escenas.tsx). */
import React from 'react';
import { spring } from 'remotion';
import { TENUE, TEXTO, TINTA, TITULO } from '../temaCodigo';
import { ItemVisual } from '../types';

export type Ctx = { frame: number; fps: number; t: number };

/** 0 antes del segundo `desde`; luego un resorte editorial firme sin rebote excesivo. */
export const entrada = ({ frame, fps }: Ctx, desde: number, rigido = 210) => {
  const f0 = Math.round(desde * fps);
  return frame < f0 ? 0 : spring({ frame: frame - f0, fps, config: { damping: 19, stiffness: rigido, mass: 0.86 } });
};

export const pop = (s: number, dy = 24, extra = ''): React.CSSProperties => ({
  opacity: Math.min(1, s * 1.6),
  transform: `translateY(${(1 - s) * dy}px) scale(${0.93 + 0.07 * s})${extra ? ` ${extra}` : ''}`,
});

/**
 * Reflejo de cristal: una franja de luz cruza el panel una vez, justo cuando se asienta.
 * El panel que lo contiene necesita position: relative y overflow: hidden.
 */
export const Reflejo: React.FC<{ t: number; desde: number; dur?: number; fuerza?: number }> = ({ t, desde, dur = 1.1, fuerza = 1 }) => {
  const p = (t - desde) / dur;
  if (p <= 0 || p >= 1) return null;
  // Cruza a ritmo parejo mientras está en su punto más brillante (no de golpe al principio)
  const x = -25 + (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2) * 150;
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 3,
        mixBlendMode: 'screen',
        opacity: fuerza * Math.sin(p * Math.PI),
        background: `linear-gradient(105deg, transparent ${x - 22}%, rgba(244,241,255,0.14) ${x - 8}%, rgba(244,241,255,0.42) ${x}%, rgba(244,241,255,0.14) ${x + 8}%, transparent ${x + 22}%)`,
      }}
    />
  );
};

/**
 * Flotación de un elemento que ya llegó: sube, baja y se ladea apenas, cada uno a su ritmo
 * (según `i`), para que la pantalla nunca se quede congelada. Crece con `s` para no estorbar la entrada.
 */
export const flotar = (c: Ctx, i: number, s = 1) => {
  const k = Math.min(1, Math.max(0, s));
  const y = Math.sin(c.t * 1.25 + i * 2.1) * 5 * k;
  const giro = Math.sin(c.t * 0.9 + i * 1.3) * 0.35 * k;
  return `translateY(${y.toFixed(2)}px) rotate(${giro.toFixed(3)}deg)`;
};

export const fijar = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

export const Textos: React.FC<{ item: ItemVisual; tam: number; centro?: boolean; color?: string; tenue?: string }> = ({
  item,
  tam,
  centro,
  color = TINTA,
  tenue = TENUE,
}) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, textAlign: centro ? 'center' : 'left', minWidth: 0 }}>
    <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: tam, lineHeight: 1.02, letterSpacing: '-0.024em', color, textWrap: 'balance' }}>
      {item.texto}
    </div>
    {item.detalle && (
      <div style={{ fontFamily: TEXTO, fontWeight: 600, fontSize: tam * 0.58, lineHeight: 1.24, letterSpacing: '-0.008em', color: tenue }}>
        {item.detalle}
      </div>
    )}
  </div>
);

/** Superficie Dark Glass de estudio con luz direccional superior (estilo Linear/Apple) y sombras de contacto. */
export const panelGlass = (color: string, activa = true, radio = 28): React.CSSProperties => ({
  background: 'linear-gradient(168deg, rgba(28, 24, 56, 0.84) 0%, rgba(12, 10, 26, 0.94) 100%)',
  backdropFilter: 'blur(20px)',
  WebkitBackdropFilter: 'blur(20px)',
  borderRadius: radio,
  border: `1px solid ${activa ? `${color}55` : 'rgba(244, 241, 255, 0.10)'}`,
  borderTop: `1.5px solid ${activa ? `${color}AA` : 'rgba(244, 241, 255, 0.22)'}`,
  boxShadow: activa
    ? `inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 4px 12px rgba(0, 0, 0, 0.42), 0 28px 64px rgba(0, 0, 0, 0.60), 0 0 42px ${color}24`
    : `inset 0 1px 0 rgba(244, 241, 255, 0.14), 0 4px 10px rgba(0, 0, 0, 0.32), 0 18px 40px rgba(0, 0, 0, 0.44)`,
});

/** Silueta fantasma ultra-discreta para ranuras aún vacías (sin borde punteado de wireframe). */
export const siluetaGlass = (radio = 28): React.CSSProperties => ({
  background: 'linear-gradient(168deg, rgba(24, 20, 48, 0.18) 0%, rgba(12, 10, 26, 0.10) 100%)',
  borderRadius: radio,
  border: '1px solid rgba(244, 241, 255, 0.045)',
});

export const tarjeta = (color: string, activa: boolean): React.CSSProperties => panelGlass(color, activa, 30);

/** Índice del último elemento que ya apareció; -1 si ninguno. */
export const ultimo = (ms: number[], t: number) => ms.reduce((acc, m, i) => (m <= t ? i : acc), -1);

/** Temblor que se apaga: para choques, alarmas y vibraciones. */
export const sacudida = (t: number, desde: number, dur: number, amplitud: number, rapidez = 70) => {
  const k = (t - desde) / dur;
  return k < 0 || k > 1 ? 0 : Math.sin((t - desde) * rapidez) * amplitud * (1 - k);
};

/** Piezas compartidas por los diagramas (Visual.tsx) y las escenas animadas (Escenas.tsx). */
import React from 'react';
import { spring } from 'remotion';
import { BORDE, EDITOR, TENUE, TEXTO, TINTA, TITULO } from '../temaCodigo';
import { ItemVisual } from '../types';

export type Ctx = { frame: number; fps: number; t: number };

/** 0 antes del segundo `desde`; luego un resorte hacia 1. */
export const entrada = ({ frame, fps }: Ctx, desde: number, rigido = 170) => {
  const f0 = Math.round(desde * fps);
  return frame < f0 ? 0 : spring({ frame: frame - f0, fps, config: { damping: 14, stiffness: rigido } });
};

export const pop = (s: number, dy = 30): React.CSSProperties => ({
  opacity: Math.min(1, s * 1.4),
  transform: `translateY(${(1 - s) * dy}px) scale(${0.82 + 0.18 * s})`,
});

export const fijar = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

export const Textos: React.FC<{ item: ItemVisual; tam: number; centro?: boolean; color?: string; tenue?: string }> = ({
  item,
  tam,
  centro,
  color = TINTA,
  tenue = TENUE,
}) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, textAlign: centro ? 'center' : 'left', minWidth: 0 }}>
    <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: tam, lineHeight: 1.0, color, textWrap: 'balance' }}>{item.texto}</div>
    {item.detalle && (
      <div style={{ fontFamily: TEXTO, fontWeight: 800, fontSize: tam * 0.62, lineHeight: 1.15, color: tenue }}>{item.detalle}</div>
    )}
  </div>
);

export const tarjeta = (color: string, activa: boolean): React.CSSProperties => ({
  background: EDITOR,
  borderRadius: 30,
  border: `3px solid ${activa ? color : BORDE}`,
  boxShadow: activa ? `10px 10px 0 ${color}` : `6px 6px 0 ${color}55`,
});

/** Índice del último elemento que ya apareció; -1 si ninguno. */
export const ultimo = (ms: number[], t: number) => ms.reduce((acc, m, i) => (m <= t ? i : acc), -1);

/** Temblor que se apaga: para choques, alarmas y vibraciones. */
export const sacudida = (t: number, desde: number, dur: number, amplitud: number, rapidez = 70) => {
  const k = (t - desde) / dur;
  return k < 0 || k > 1 ? 0 : Math.sin((t - desde) * rapidez) * amplitud * (1 - k);
};

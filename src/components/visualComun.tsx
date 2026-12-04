/** Piezas compartidas por los diagramas (Visual.tsx) y las escenas animadas (Escenas.tsx). */
import React from 'react';
import { spring } from 'remotion';
import { TENUE, TEXTO, TINTA, TITULO } from '../temaCodigo';
import { ItemVisual } from '../types';

export type Ctx = { frame: number; fps: number; t: number };

/** 0 antes del segundo `desde`; luego un resorte firme hacia 1. */
export const entrada = ({ frame, fps }: Ctx, desde: number, rigido = 190) => {
  const f0 = Math.round(desde * fps);
  return frame < f0 ? 0 : spring({ frame: frame - f0, fps, config: { damping: 16, stiffness: rigido } });
};

export const pop = (s: number, dy = 26): React.CSSProperties => ({
  opacity: Math.min(1, s * 1.5),
  transform: `translateY(${(1 - s) * dy}px) scale(${0.9 + 0.1 * s})`,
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
    <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: tam, lineHeight: 1.04, color, textWrap: 'balance' }}>{item.texto}</div>
    {item.detalle && (
      <div style={{ fontFamily: TEXTO, fontWeight: 800, fontSize: tam * 0.62, lineHeight: 1.18, color: tenue }}>{item.detalle}</div>
    )}
  </div>
);

/** Superficie Dark Glass con iluminación de borde superior y halo ambiental del color de acento. */
export const panelGlass = (color: string, activa = true, radio = 30): React.CSSProperties => ({
  background: 'linear-gradient(165deg, rgba(26, 22, 52, 0.86) 0%, rgba(14, 12, 30, 0.92) 100%)',
  backdropFilter: 'blur(18px)',
  WebkitBackdropFilter: 'blur(18px)',
  borderRadius: radio,
  border: `1.5px solid ${activa ? `${color}88` : 'rgba(244, 241, 255, 0.13)'}`,
  boxShadow: activa
    ? `inset 0 1px 0 rgba(244, 241, 255, 0.24), 0 24px 56px rgba(0, 0, 0, 0.56), 0 0 38px ${color}2B`
    : `inset 0 1px 0 rgba(244, 241, 255, 0.14), 0 16px 38px rgba(0, 0, 0, 0.42)`,
});

/** Silueta discreta para tarjetas que aún no aparecen, evitando vacíos bruscos en pantalla. */
export const siluetaGlass = (radio = 30): React.CSSProperties => ({
  background: 'rgba(14, 12, 30, 0.30)',
  borderRadius: radio,
  border: '1.5px dashed rgba(244, 241, 255, 0.11)',
});

export const tarjeta = (color: string, activa: boolean): React.CSSProperties => panelGlass(color, activa, 30);

/** Índice del último elemento que ya apareció; -1 si ninguno. */
export const ultimo = (ms: number[], t: number) => ms.reduce((acc, m, i) => (m <= t ? i : acc), -1);

/** Temblor que se apaga: para choques, alarmas y vibraciones. */
export const sacudida = (t: number, desde: number, dur: number, amplitud: number, rapidez = 70) => {
  const k = (t - desde) / dur;
  return k < 0 || k > 1 ? 0 : Math.sin((t - desde) * rapidez) * amplitud * (1 - k);
};

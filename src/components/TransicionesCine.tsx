import type { TransitionPresentation, TransitionPresentationComponentProps } from '@remotion/transitions';
import { slide } from '@remotion/transitions/slide';
import { wipe } from '@remotion/transitions/wipe';
import React from 'react';
import { AbsoluteFill, interpolate, random, useCurrentFrame, useVideoConfig } from 'remotion';
import { TipoCorteCine, tipoCorteCine } from '../transicionesCine';

const fijar = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/**
 * Presentación personalizada para `@remotion/transitions`:
 * Zoom óptico sutil con desenfoque cinematográfico (100% CSS, compatible con cualquier Chromium).
 */
const ZoomCrossfadeComponent: React.FC<TransitionPresentationComponentProps<Record<string, never>>> = ({
  children,
  presentationDirection,
  presentationProgress,
}) => {
  const entrando = presentationDirection === 'entering';
  const scale = entrando
    ? interpolate(presentationProgress, [0, 1], [1.06, 1], fijar)
    : interpolate(presentationProgress, [0, 1], [1, 0.94], fijar);
  const opacity = entrando
    ? interpolate(presentationProgress, [0, 0.72], [0, 1], fijar)
    : interpolate(presentationProgress, [0.22, 1], [1, 0], fijar);
  const blur = entrando
    ? interpolate(presentationProgress, [0, 0.75], [5, 0], fijar)
    : interpolate(presentationProgress, [0.2, 1], [0, 5], fijar);

  return (
    <AbsoluteFill
      style={{
        opacity,
        transform: `scale(${scale.toFixed(4)})`,
        filter: blur > 0.1 ? `blur(${blur.toFixed(2)}px)` : undefined,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

export const zoomCrossfade = (): TransitionPresentation<Record<string, never>> => ({
  component: ZoomCrossfadeComponent,
  props: {},
});

/** Devuelve la presentación de `@remotion/transitions` correspondiente al corte indicado. */
export const presentacionCorte = (indiceCorte: number, totalCortes: number): TransitionPresentation<any> => {
  const tipo: TipoCorteCine = tipoCorteCine(indiceCorte, totalCortes);
  if (tipo === 'slide-right') return slide({ direction: 'from-right' });
  if (tipo === 'wipe-diag') return wipe({ direction: 'from-bottom-left' });
  if (tipo === 'slide-up') return slide({ direction: 'from-bottom' });
  return zoomCrossfade();
};

/**
 * Light leak anamórfico determinista para `@remotion/transitions` (`TransitionSeries.Overlay`)
 * o cortes directos: combina haz prismático diagonal, destello horizontal anamórfico y 3 bokehs suaves.
 */
export const LightLeakCine: React.FC<{ color: string; colorSec?: string; semilla?: number }> = ({
  color,
  colorSec = '#B79CFF',
  semilla = 1,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const p = durationInFrames > 1 ? frame / (durationInFrames - 1) : 0.5;
  const envolvente = Math.sin(Math.PI * Math.min(1, Math.max(0, p)));
  const r = (k: string) => random(`leak-${semilla}-${k}`);
  const angulo = -26 + (r('ang') - 0.5) * 18;
  const yStreak = 420 + r('ys') * 520;

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: 'screen', overflow: 'hidden' }}>
      {/* Haz diagonal prismático (color primario + secundario de la marca) */}
      <div
        style={{
          position: 'absolute',
          top: -360,
          left: interpolate(p, [0, 1], [-860, 1340], fijar),
          width: 780,
          height: 2650,
          transform: `rotate(${angulo.toFixed(1)}deg)`,
          background: `linear-gradient(90deg, transparent 0%, ${colorSec}33 26%, ${color}78 52%, ${colorSec}28 76%, transparent 100%)`,
          opacity: envolvente * 0.58,
          filter: 'blur(34px)',
        }}
      />

      {/* Destello horizontal anamórfico (lente de cine) */}
      <div
        style={{
          position: 'absolute',
          left: -120,
          right: -120,
          top: yStreak,
          height: 160,
          background: `radial-gradient(ellipse 68% 42% at ${interpolate(p, [0, 1], [15, 85], fijar)}% 50%, ${color}99 0%, ${colorSec}44 42%, transparent 78%)`,
          opacity: envolvente * 0.48,
          filter: 'blur(18px)',
        }}
      />

      {/* Orbes bokeh flotantes */}
      {[0, 1, 2].map((i) => {
        const tam = 140 + r(`sz-${i}`) * 220;
        const bx = interpolate(p, [0, 1], [120 + i * 260, 280 + i * 290], fijar);
        const by = 280 + r(`by-${i}`) * 1100;
        const col = i === 1 ? colorSec : color;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: bx - tam / 2,
              top: by - tam / 2,
              width: tam,
              height: tam,
              borderRadius: '50%',
              background: `radial-gradient(circle, ${col}55 0%, ${col}1A 52%, transparent 76%)`,
              opacity: envolvente * (0.34 - i * 0.06),
              filter: 'blur(10px)',
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

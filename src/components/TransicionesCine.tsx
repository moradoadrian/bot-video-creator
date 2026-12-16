import type { TransitionPresentation, TransitionPresentationComponentProps } from '@remotion/transitions';
import React from 'react';
import { AbsoluteFill, interpolate, random, useCurrentFrame, useVideoConfig } from 'remotion';
import { TipoCorteCine, tipoCorteCine } from '../transicionesCine';

const fijar = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/**
 * Presentación personalizada para `@remotion/transitions`:
 * Zoom óptico cinematográfico con pico de desenfoque en el punto medio del corte.
 */
const ZoomCrossfadeComponent: React.FC<TransitionPresentationComponentProps<Record<string, never>>> = ({
  children,
  presentationDirection,
  presentationProgress,
}) => {
  const entrando = presentationDirection === 'entering';
  const pico = Math.sin(Math.PI * presentationProgress);
  const scale = entrando
    ? interpolate(presentationProgress, [0, 1], [1.11, 1], fijar)
    : interpolate(presentationProgress, [0, 1], [1, 0.92], fijar);
  const opacity = entrando
    ? interpolate(presentationProgress, [0, 0.65], [0, 1], fijar)
    : interpolate(presentationProgress, [0.25, 1], [1, 0], fijar);
  const blur = pico * 6.5;

  return (
    <AbsoluteFill
      style={{
        opacity,
        transform: `scale(${scale.toFixed(4)})`,
        filter: blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : undefined,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

/**
 * Whip-pan editorial (horizontal o vertical) con motion blur óptico en el pico de velocidad
 * y profundidad de escala (la toma saliente retrocede mientras la entrante aterriza firme).
 */
const WhipSlideComponent: React.FC<TransitionPresentationComponentProps<{ eje: 'x' | 'y' }>> = ({
  children,
  presentationDirection,
  presentationProgress,
  passedProps,
}) => {
  const entrando = presentationDirection === 'entering';
  const pico = Math.sin(Math.PI * presentationProgress);
  const blur = pico * 8;

  if (passedProps.eje === 'x') {
    const tx = entrando
      ? interpolate(presentationProgress, [0, 1], [100, 0], fijar)
      : interpolate(presentationProgress, [0, 1], [0, -28], fijar);
    const scale = entrando
      ? interpolate(presentationProgress, [0, 1], [1.04, 1], fijar)
      : interpolate(presentationProgress, [0, 1], [1, 0.94], fijar);
    const opacity = entrando
      ? interpolate(presentationProgress, [0, 0.25], [0.25, 1], fijar)
      : interpolate(presentationProgress, [0.15, 1], [1, 0], fijar);
    return (
      <AbsoluteFill
        style={{
          opacity,
          transform: `translateX(${tx.toFixed(2)}%) scale(${scale.toFixed(4)})`,
          filter: blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : undefined,
        }}
      >
        {children}
      </AbsoluteFill>
    );
  }

  const ty = entrando
    ? interpolate(presentationProgress, [0, 1], [100, 0], fijar)
    : interpolate(presentationProgress, [0, 1], [0, -24], fijar);
  const scale = entrando
    ? interpolate(presentationProgress, [0, 1], [1.03, 1], fijar)
    : interpolate(presentationProgress, [0, 1], [1, 0.95], fijar);
  const opacity = entrando
    ? interpolate(presentationProgress, [0, 0.28], [0.25, 1], fijar)
    : interpolate(presentationProgress, [0.18, 1], [1, 0], fijar);
  return (
    <AbsoluteFill
      style={{
        opacity,
        transform: `translateY(${ty.toFixed(2)}%) scale(${scale.toFixed(4)})`,
        filter: blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : undefined,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

/**
 * Corte diagonal geométrico (clip-path) estilo editorial: la nueva escena barre en diagonal
 * desde abajo-izquierda mientras la anterior se retrae suavemente con desenfoque sutil.
 */
const DiagonalRevealComponent: React.FC<TransitionPresentationComponentProps<Record<string, never>>> = ({
  children,
  presentationDirection,
  presentationProgress,
}) => {
  const entrando = presentationDirection === 'entering';
  if (!entrando) {
    const scale = interpolate(presentationProgress, [0, 1], [1, 0.95], fijar);
    const opacity = interpolate(presentationProgress, [0.35, 1], [1, 0], fijar);
    const blur = interpolate(presentationProgress, [0, 1], [0, 4], fijar);
    return (
      <AbsoluteFill
        style={{
          opacity,
          transform: `scale(${scale.toFixed(4)})`,
          filter: blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : undefined,
        }}
      >
        {children}
      </AbsoluteFill>
    );
  }

  // Avance diagonal de esquina inferior-izquierda a superior-derecha (0..220%)
  const d = interpolate(presentationProgress, [0, 1], [-12, 132], fijar);
  const p1 = `${Math.min(100, Math.max(0, d)).toFixed(1)}% 0%`;
  const p2 = `${Math.min(100, Math.max(0, d + 28)).toFixed(1)}% 100%`;
  const scale = interpolate(presentationProgress, [0, 1], [1.03, 1], fijar);
  return (
    <AbsoluteFill
      style={{
        clipPath: presentationProgress >= 0.99 ? undefined : `polygon(0% 0%, ${p1}, ${p2}, 0% 100%)`,
        transform: `scale(${scale.toFixed(4)})`,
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

export const whipSlide = (eje: 'x' | 'y'): TransitionPresentation<{ eje: 'x' | 'y' }> => ({
  component: WhipSlideComponent,
  props: { eje },
});

export const diagonalReveal = (): TransitionPresentation<Record<string, never>> => ({
  component: DiagonalRevealComponent,
  props: {},
});

/** Devuelve la presentación de `@remotion/transitions` correspondiente al corte indicado. */
export const presentacionCorte = (indiceCorte: number, totalCortes: number): TransitionPresentation<any> => {
  const tipo: TipoCorteCine = tipoCorteCine(indiceCorte, totalCortes);
  if (tipo === 'slide-right') return whipSlide('x');
  if (tipo === 'wipe-diag') return diagonalReveal();
  if (tipo === 'slide-up') return whipSlide('y');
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

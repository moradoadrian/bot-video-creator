import { Lottie, type LottieAnimationData } from '@remotion/lottie';
import React from 'react';
import checkMorph from '../lottie/check-morph.json';
import pulseLive from '../lottie/pulse-live.json';
import sparkBurst from '../lottie/spark-burst.json';

export type PresetLottie = 'spark' | 'pulse' | 'check';

const DATOS_LOTTIE: Record<PresetLottie, LottieAnimationData> = {
  spark: sparkBurst as unknown as LottieAnimationData,
  pulse: pulseLive as unknown as LottieAnimationData,
  check: checkMorph as unknown as LottieAnimationData,
};

/**
 * Micro-animación vectorial determinista sobre `@remotion/lottie`.
 * Usa JSON empaquetado localmente (cero peticiones de red, sincronización frame-exacta).
 */
export const MicroLottie: React.FC<{
  tipo: PresetLottie;
  size: number;
  loop?: boolean;
  playbackRate?: number;
  style?: React.CSSProperties;
}> = ({ tipo, size, loop = false, playbackRate = 1, style }) => (
  <Lottie
    animationData={DATOS_LOTTIE[tipo]}
    loop={loop}
    playbackRate={playbackRate}
    style={{ width: size, height: size, pointerEvents: 'none', ...style }}
  />
);

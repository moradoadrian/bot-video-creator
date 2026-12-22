/**
 * Capas de acabado para los videos de noticias: lo que hace que se sienta "producido"
 * sin cambiar los colores de la marca. Viñeta, grano de película, polvo de luz con profundidad,
 * barridos de luz en cada cambio de toma y un destello de color en cada corte.
 * Todo sale del frame actual y de random() con semilla.
 */
import React from 'react';
import { AbsoluteFill, interpolate, random, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { CON_VAIVEN } from '../curvas';

const fijar = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** Bordes oscurecidos: llevan la mirada al centro y cohesionan todas las capas del cuadro. */
const Vineta: React.FC = () => (
  <AbsoluteFill
    style={{
      pointerEvents: 'none',
      background: 'radial-gradient(ellipse 78% 66% at 50% 45%, transparent 56%, rgba(6,4,16,0.28) 82%, rgba(6,4,16,0.54) 100%)',
    }}
  />
);

/**
 * Grano de película real a 1:1 con 4 texturas PNG pre-generadas (public/grain/).
 * Mucho más rápido que recalcular SVG feTurbulence y con textura más fina y orgánica.
 */
const Grano: React.FC = () => {
  const frame = useCurrentFrame();
  const paso = Math.floor(frame / 2);
  const idx = paso % 4;
  const ox = (paso * 53) % 256;
  const oy = (paso * 97) % 256;
  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        opacity: 0.055,
        mixBlendMode: 'overlay',
        backgroundImage: `url(${staticFile(`grain/grain-${idx}.png`)})`,
        backgroundRepeat: 'repeat',
        backgroundSize: '256px 256px',
        backgroundPosition: `${ox}px ${oy}px`,
      }}
    />
  );
};

/**
 * Polvo de luz de precisión: micro-destellos nítidos en plano lejano/medio y orbes bokeh muy
 * suaves al frente, armonizados con la geometría arquitectónica del fondo.
 */
export const Polvo: React.FC<{ colores: string[] }> = ({ colores }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {Array.from({ length: 14 }, (_, i) => {
        const r = (k: string) => random(`polvo-${i}-${k}`);
        const capa = i % 3; // 0 micro-estrella lejana, 1 mota media, 2 bokeh suave cercano
        const tam = [4.5, 11, 46][capa] * (0.7 + r('t') * 0.6);
        const vel = [8, 16, 34][capa] * (0.6 + r('v') * 0.8);
        const x = r('x') * width + Math.sin(t * 0.28 + i) * 34;
        const y = height + 100 - ((r('y') * (height + 200) + t * vel) % (height + 200));
        const parpadeo = 0.55 + 0.45 * Math.sin(t * (1.1 + r('p') * 1.8) + i);
        const color = colores[i % colores.length];
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x - tam,
              top: y - tam,
              width: tam * 2,
              height: tam * 2,
              borderRadius: '50%',
              background: `radial-gradient(circle, ${color} 0%, ${color}44 35%, transparent 72%)`,
              opacity: [0.42, 0.22, 0.085][capa] * parpadeo,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/** Capas de posproceso sobre todo el contenido: viñeta y grano unifican escenas, tarjetas y texto. */
export const PostProceso: React.FC = () => (
  <>
    <Vineta />
    <Grano />
  </>
);

/** Capas fijas sobre todo el video. */
export const Acabado: React.FC<{ colores: string[] }> = ({ colores }) => (
  <>
    <Polvo colores={colores} />
    <PostProceso />
  </>
);

const DUR_BARRIDO = 0.55;

/** Una franja de luz cruza el contenido en diagonal en cada cambio de toma (segundos del bloque). */
export const BarridoLuz: React.FC<{ en: number[] }> = ({ en }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const activo = en.find((t0) => t >= t0 && t < t0 + DUR_BARRIDO);
  if (activo === undefined) return null;
  const p = (t - activo) / DUR_BARRIDO;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden', mixBlendMode: 'screen' }}>
      <div
        style={{
          position: 'absolute',
          top: -400,
          left: interpolate(p, [0, 1], [-700, 1500], CON_VAIVEN),
          width: 420,
          height: 2800,
          background: 'linear-gradient(90deg, transparent, rgba(244,241,255,0.10) 40%, rgba(244,241,255,0.16) 50%, rgba(244,241,255,0.10) 60%, transparent)',
          transform: 'rotate(18deg)',
          opacity: Math.sin(Math.PI * p),
        }}
      />
    </AbsoluteFill>
  );
};

/**
 * Destello en un corte entre escenas: un fogonazo del color que entra, más intenso al centro,
 * y una fuga de luz que cruza en diagonal. `antes` = cuadros desde el inicio de la secuencia hasta el corte.
 */
export const DestelloCorte: React.FC<{ color: string; antes: number }> = ({ color, antes }) => {
  const frame = useCurrentFrame();
  const d = frame - antes;
  const flash = interpolate(d, [-3, 0, 6], [0, 0.55, 0], fijar);
  const fuga = interpolate(d, [-8, 14], [0, 1], CON_VAIVEN);
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: 'screen' }}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 42%, ${color} 0%, ${color}88 25%, transparent 70%)`, opacity: flash }} />
      <div
        style={{
          position: 'absolute',
          top: -300,
          left: interpolate(fuga, [0, 1], [-900, 1300]),
          width: 900,
          height: 2600,
          background: `radial-gradient(ellipse at center, ${color}66 0%, ${color}22 40%, transparent 70%)`,
          transform: 'rotate(-24deg)',
          opacity: Math.sin(Math.PI * fuga) * 0.9,
        }}
      />
    </AbsoluteFill>
  );
};

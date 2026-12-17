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

/**
 * Fundido con desenfoque: la escena que sale se desenfoca y se acerca apenas; la que entra
 * llega desde el desenfoque y se asienta. Para pasar a un dato o a una idea nueva sin brusquedad.
 */
const DesenfoqueComponent: React.FC<TransitionPresentationComponentProps<Record<string, never>>> = ({
  children,
  presentationDirection,
  presentationProgress: p,
}) => {
  const entrando = presentationDirection === 'entering';
  const opacity = entrando ? interpolate(p, [0.15, 0.85], [0, 1], fijar) : interpolate(p, [0.15, 0.85], [1, 0], fijar);
  const blur = entrando ? interpolate(p, [0, 1], [18, 0], fijar) : interpolate(p, [0, 1], [0, 18], fijar);
  const scale = entrando ? interpolate(p, [0, 1], [0.97, 1], fijar) : interpolate(p, [0, 1], [1, 1.04], fijar);
  return (
    <AbsoluteFill
      style={{
        opacity,
        transform: `scale(${scale.toFixed(4)})`,
        filter: blur > 0.2 ? `blur(${blur.toFixed(2)}px)` : undefined,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

/**
 * Transición de tarjetas: la escena que sale se encoge como una tarjeta que se aparta hacia atrás
 * y la nueva sube desde abajo con esquinas redondeadas, que se aplanan al ocupar la pantalla.
 */
const TarjetaComponent: React.FC<TransitionPresentationComponentProps<Record<string, never>>> = ({
  children,
  presentationDirection,
  presentationProgress: p,
}) => {
  const entrando = presentationDirection === 'entering';
  if (!entrando) {
    const scale = interpolate(p, [0, 1], [1, 0.86], fijar);
    return (
      <AbsoluteFill
        style={{
          transform: `translateY(${interpolate(p, [0, 1], [0, -5], fijar).toFixed(2)}%) scale(${scale.toFixed(4)})`,
          borderRadius: interpolate(p, [0, 0.4], [0, 56], fijar),
          overflow: 'hidden',
          filter: `brightness(${interpolate(p, [0, 1], [1, 0.45], fijar).toFixed(3)})`,
        }}
      >
        {children}
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill
      style={{
        transform: `translateY(${interpolate(p, [0, 1], [100, 0], fijar).toFixed(2)}%)`,
        borderRadius: interpolate(p, [0.6, 1], [56, 0], fijar),
        overflow: 'hidden',
        boxShadow: '0 -30px 80px rgba(0,0,0,0.55)',
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

/**
 * Glitch de señal para noticias de ciberseguridad: dos o tres saltos horizontales secos,
 * un parpadeo de contraste y franjas de color en el corte. Determinista (`random` con semilla por paso).
 */
const GlitchComponent: React.FC<TransitionPresentationComponentProps<{ color: string }>> = ({
  children,
  presentationDirection,
  presentationProgress: p,
  passedProps,
}) => {
  const entrando = presentationDirection === 'entering';
  const paso = Math.floor(p * 6);
  const pico = Math.sin(Math.PI * p);
  const salto = (random(`glitch-${entrando ? 'e' : 's'}-${paso}`) - 0.5) * 70 * pico;
  // Corte seco en la mitad: antes se ve la que sale, después la que entra
  const visible = entrando ? p >= 0.5 : p < 0.5;
  return (
    <AbsoluteFill
      style={{
        opacity: visible ? 1 : 0,
        transform: `translateX(${salto.toFixed(1)}px)`,
        filter: pico > 0.15 ? `contrast(${(1 + pico * 0.5).toFixed(2)}) saturate(${(1 + pico * 0.8).toFixed(2)})` : undefined,
      }}
    >
      {children}
      {entrando && pico > 0.05 && (
        <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: 'screen' }}>
          {[0, 1, 2, 3].map((i) => {
            const y = random(`glitch-y-${paso}-${i}`) * 1920;
            const h = 8 + random(`glitch-h-${paso}-${i}`) * 46;
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: y,
                  height: h,
                  background: i % 2 ? passedProps.color : '#6CC4FF',
                  opacity: 0.32 * pico,
                  transform: `translateX(${((random(`glitch-x-${paso}-${i}`) - 0.5) * 180).toFixed(0)}px)`,
                }}
              />
            );
          })}
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

/** La escena que sale retrocede y se oscurece un poco mientras la nueva la cubre (base de los cortes que revelan). */
const salidaAtras = (p: number): React.CSSProperties => ({
  transform: `scale(${interpolate(p, [0, 1], [1, 0.94], fijar).toFixed(4)})`,
  filter: `brightness(${interpolate(p, [0, 1], [1, 0.55], fijar).toFixed(3)})`,
});

/**
 * Iris: la escena nueva se abre en un círculo desde el centro de la pantalla, con un aro del color
 * de la escena que marca el borde mientras crece.
 */
const IrisComponent: React.FC<TransitionPresentationComponentProps<{ color: string }>> = ({
  children,
  presentationDirection,
  presentationProgress: p,
  passedProps,
}) => {
  if (presentationDirection !== 'entering') return <AbsoluteFill style={salidaAtras(p)}>{children}</AbsoluteFill>;
  // Radio en px: de 0 a la diagonal de medio cuadro (cubre las esquinas)
  const r = interpolate(p, [0, 1], [0, 1110], fijar);
  const cx = 540;
  const cy = 860;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ clipPath: `circle(${r.toFixed(1)}px at ${cx}px ${cy}px)` }}>{children}</AbsoluteFill>
      {p > 0.02 && p < 0.98 && (
        <div
          style={{
            position: 'absolute',
            left: cx - r,
            top: cy - r,
            width: r * 2,
            height: r * 2,
            borderRadius: '50%',
            border: `${(10 * (1 - p) + 3).toFixed(1)}px solid ${passedProps.color}`,
            boxShadow: `0 0 40px ${passedProps.color}88`,
            opacity: interpolate(p, [0.7, 0.98], [1, 0], fijar),
          }}
        />
      )}
    </AbsoluteFill>
  );
};

/** Persianas: la escena nueva aparece en franjas horizontales que se abren de arriba abajo, una tras otra. */
const PersianaComponent: React.FC<TransitionPresentationComponentProps<Record<string, never>>> = ({
  children,
  presentationDirection,
  presentationProgress: p,
}) => {
  if (presentationDirection !== 'entering') return <AbsoluteFill style={salidaAtras(p)}>{children}</AbsoluteFill>;
  const N = 8;
  const alto = 1920 / N;
  // Cada franja empieza un poco después de la anterior; se arma como un solo polígono de rectángulos
  const puntos: string[] = [];
  for (let i = 0; i < N; i++) {
    const abre = interpolate(p, [i * 0.06, i * 0.06 + 0.55], [0, 1], fijar);
    const y0 = i * alto;
    const y1 = y0 + alto * abre;
    if (abre <= 0) continue;
    puntos.push(`0px ${y0}px`, `1080px ${y0}px`, `1080px ${y1.toFixed(1)}px`, `0px ${y1.toFixed(1)}px`, `0px ${y0}px`);
  }
  if (!puntos.length) return null;
  return <AbsoluteFill style={{ clipPath: `polygon(evenodd, ${puntos.join(', ')})` }}>{children}</AbsoluteFill>;
};

/** Cubo: las dos escenas son caras de un cubo que gira hacia la izquierda. */
const CuboComponent: React.FC<TransitionPresentationComponentProps<Record<string, never>>> = ({
  children,
  presentationDirection,
  presentationProgress: p,
}) => {
  const entrando = presentationDirection === 'entering';
  const giro = entrando ? (1 - p) * 70 : -p * 70;
  const dx = entrando ? (1 - p) * 100 : -p * 100;
  const sombra = entrando ? interpolate(p, [0, 1], [0.4, 1], fijar) : interpolate(p, [0, 1], [1, 0.4], fijar);
  return (
    <AbsoluteFill
      style={{
        transformOrigin: entrando ? '0% 50%' : '100% 50%',
        transform: `perspective(2200px) translateX(${dx.toFixed(2)}%) rotateY(${giro.toFixed(2)}deg)`,
        filter: `brightness(${sombra.toFixed(3)})`,
        backfaceVisibility: 'hidden',
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

/** Barrido de luz: una franja brillante cruza la pantalla y deja la escena nueva detrás de ella. */
const BarridoLuzComponent: React.FC<TransitionPresentationComponentProps<{ color: string }>> = ({
  children,
  presentationDirection,
  presentationProgress: p,
  passedProps,
}) => {
  if (presentationDirection !== 'entering') return <AbsoluteFill style={salidaAtras(p)}>{children}</AbsoluteFill>;
  // La franja va inclinada: el corte es un polígono que sigue su borde
  const x = interpolate(p, [0, 1], [-260, 1340], fijar);
  const inc = 240;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ clipPath: `polygon(0px 0px, ${(x + inc).toFixed(1)}px 0px, ${x.toFixed(1)}px 1920px, 0px 1920px)` }}>{children}</AbsoluteFill>
      <div
        style={{
          position: 'absolute',
          top: -100,
          bottom: -100,
          left: x - 70 + inc / 2,
          width: 140,
          transform: `skewX(${(-Math.atan(inc / 1920) * 180) / Math.PI}deg)`,
          background: `linear-gradient(90deg, transparent 0%, ${passedProps.color}66 35%, #ffffffcc 50%, ${passedProps.color}66 65%, transparent 100%)`,
          filter: 'blur(6px)',
          opacity: interpolate(p, [0, 0.08, 0.9, 1], [0, 1, 1, 0], fijar),
        }}
      />
    </AbsoluteFill>
  );
};

export const iris = (color: string): TransitionPresentation<{ color: string }> => ({ component: IrisComponent, props: { color } });
export const persiana = (): TransitionPresentation<Record<string, never>> => ({ component: PersianaComponent, props: {} });
export const cubo = (): TransitionPresentation<Record<string, never>> => ({ component: CuboComponent, props: {} });
export const barridoLuz = (color: string): TransitionPresentation<{ color: string }> => ({ component: BarridoLuzComponent, props: { color } });

export const desenfoque = (): TransitionPresentation<Record<string, never>> => ({ component: DesenfoqueComponent, props: {} });
export const tarjetaPush = (): TransitionPresentation<Record<string, never>> => ({ component: TarjetaComponent, props: {} });
export const glitch = (color: string): TransitionPresentation<{ color: string }> => ({ component: GlitchComponent, props: { color } });

/** Presentación de `@remotion/transitions` para un tipo de corte. */
export const presentacionDeTipo = (tipo: TipoCorteCine, color = '#FF7A8A'): TransitionPresentation<any> => {
  if (tipo === 'slide-right') return whipSlide('x');
  if (tipo === 'slide-up') return whipSlide('y');
  if (tipo === 'wipe-diag') return diagonalReveal();
  if (tipo === 'desenfoque') return desenfoque();
  if (tipo === 'tarjeta') return tarjetaPush();
  if (tipo === 'glitch') return glitch(color);
  if (tipo === 'iris') return iris(color);
  if (tipo === 'persiana') return persiana();
  if (tipo === 'cubo') return cubo();
  if (tipo === 'luz') return barridoLuz(color);
  return zoomCrossfade();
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

import { useAudioData, visualizeAudio } from '@remotion/media-utils';
import React from 'react';
import { Img, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { ConfigPersonaje } from '../types';

type Comunes = { config: ConfigPersonaje; tam: number; acento: string };

const BARRAS_EQ = 28;

type Opciones = {
  quieto?: boolean;
  /** Ya estaba en pantalla en el bloque anterior (presentador continuo de noticias): no repite la entrada. */
  sinEntrada?: boolean;
};

const Avatar: React.FC<Comunes & Opciones & { volumen: number; bandas?: number[] }> = ({
  config,
  tam,
  acento,
  volumen,
  bandas,
  quieto,
  sinEntrada,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  // Entrada firme sin rebote exagerado; adelantado para que ya se vea en el primer cuadro
  const entra = quieto || sinEntrada ? 1 : spring({ frame: frame + 6, fps, config: { damping: 16, stiffness: 190 } });
  const { cara } = config;
  const esc = tam / (cara.radio * 2);
  const respira = quieto ? 0 : Math.sin(frame / 22) * 0.006;
  const inclina = quieto ? 0 : Math.sin(frame / 28) * 1.1;
  const subeVoz = quieto ? 0 : -volumen * 3;

  // Anillo ecualizador alrededor del retrato (sustituye el óvalo de boca por un espectro limpio)
  const pad = 26;
  const svgTam = tam + pad * 2;
  const centro = svgTam / 2;
  const radioAnillo = tam / 2 + 7;

  return (
    <div
      style={{
        width: tam,
        height: tam,
        position: 'relative',
        flex: '0 0 auto',
        transform: `translateY(${(1 - entra) * 24 + subeVoz}px) rotate(${inclina}deg) scale(${0.92 + 0.08 * entra + respira + volumen * 0.022})`,
      }}
    >
      {/* Halo suave reactivo a la voz */}
      <div
        style={{
          position: 'absolute',
          inset: -14,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${acento}44 0%, ${acento}16 52%, transparent 72%)`,
          opacity: quieto ? 0.45 : 0.45 + volumen * 0.55,
          transform: `scale(${1 + volumen * 0.1})`,
          pointerEvents: 'none',
        }}
      />

      {/* Anillo de audio reactivo */}
      <svg
        width={svgTam}
        height={svgTam}
        viewBox={`0 0 ${svgTam} ${svgTam}`}
        style={{ position: 'absolute', left: -pad, top: -pad, overflow: 'visible', pointerEvents: 'none' }}
      >
        <circle cx={centro} cy={centro} r={radioAnillo} fill="none" stroke="rgba(244,241,255,0.14)" strokeWidth={2} />
        <circle
          cx={centro}
          cy={centro}
          r={tam / 2 + 2}
          fill="none"
          stroke={acento}
          strokeWidth={4}
          opacity={0.9}
        />
        {!quieto &&
          Array.from({ length: BARRAS_EQ }, (_, i) => {
            const ang = (i / BARRAS_EQ) * Math.PI * 2 - Math.PI / 2;
            // Espejea el espectro para que el movimiento sea simétrico y orgánico
            const idx = i < BARRAS_EQ / 2 ? i : BARRAS_EQ - 1 - i;
            const muestra = bandas?.length ? bandas[idx % bandas.length] : 0;
            const energia = bandas?.length
              ? Math.min(1, muestra * 4.2)
              : 0.12 + 0.1 * Math.sin(frame * 0.14 + i * 0.7);
            const largo = 3 + energia * 15;
            const r1 = radioAnillo + 2;
            const r2 = r1 + largo;
            return (
              <line
                key={i}
                x1={centro + Math.cos(ang) * r1}
                y1={centro + Math.sin(ang) * r1}
                x2={centro + Math.cos(ang) * r2}
                y2={centro + Math.sin(ang) * r2}
                stroke={acento}
                strokeWidth={3.2}
                strokeLinecap="round"
                opacity={0.32 + energia * 0.68}
              />
            );
          })}
      </svg>

      {/* Retrato del personaje sin alterar su arte */}
      <div
        style={{
          width: tam,
          height: tam,
          borderRadius: '50%',
          overflow: 'hidden',
          position: 'relative',
          boxShadow: `0 12px 32px rgba(0,0,0,0.55)`,
        }}
      >
        <Img
          src={staticFile(config.imagen)}
          style={{
            position: 'absolute',
            width: config.ancho * esc,
            height: config.alto * esc,
            maxWidth: 'none',
            left: -(cara.x - cara.radio) * esc,
            top: -(cara.y - cara.radio) * esc,
          }}
        />
        {/* Luz de borde interior + sombreado sutil inferior para integrarlo al tema oscuro */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            boxShadow: `inset 0 1px 0 rgba(244,241,255,0.28), inset 0 -18px 26px rgba(14,12,30,0.42)`,
            pointerEvents: 'none',
          }}
        />
      </div>
    </div>
  );
};

/** El anillo ecualizador y el halo siguen el espectro real de la voz del bloque actual. */
const ConVoz: React.FC<Comunes & Opciones & { audio: string }> = ({ audio, ...comunes }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const datos = useAudioData(audio);
  let volumen = 0;
  let bandas: number[] | undefined;
  if (datos) {
    bandas = visualizeAudio({ fps, frame, audioData: datos, numberOfSamples: 16 });
    const graves = bandas.slice(0, 6).reduce((a, b) => a + b, 0) / 6;
    volumen = Math.min(1, graves * 3);
  }
  return <Avatar {...comunes} volumen={volumen} bandas={bandas} />;
};

export const Personaje: React.FC<Omit<Comunes, 'config'> & Opciones & { config?: ConfigPersonaje; audio?: string }> = ({
  config,
  audio,
  quieto,
  ...resto
}) => {
  if (!config) return null;
  return audio ? <ConVoz config={config} audio={audio} {...resto} /> : <Avatar config={config} volumen={0} quieto={quieto} {...resto} />;
};

/**
 * Tarjeta editorial de busto completo para el cierre: aprovecha toda la ilustración del personaje
 * (audífonos morados, sudadera </> y pulgar arriba) dentro de un marco Dark Glass con brillo sutil.
 */
export const RetratoHero: React.FC<{
  config?: ConfigPersonaje;
  acento: string;
  ancho: number;
  alto: number;
}> = ({ config, acento, ancho, alto }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (!config) return null;

  const entra = spring({ frame: frame + 4, fps, config: { damping: 16, stiffness: 170 } });
  const flota = Math.sin((frame / fps) * 1.4) * 6;
  const esc = Math.max(ancho / config.ancho, alto / config.alto) * 1.02;
  const imgW = config.ancho * esc;
  const imgH = config.alto * esc;
  const left = Math.max(ancho - imgW, Math.min(0, ancho * 0.62 - config.cara.x * esc));
  const top = Math.max(alto - imgH, Math.min(0, alto * 0.24 - config.cara.y * esc));

  return (
    <div
      style={{
        position: 'relative',
        width: ancho,
        height: alto,
        borderRadius: 32,
        overflow: 'hidden',
        border: `1.5px solid ${acento}88`,
        background: 'rgba(14, 12, 30, 0.9)',
        boxShadow: `inset 0 1px 0 rgba(244,241,255,0.28), 0 28px 60px rgba(0,0,0,0.58), 0 0 44px ${acento}33`,
        opacity: Math.min(1, entra * 1.6),
        transform: `translateY(${(1 - entra) * 34 + flota}px) scale(${0.92 + 0.08 * entra}) rotate(1.5deg)`,
      }}
    >
      <Img
        src={staticFile(config.imagen)}
        style={{
          position: 'absolute',
          width: imgW,
          height: imgH,
          maxWidth: 'none',
          left,
          top,
        }}
      />
      {/* Degradado sutil inferior + luz de borde para integrar el arte con la UI del cierre */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `linear-gradient(180deg, rgba(21,18,42,0.04) 0%, transparent 62%, rgba(14,12,30,0.68) 100%)`,
          boxShadow: `inset 0 1px 0 rgba(244,241,255,0.28), inset 0 0 28px ${acento}22`,
          pointerEvents: 'none',
        }}
      />
    </div>
  );
};

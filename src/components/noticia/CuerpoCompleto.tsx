import React from 'react';
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { ConfigPersonaje } from '../../types';
import { CON_FRENO } from '../../curvas';

const fijar = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** Dónde se para DevMorado en el cierre: los pies sobre el borde inferior de la zona segura. */
export const LUGAR_CUERPO = { derecha: 70, pies: 1560, alto: 860 } as const;

/**
 * DevMorado de cuerpo completo para el cierre. La ilustración nunca se deforma: solo se mueve, gira
 * y escala de forma uniforme. Entra caminando desde la derecha con un pequeño salto, se queda con un
 * vaivén leve (como respirando de pie) y celebra con un rebote cuando aparece el botón de seguir.
 */
export const CuerpoCompleto: React.FC<{
  cuerpo: NonNullable<ConfigPersonaje['cuerpo']>;
  acento: string;
  /** Segundo en que aparece el botón de seguir: ahí da un rebote. */
  enBoton: number;
  /** Opcional: algo que se lleva puesto, en coordenadas de la imagen original; se mueve junto con la figura. */
  accesorio?: React.ReactNode;
}> = ({ cuerpo, acento, enBoton, accesorio }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const alto = LUGAR_CUERPO.alto;
  const ancho = Math.round(alto * (cuerpo.ancho / cuerpo.alto));
  const left = 1080 - LUGAR_CUERPO.derecha - ancho;
  const top = LUGAR_CUERPO.pies - alto;

  // Entrada: desliza desde la derecha y aterriza con un salto corto
  const sEntra = spring({ frame: frame - 2, fps, config: { damping: 15, stiffness: 120, mass: 0.9 } });
  const dx = (1 - sEntra) * 520;
  const salto = -Math.sin(Math.min(1, sEntra) * Math.PI) * 46;
  const inclinaEntrada = (1 - sEntra) * -7;

  // De pie: vaivén suave desde los pies y una respiración que sube y baja el cuerpo entero
  const vaiven = Math.sin(t * 1.6) * 0.9;
  const respira = Math.sin(t * 2.4) * 4;

  // Rebote cuando aparece el botón (escala uniforme, sin estirar)
  const fB = frame - Math.round(enBoton * fps);
  const sB = fB < 0 ? 0 : spring({ frame: fB, fps, config: { damping: 9, stiffness: 220 } });
  const rebote = fB < 0 ? 1 : 1 + Math.sin(Math.min(1, sB) * Math.PI) * 0.035;
  const brinco = fB < 0 ? 0 : -Math.sin(Math.min(1, sB) * Math.PI) * 18;

  const aparece = interpolate(frame, [0, 6], [0, 1], CON_FRENO);
  const sombra = 1 - Math.min(1, Math.abs(salto + brinco) / 80) * 0.45;

  return (
    <div style={{ position: 'absolute', left, top, width: ancho, height: alto, opacity: aparece, transform: `translateX(${dx.toFixed(1)}px)` }}>
      {/* Luz de contorno detrás de la figura, del color del bloque */}
      <div
        style={{
          position: 'absolute',
          left: -ancho * 0.35,
          right: -ancho * 0.35,
          top: alto * 0.04,
          bottom: alto * 0.12,
          borderRadius: '50%',
          background: `radial-gradient(ellipse at 50% 38%, ${acento}40 0%, ${acento}14 45%, transparent 72%)`,
          filter: 'blur(18px)',
        }}
      />
      {/* Sombra en el piso: se encoge cuando salta */}
      <div
        style={{
          position: 'absolute',
          left: ancho * 0.08,
          width: ancho * 0.84,
          bottom: -14,
          height: 30,
          borderRadius: '50%',
          background: 'radial-gradient(ellipse, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0) 70%)',
          transform: `scale(${sombra.toFixed(3)})`,
        }}
      />
      <Img
        src={staticFile(cuerpo.imagen)}
        style={{
          position: 'absolute',
          inset: 0,
          width: ancho,
          height: alto,
          transformOrigin: '50% 100%',
          transform: `translateY(${(salto + brinco + respira).toFixed(1)}px) rotate(${(vaiven + inclinaEntrada).toFixed(2)}deg) scale(${rebote.toFixed(4)})`,
          filter: `drop-shadow(0 0 2px ${acento}88) drop-shadow(0 18px 26px rgba(0,0,0,0.45))`,
        }}
      />
      {accesorio && (
        <svg
          viewBox={`0 0 ${cuerpo.ancho} ${cuerpo.alto}`}
          style={{
            position: 'absolute',
            inset: 0,
            width: ancho,
            height: alto,
            overflow: 'visible',
            transformOrigin: '50% 100%',
            transform: `translateY(${(salto + brinco + respira).toFixed(1)}px) rotate(${(vaiven + inclinaEntrada).toFixed(2)}deg) scale(${rebote.toFixed(4)})`,
          }}
        >
          {accesorio}
        </svg>
      )}
    </div>
  );
};

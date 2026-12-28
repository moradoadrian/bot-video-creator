import '@fontsource/courier-prime/400.css';
import '@fontsource/courier-prime/700.css';
import React from 'react';
import { AbsoluteFill, OffthreadVideo, staticFile } from 'remotion';
import { diaDelAnio, partesFecha } from './OracionVideo';
import { GuionOracion, Marca } from './types';

const FUENTE = '"Courier Prime", "Courier New", monospace';
const AMARILLO = '#F4D35E';
const BLANCO = '#F3F1EA';
const SOMBRA = '0 2px 14px rgba(0,0,0,0.9)';

/** Portada de la oración: el primer paisaje, la fecha y el contador de días, como el inicio del video. */
export const PortadaOracion: React.FC<{ guion: GuionOracion; marca: Marca }> = ({ guion, marca }) => {
  const fondo = guion.escenas.flatMap((e) => e.fondos).find((f) => f.video)?.video;
  const { dia, fecha } = partesFecha(guion.fecha);
  const { n, total } = diaDelAnio(guion.fecha);
  const titulo = guion.portada?.titulo ?? 'Oración de hoy';
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(180deg, #10161c, #0b0f12)' }}>
      {fondo && (
        <AbsoluteFill style={{ filter: 'grayscale(0.5) saturate(0.75) brightness(0.5) contrast(1.08)', transform: 'scale(1.06)' }}>
          {/* Un poco adelante del inicio, donde el clip ya tiene movimiento */}
          <OffthreadVideo src={staticFile(fondo)} muted startFrom={45} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </AbsoluteFill>
      )}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 85% 70% at 50% 46%, rgba(0,0,0,0.15) 30%, rgba(0,0,0,0.7) 100%)' }} />
      {/* El texto queda dentro del recorte 3:4 del perfil de TikTok (y 240–1680) */}
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', padding: '0 90px', fontFamily: FUENTE, color: BLANCO, textAlign: 'center', textShadow: SOMBRA }}>
        <div style={{ fontSize: 46, fontWeight: 400, letterSpacing: 2, opacity: 0.9 }}>
          Hoy es <span style={{ color: AMARILLO, fontWeight: 700 }}>{dia}</span>
          <br />
          <span style={{ color: AMARILLO, fontWeight: 700 }}>{fecha}</span>
        </div>
        <div style={{ fontSize: 96, fontWeight: 700, lineHeight: 1.1, marginTop: 56 }}>{titulo}</div>
        {guion.portada?.frase && <div style={{ fontSize: 44, fontWeight: 700, lineHeight: 1.3, marginTop: 36, color: AMARILLO }}>{guion.portada.frase}</div>}
        <div style={{ fontSize: 40, marginTop: 90, lineHeight: 1.3 }}>
          Día
          <br />[{n}/{total}]
        </div>
        {/* Mientras el handle siga siendo el de ejemplo, no sale en la portada */}
        {!marca.handle.startsWith('@tu-cuenta') && <div style={{ fontSize: 32, marginTop: 70, opacity: 0.75 }}>{marca.handle}</div>}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

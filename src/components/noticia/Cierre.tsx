import React from 'react';
import { Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { opcionesEncuesta } from '../../composicion';
import { FONDO, MONO, TENUE, TEXTO, TINTA, TITULO, segAFrames } from '../../temaCodigo';
import { ConfigPersonaje } from '../../types';
import { Logo3D } from '../Logo3D';
import { MicroLottie } from '../MicroLottie';
import { RetratoHero } from '../Personaje';
import { CuerpoCompleto } from './CuerpoCompleto';
import { panelGlass } from '../visualComun';

const fijar = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** Cuándo aparece el botón de seguir: la pieza de la transición aterriza justo ahí (ver DESPUES_CIERRE). */
export const T_BOTON_CIERRE = 0.5;

const Burbuja: React.FC<{ color: string; tam: number }> = ({ color, tam }) => (
  <svg width={tam} height={tam} viewBox="0 0 48 48">
    <path d="M8 10 h32 a5 5 0 0 1 5 5 v16 a5 5 0 0 1 -5 5 h-18 l-9 8 v-8 h-5 a5 5 0 0 1 -5 -5 v-16 a5 5 0 0 1 5 -5z" fill={color} />
    <circle cx={16} cy={23} r={2.8} fill={FONDO} />
    <circle cx={24} cy={23} r={2.8} fill={FONDO} />
    <circle cx={32} cy={23} r={2.8} fill={FONDO} />
  </svg>
);

/**
 * Cierre de marca de las noticias: el logo en 3D, la pregunta del video como un comentario que invita
 * a responder (o como encuesta si es de dos opciones), DevMorado de cuerpo completo (o su retrato),
 * el botón de seguir con su usuario y la frase del canal. Breve: todo entra en el primer segundo.
 */
export const CierreNoticia: React.FC<{
  pregunta: string;
  acento: string;
  paleta: string[];
  handle: string;
  frase: string;
  personaje?: ConfigPersonaje;
  sonidos?: boolean;
}> = ({ pregunta, acento, paleta, handle, frase, personaje }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const opciones = opcionesEncuesta(pregunta);
  const sChip = spring({ frame: frame + 6, fps, config: { damping: 16, stiffness: 180 } });
  const sCarta = spring({ frame: frame - 3, fps, config: { damping: 15, stiffness: 150 } });
  const fBoton = frame - segAFrames(T_BOTON_CIERRE, fps);
  const sBoton = fBoton < 0 ? 0 : spring({ frame: fBoton, fps, config: { damping: 14, stiffness: 200 } });
  const latido = fBoton < 0 ? 0 : Math.max(0, Math.sin((fBoton / fps) * Math.PI * 2 * 0.85)) ** 6 * 0.055;
  const vaiven = Math.sin(frame / 6) * 10;
  const parpadeo = Math.floor(frame / 15) % 2 === 0;
  const colorB = paleta[0] ?? acento;
  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: 440,
          top: 760,
          width: 620,
          height: 620,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${acento}2B 0%, ${colorB}12 45%, transparent 72%)`,
          filter: 'blur(32px)',
        }}
      />
      <div style={{ position: 'absolute', left: 560, top: 140, width: 360, height: 270 }}>
        <Logo3D ancho={360} alto={270} colores={[acento, ...paleta]} tinta={TINTA} desde={0.05} orbita tamano={0.74} />
      </div>
      {/* Firma: nombre de la marca y llamada a seguir */}
      <div
        style={{
          position: 'absolute',
          top: 230,
          left: 70,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          opacity: Math.min(1, sChip * 1.5),
          transform: `translateY(${((1 - sChip) * 20).toFixed(1)}px)`,
        }}
      >
        <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 64, letterSpacing: '-0.035em', color: TINTA, lineHeight: 1 }}>
          Dev<span style={{ color: acento }}>Morado</span>
        </div>
        <div
          style={{
            alignSelf: 'flex-start',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            padding: '8px 20px',
            borderRadius: 999,
            background: 'rgba(14, 12, 30, 0.72)',
            border: `1px solid ${acento}55`,
            fontFamily: MONO,
            fontWeight: 700,
            fontSize: 30,
            color: acento,
          }}
        >
          <span>// sígueme</span>
          <span style={{ display: 'inline-block', width: 4, height: 30, borderRadius: 2, background: parpadeo ? acento : 'transparent' }} />
        </div>
      </div>
      {/* La pregunta del video, como comentario que invita a responder */}
      <div
        style={{
          position: 'absolute',
          top: 440,
          left: 70,
          width: 865,
          boxSizing: 'border-box',
          ...panelGlass(acento, true, 34),
          padding: '30px 38px 34px',
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
          opacity: Math.min(1, sCarta * 1.5),
          transform: `translateY(${((1 - sCarta) * 60).toFixed(1)}px) rotate(${(-1.2 - (1 - sCarta) * 2).toFixed(2)}deg) scale(${(0.94 + 0.06 * sCarta).toFixed(4)})`,
          transformOrigin: '20% 100%',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontFamily: MONO, fontWeight: 700, fontSize: 26, letterSpacing: '0.04em', color: acento }}>
          <Burbuja color={acento} tam={40} />
          Te leo en los comentarios
        </div>
        <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: opciones ? 74 : 84, lineHeight: 0.98, letterSpacing: '-0.035em', color: TINTA, textWrap: 'balance' }}>
          {pregunta}
        </div>
        {opciones && (
          <div style={{ display: 'flex', gap: 18, marginTop: 6 }}>
            {opciones.map((op, i) => {
              const s = spring({ frame: frame - 10 - i * 5, fps, config: { damping: 15, stiffness: 190 } });
              const color = i === 0 ? acento : colorB;
              return (
                <div
                  key={op}
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    padding: '14px 20px',
                    borderRadius: 20,
                    background: `${color}1A`,
                    border: `2px solid ${color}AA`,
                    opacity: Math.min(1, s * 1.5),
                    transform: `translateY(${((1 - s) * 24).toFixed(1)}px)`,
                  }}
                >
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 12,
                      background: color,
                      color: FONDO,
                      fontFamily: MONO,
                      fontWeight: 700,
                      fontSize: 26,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flex: '0 0 auto',
                    }}
                  >
                    {i === 0 ? 'A' : 'B'}
                  </div>
                  <div style={{ fontFamily: TEXTO, fontWeight: 800, fontSize: 36, color: TINTA, lineHeight: 1.05 }}>{op}</div>
                </div>
              );
            })}
          </div>
        )}
        {/* Cola de la burbuja de comentario */}
        <div
          style={{
            position: 'absolute',
            left: 60,
            bottom: -16,
            width: 32,
            height: 32,
            background: 'rgba(14, 12, 30, 0.94)',
            borderRight: `1px solid ${acento}55`,
            borderBottom: `1px solid ${acento}55`,
            transform: 'rotate(45deg)',
          }}
        />
      </div>
      {/* DevMorado: de cuerpo completo si la marca tiene esa ilustración; si no, el retrato con el pulgar arriba */}
      {personaje?.cuerpo ? (
        <CuerpoCompleto cuerpo={personaje.cuerpo} acento={acento} enBoton={T_BOTON_CIERRE} />
      ) : (
        personaje && (
          <div style={{ position: 'absolute', left: 555, top: 880, width: 355, height: 400 }}>
            <RetratoHero config={personaje} acento={acento} ancho={355} alto={400} />
          </div>
        )
      )}
      {/* Botón de seguir (donde aterriza la pieza de la transición), usuario y frase del canal */}
      <div style={{ position: 'absolute', top: 990, left: 70, width: personaje ? 460 : 790, display: 'flex', flexDirection: 'column', gap: 22 }}>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 18 }}>
          <Sequence from={Math.max(0, Math.round(T_BOTON_CIERRE * fps))} durationInFrames={32} layout="none">
            <MicroLottie tipo="spark" size={160} style={{ position: 'absolute', left: 95, top: -35 }} />
          </Sequence>
          <div
            style={{
              fontFamily: MONO,
              fontWeight: 700,
              fontSize: 44,
              color: '#0E0C1E',
              background: `linear-gradient(180deg, ${acento} 0%, ${acento}DD 100%)`,
              borderRadius: 999,
              padding: '18px 42px',
              boxShadow: `inset 0 1.5px 0 rgba(255,255,255,0.48), 0 18px 40px rgba(0,0,0,0.5), 0 0 38px ${acento}66`,
              opacity: Math.min(1, sBoton * 2),
              transform: `scale(${(sBoton * (1 + latido)).toFixed(4)})`,
              transformOrigin: 'left center',
              whiteSpace: 'nowrap',
            }}
          >
            + Seguir
          </div>
          <svg width={74} height={48} viewBox="0 0 110 60" style={{ opacity: sBoton * 0.85, transform: `translateX(${vaiven * 0.7}px)`, flex: '0 0 auto' }}>
            <path d="M104 30 H16 M38 8 L14 30 L38 52" fill="none" stroke={acento} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <div style={{ opacity: interpolate(t, [0.35, 0.7], [0, 1], fijar) }}>
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 38, color: TINTA }}>{handle}</div>
          {frase && <div style={{ fontFamily: TEXTO, fontWeight: 600, fontSize: 29, lineHeight: 1.28, marginTop: 8, color: TENUE }}>{frase}</div>}
        </div>
      </div>
    </>
  );
};

import '@fontsource/bricolage-grotesque/800.css';
import '@fontsource/jetbrains-mono/700.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { LogoSudadera } from './ComediaVideo';
import { GuionComedia, Marca } from './types';

export type PortadaComediaProps = { guion: GuionComedia; marca: Marca };

const FUENTE_TITULO = '"Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
const FUENTE_TAG = '"Plus Jakarta Sans", sans-serif';
const FUENTE_MONO = '"JetBrains Mono", monospace';

/**
 * Portada divertida estilo sitcom dev para TikTok/Shorts/Reels.
 * Todo lo importante vive dentro de la zona segura 3:4 del perfil (y = 220..1690).
 */
export const PortadaComedia: React.FC<PortadaComediaProps> = ({ guion, marca }) => {
  const titulo = guion.portada?.titulo ?? guion.gancho.titulo;
  const frase = guion.portada?.frase ?? guion.tema;
  const inserto = guion.escenas.find((e) => e.inserto)?.inserto ?? guion.gancho.inserto;
  const todos = [guion.gancho, ...guion.escenas];
  const conQa = todos.some((e) => e.hablante === 'qa') || guion.cierre.hablante === 'qa';
  const conCliente = todos.some((e) => e.hablante === 'cliente') || guion.cierre.hablante === 'cliente';
  const invitados = [
    ...(conQa ? [{ id: 'qa', img: 'comedia/qa-sofia.jpg', nombre: 'SOFÍA · QA', color: '#4CE0B3' }] : []),
    ...(conCliente ? [{ id: 'cliente', img: 'comedia/cliente-beto.jpg', nombre: 'DON BETO', color: '#FFB454' }] : []),
  ];

  const palabras = titulo.trim().split(/\s+/);
  const idxNum = palabras.findIndex((p) => /\d/.test(p));
  const esDestacada = (i: number) =>
    idxNum >= 0 ? i >= idxNum : palabras.length <= 2 ? i === palabras.length - 1 : i >= palabras.length - 2;

  const tamTitulo = titulo.length <= 16 ? 124 : titulo.length <= 24 ? 106 : 90;

  return (
    <AbsoluteFill style={{ background: '#141022', overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          transform: 'translateY(48px) scale(1.06)',
          transformOrigin: '50% 48%',
        }}
      >
        <Img src={staticFile('comedia/demo/base.jpg')} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
        <Img
          src={staticFile('comedia/demo/junior-habla.jpg')}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            clipPath: 'polygon(0% 0%, 67% 0%, 67% 53%, 59% 56%, 59% 100%, 0% 100%)',
          }}
        />
        <LogoSudadera />

        <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
          <g transform="translate(17.7, 45.8) scale(1.25)">
            <path
              d="M 0 -1.2 C 0.65 -0.1 0.95 0.55 0.85 1.15 C 0.75 1.75 0.4 2.0 0 2.0 C -0.4 2.0 -0.75 1.75 -0.85 1.15 C -0.95 0.55 -0.65 -0.1 0 -1.2 Z"
              fill="#8EE5FF"
              stroke="#181312"
              strokeWidth={0.22}
            />
            <ellipse cx={-0.25} cy={0.75} rx={0.2} ry={0.42} fill="#FFFFFF" opacity={0.9} />
          </g>
          <g transform="translate(23.5, 38.8) scale(1.2)">
            {[-42, 0, 42].map((ang, k) => {
              const rad = ((ang - 90) * Math.PI) / 180;
              return (
                <React.Fragment key={k}>
                  <line x1={Math.cos(rad) * 1.1} y1={Math.sin(rad) * 1.1} x2={Math.cos(rad) * 2.8} y2={Math.sin(rad) * 2.8} stroke="#181312" strokeWidth={0.7} strokeLinecap="round" />
                  <line x1={Math.cos(rad) * 1.1} y1={Math.sin(rad) * 1.1} x2={Math.cos(rad) * 2.8} y2={Math.sin(rad) * 2.8} stroke="#FFD84D" strokeWidth={0.42} strokeLinecap="round" />
                </React.Fragment>
              );
            })}
          </g>
          <path d="M 75.8 62.3 Q 76.4 60.8 75.6 59.3" fill="none" stroke="#FFF9F0" strokeWidth={0.3} strokeLinecap="round" opacity={0.6} />
          <path d="M 77.3 62.0 Q 76.8 60.4 77.6 58.8" fill="none" stroke="#FFF9F0" strokeWidth={0.3} strokeLinecap="round" opacity={0.5} />
        </svg>
      </div>

      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(180deg, rgba(11,9,24,0.92) 0%, rgba(11,9,24,0.72) 21%, rgba(11,9,24,0.06) 36%, rgba(11,9,24,0.0) 64%, rgba(11,9,24,0.78) 80%, rgba(9,8,20,0.96) 100%)',
          pointerEvents: 'none',
        }}
      />

      <div
        style={{
          position: 'absolute',
          top: 215,
          left: 48,
          right: 48,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 18,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 12,
            padding: '8px 26px',
            borderRadius: 999,
            background: '#16122B',
            border: '4px solid #0B0A12',
            boxShadow: '0 6px 0 #0B0A12, 0 0 28px rgba(183,156,255,0.45)',
            transform: 'rotate(-1.5deg)',
          }}
        >
          <span style={{ width: 14, height: 14, borderRadius: '50%', background: '#7FD1B9', display: 'inline-block' }} />
          <span style={{ fontFamily: FUENTE_TAG, fontWeight: 800, fontSize: 28, letterSpacing: '0.1em', color: '#B79CFF' }}>
            COMEDIA DEV · {marca.handle.toUpperCase()}
          </span>
        </div>

        <div
          style={{
            textAlign: 'center',
            fontFamily: FUENTE_TITULO,
            fontWeight: 800,
            fontSize: tamTitulo,
            lineHeight: 0.96,
            letterSpacing: '-0.025em',
            transform: 'rotate(-2deg)',
            WebkitTextStroke: '15px #0B0A12',
            paintOrder: 'stroke fill',
            filter: 'drop-shadow(0 12px 0 rgba(11,10,18,0.85))',
            textWrap: 'balance',
          }}
        >
          {palabras.map((p, i) => (
            <React.Fragment key={i}>
              <span style={{ color: esDestacada(i) ? '#FFD84D' : '#FFFFFF' }}>{p}</span>
              {i < palabras.length - 1 ? ' ' : ''}
            </React.Fragment>
          ))}
        </div>

        <div
          style={{
            marginTop: 4,
            padding: '12px 32px',
            borderRadius: 18,
            background: '#FF3B4E',
            border: '5px solid #0B0A12',
            boxShadow: '0 8px 0 #0B0A12',
            transform: 'rotate(1.4deg)',
            maxWidth: 920,
          }}
        >
          <div
            style={{
              textAlign: 'center',
              fontFamily: FUENTE_TITULO,
              fontWeight: 800,
              fontSize: 40,
              lineHeight: 1.1,
              color: '#FFFFFF',
              textShadow: '0 3px 0 #0B0A12',
            }}
          >
            “{frase}”
          </div>
        </div>
      </div>

      {invitados.map((inv, idx) => {
        const esIzq = idx === 0;
        return (
          <div
            key={inv.id}
            style={{
              position: 'absolute',
              top: 660,
              ...(esIzq ? { left: 36 } : { right: 36 }),
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 6,
              transform: `rotate(${esIzq ? '-5deg' : '5deg'})`,
            }}
          >
            <div
              style={{
                width: 196,
                height: 196,
                borderRadius: '50%',
                overflow: 'hidden',
                border: `6px solid ${inv.color}`,
                outline: '5px solid #0B0A12',
                background: '#16122B',
                boxShadow: '0 10px 0 rgba(11,10,18,0.85), 0 0 28px rgba(0,0,0,0.6)',
              }}
            >
              <Img
                src={staticFile(inv.img)}
                style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 34%', transform: 'scale(1.45)' }}
              />
            </div>
            <div
              style={{
                padding: '4px 16px',
                borderRadius: 999,
                background: '#0B0A12',
                border: `3px solid ${inv.color}`,
                fontFamily: FUENTE_TAG,
                fontWeight: 800,
                fontSize: 20,
                letterSpacing: '0.06em',
                color: inv.color,
                boxShadow: '0 4px 0 #0B0A12',
              }}
            >
              {inv.nombre}
            </div>
          </div>
        );
      })}

      <div
        style={{
          position: 'absolute',
          left: 56,
          right: 56,
          bottom: 240,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 18,
        }}
      >
        {inserto && (
          <div
            style={{
              width: '100%',
              maxWidth: 900,
              background: '#13111E',
              border: '6px solid #0B0A12',
              borderRadius: 26,
              padding: '22px 30px 26px',
              boxSizing: 'border-box',
              boxShadow: '0 12px 0 #0B0A12, 0 0 42px rgba(255,59,78,0.35)',
              transform: 'rotate(1.8deg)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
              <div style={{ display: 'flex', gap: 10 }}>
                <span style={{ width: 16, height: 16, borderRadius: '50%', background: '#FF5F56', border: '2px solid #0B0A12' }} />
                <span style={{ width: 16, height: 16, borderRadius: '50%', background: '#FFBD2E', border: '2px solid #0B0A12' }} />
                <span style={{ width: 16, height: 16, borderRadius: '50%', background: '#27C93F', border: '2px solid #0B0A12' }} />
              </div>
              <div
                style={{
                  padding: '4px 18px',
                  borderRadius: 999,
                  background: '#FF3B4E',
                  border: '3px solid #0B0A12',
                  fontFamily: FUENTE_TAG,
                  fontWeight: 800,
                  fontSize: 24,
                  color: '#FFFFFF',
                  letterSpacing: '0.05em',
                }}
              >
                ⚠ {inserto.titulo}
                {inserto.subtitulo ? ` · ${inserto.subtitulo}` : ''}
              </div>
            </div>
            {inserto.comando && (
              <div style={{ fontFamily: FUENTE_MONO, fontWeight: 700, fontSize: 36, color: '#FFD84D', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                $ {inserto.comando}
              </div>
            )}
            {inserto.detalle && (
              <div style={{ fontFamily: FUENTE_MONO, fontWeight: 700, fontSize: 26, color: '#FF7A85' }}>
                ● {inserto.detalle}
              </div>
            )}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};

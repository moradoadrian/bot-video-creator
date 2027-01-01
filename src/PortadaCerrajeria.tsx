import '@fontsource/bricolage-grotesque/800.css';
import '@fontsource/jetbrains-mono/700.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { GuionCerrajeria, Marca } from './types';

export type PortadaCerrajeriaProps = { guion: GuionCerrajeria; marca: Marca };

const LATON = '#E6B34B';
const LATON_CLARO = '#F9E096';
const CIAN = '#38BDF8';
const COBRE = '#D97757';
const TINTA = '#F4F6FA';
const TENUE = '#94A3B8';

const TITULO = '"Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
const TEXTO = '"Plus Jakarta Sans", sans-serif';
const MONO = '"JetBrains Mono", monospace';

export const PortadaCerrajeria: React.FC<PortadaCerrajeriaProps> = ({ guion, marca }) => {
  const titulo = guion.portada?.titulo ?? guion.gancho.titulo;
  const frase = guion.portada?.frase ?? 'Ingeniería oculta en tu llave';
  const etiqueta = (guion.etiqueta ?? 'CERRAJERÍA PRO · AVANZADO').toUpperCase();
  const alturas = [0.68, 0.36, 0.78, 0.44, 0.62];

  return (
    <AbsoluteFill
      style={{
        background: 'radial-gradient(ellipse 92% 50% at 50% 6%, #1D2234 0%, #090C12 62%, #04060A 100%)',
        overflow: 'hidden',
      }}
    >
      <AbsoluteFill
        style={{
          background: `
            radial-gradient(ellipse 65% 44% at 24% 28%, ${LATON}2B 0%, transparent 66%),
            radial-gradient(ellipse 65% 42% at 82% 70%, ${CIAN}20 0%, transparent 66%)
          `,
        }}
      />

      {/* Cuadrícula de plano técnico */}
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, opacity: 0.18 }}>
        <defs>
          <pattern id="p-grid-s" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#64748B" strokeWidth="0.8" />
          </pattern>
          <pattern id="p-grid-b" width="200" height="200" patternUnits="userSpaceOnUse">
            <rect width="200" height="200" fill="url(#p-grid-s)" />
            <path d="M 200 0 L 0 0 0 200" fill="none" stroke="#94A3B8" strokeWidth="1.3" />
          </pattern>
        </defs>
        <rect width="1080" height="1920" fill="url(#p-grid-b)" />
      </svg>

      {/* Zona segura 3:4 centrada para portada TikTok/Reels */}
      <div
        style={{
          position: 'absolute',
          top: 310,
          left: 76,
          right: 76,
          bottom: 310,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            alignSelf: 'flex-start',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            padding: '10px 22px',
            borderRadius: 999,
            background: 'rgba(17,22,33,0.92)',
            border: `2px solid ${LATON}88`,
            fontFamily: MONO,
            fontWeight: 700,
            fontSize: 23,
            letterSpacing: '0.09em',
            color: LATON_CLARO,
            marginBottom: 28,
          }}
        >
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: LATON, boxShadow: `0 0 12px ${LATON}` }} />
          {etiqueta}
        </div>

        <div
          style={{
            fontFamily: TITULO,
            fontWeight: 800,
            fontSize: titulo.length <= 22 ? 104 : 86,
            lineHeight: 1.02,
            color: TINTA,
            letterSpacing: '-0.025em',
            textShadow: '0 12px 36px rgba(0,0,0,0.7)',
            marginBottom: 24,
          }}
        >
          {titulo}
        </div>

        <div
          style={{
            alignSelf: 'flex-start',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 14,
            padding: '12px 24px',
            borderRadius: 16,
            background: 'rgba(230, 179, 75, 0.14)',
            border: `2px solid ${LATON}66`,
            fontFamily: TEXTO,
            fontWeight: 800,
            fontSize: 33,
            color: LATON_CLARO,
            marginBottom: 42,
          }}
        >
          <span style={{ color: LATON, fontFamily: MONO, fontSize: 24 }}>◆</span>
          <span>{frase}</span>
        </div>

        {/* Ilustración técnica hero: corte transversal de cilindro alineado en línea de corte */}
        <div
          style={{
            borderRadius: 30,
            background: 'rgba(14, 19, 30, 0.92)',
            border: `2px solid ${LATON}66`,
            padding: '24px 26px',
            boxShadow: '0 26px 70px rgba(0,0,0,0.65)',
            marginBottom: 42,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12, fontFamily: MONO, fontSize: 19, fontWeight: 700 }}>
            <span style={{ color: TENUE }}>PLANIMETRÍA · CILINDRO 5 PINES</span>
            <span style={{ color: '#7FD1B9' }}>● LÍNEA DE CORTE ALINEADA</span>
          </div>
          <svg width={872} height={310} viewBox="0 0 872 310" style={{ display: 'block' }}>
            <defs>
              <linearGradient id="covDriver" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#B88222" />
                <stop offset="50%" stopColor="#FCE49C" />
                <stop offset="100%" stopColor="#9A6B19" />
              </linearGradient>
              <linearGradient id="covKeyPin" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#64748B" />
                <stop offset="50%" stopColor="#E2E8F0" />
                <stop offset="100%" stopColor="#475569" />
              </linearGradient>
              <linearGradient id="covKey" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FDE69E" />
                <stop offset="55%" stopColor="#D99B29" />
                <stop offset="100%" stopColor="#8A5D10" />
              </linearGradient>
            </defs>

            <rect x={24} y={14} width={604} height={154} rx={14} fill="#252017" stroke={`${LATON}66`} strokeWidth={2} />
            <rect x={24} y={172} width={604} height={116} rx={14} fill="#1E2636" stroke={`${CIAN}66`} strokeWidth={2} />

            {alturas.map((h, i) => {
              const px = 114 + i * 106;
              const keyH = Math.round(36 + h * 46);
              const driverH = 54;
              const shearY = 170;
              return (
                <g key={i}>
                  <rect x={px - 24} y={32} width={48} height={224} rx={7} fill="#080A10" />
                  {/* Resorte */}
                  <path
                    d={`M ${px} 38 L ${px + 13} 52 L ${px - 13} 66 L ${px + 13} 80 L ${px - 13} 94 L ${px} 112`}
                    fill="none"
                    stroke="#94A3B8"
                    strokeWidth={3}
                  />
                  {/* Contrapin (carrete en pin 2 y 4) */}
                  {i === 1 || i === 3 ? (
                    <path
                      d={`M ${px - 20} ${shearY - driverH} L ${px + 20} ${shearY - driverH} L ${px + 20} ${shearY - 40} L ${px + 10} ${shearY - 36} L ${px + 10} ${shearY - 14} L ${px + 20} ${shearY - 10} L ${px + 20} ${shearY - 2} L ${px - 20} ${shearY - 2} L ${px - 20} ${shearY - 10} L ${px - 10} ${shearY - 14} L ${px - 10} ${shearY - 36} L ${px - 20} ${shearY - 40} Z`}
                      fill="url(#covDriver)"
                      stroke={COBRE}
                      strokeWidth={1.6}
                    />
                  ) : (
                    <rect x={px - 20} y={shearY - driverH} width={40} height={driverH - 2} rx={5} fill="url(#covDriver)" />
                  )}
                  {/* Pin llave */}
                  <rect x={px - 20} y={shearY + 2} width={40} height={keyH} rx={5} fill="url(#covKeyPin)" />
                </g>
              );
            })}

            {/* Llave dorada asentada */}
            <polygon
              points="54,242 74,230 92,230 114,252 136,230 198,230 220,242 242,230 304,230 326,256 348,230 410,230 432,244 454,230 516,230 538,250 560,230 676,230 676,274 68,274 54,262"
              fill="url(#covKey)"
              stroke="#FEF3C7"
              strokeWidth={2}
            />
            <rect x={672} y={188} width={156} height={110} rx={24} fill="url(#covKey)" stroke="#FEF3C7" strokeWidth={2.5} />
            <circle cx={782} cy={243} r={20} fill="#0E131E" stroke="#FDE69E" strokeWidth={2} />

            {/* Línea de corte dorada brillante */}
            <line x1={12} y1={170} x2={640} y2={170} stroke="#7FD1B9" strokeWidth={4} />
            <line x1={12} y1={170} x2={640} y2={170} stroke="#7FD1B9" strokeWidth={14} opacity={0.22} />
          </svg>
        </div>

        {/* Pie técnico (sin usuario si marca.handle está vacío) */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontFamily: MONO, fontWeight: 800, fontSize: 28, color: LATON_CLARO, letterSpacing: '0.04em' }}>
            {marca.handle.trim() || '¡SÍGUENOS PARA MÁS!'}
          </div>
          <div style={{ fontFamily: TEXTO, fontWeight: 700, fontSize: 24, color: TENUE }}>{marca.ctaSecundario}</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

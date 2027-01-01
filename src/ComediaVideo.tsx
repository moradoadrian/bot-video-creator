import '@fontsource/bricolage-grotesque/800.css';
import '@fontsource/jetbrains-mono/700.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import { useAudioData, visualizeAudio } from '@remotion/media-utils';
import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { FPS, framesPorBloque } from './FiestaVideo';
import { agruparPalabras, indiceActual } from './subtitulos';
import { ComediaProps, EmocionComedia, EscenaComedia, InsertoComedia, Palabra, PersonajeComedia, PlanoComedia, PoseComedia, RisaComedia } from './types';

const FUENTE_SUB = '"Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
const FUENTE_TAG = '"Plus Jakarta Sans", sans-serif';
const FUENTE_MONO = '"JetBrains Mono", monospace';

type PoseBase = 'base' | 'junior-habla' | 'junior-dedos' | 'pm-habla-1' | 'pm-habla-2' | 'senior-habla';
type EscenarioComedia = 'oficina' | 'qa' | 'cliente';
type Camara = { x: number; y: number; zoom: number };
type OjoSpec = { cx: number; cy: number; rx: number; ry: number };
type CaraSpec = {
  nombre: string;
  color: string;
  escenario: EscenarioComedia;
  piel: string;
  escalaCara: number;
  boca: { cx: number; cy: number; rx: number; ry: number };
  ojos: [OjoSpec, OjoSpec];
  sien: { x: number; y: number };
  imgCerrada: string;
  imgAbierta: string;
  imgRedonda?: string;
  poseDefault?: PoseBase;
  emocionDefault: EmocionComedia;
};

/** Coordenadas y sprites ilustrados calibrados al píxel sobre las imágenes 756×1344 de public/comedia/. */
const CARAS: Record<PersonajeComedia, CaraSpec> = {
  junior: {
    nombre: 'LEO · JUNIOR',
    color: '#B79CFF',
    escenario: 'oficina',
    piel: '#DFA371',
    escalaCara: 1.0,
    boca: { cx: 26.2, cy: 51.3, rx: 4.8, ry: 2.3 },
    ojos: [
      { cx: 22.1, cy: 47.5, rx: 2.55, ry: 1.38 },
      { cx: 28.6, cy: 47.0, rx: 2.25, ry: 1.38 },
    ],
    sien: { x: 17.8, y: 44.4 },
    imgCerrada: 'comedia/demo/base.jpg',
    imgAbierta: 'comedia/demo/junior-habla.jpg',
    imgRedonda: 'comedia/demo/junior-dedos.jpg',
    poseDefault: 'junior-habla',
    emocionDefault: 'panico',
  },
  pm: {
    nombre: 'CARLOS · PM',
    color: '#6CC4FF',
    escenario: 'oficina',
    piel: '#F8C49D',
    escalaCara: 0.92,
    boca: { cx: 51.5, cy: 40.3, rx: 4.4, ry: 2.2 },
    ojos: [
      { cx: 46.8, cy: 36.1, rx: 2.2, ry: 1.25 },
      { cx: 53.0, cy: 36.1, rx: 2.3, ry: 1.25 },
    ],
    sien: { x: 56.6, y: 34.2 },
    imgCerrada: 'comedia/demo/base.jpg',
    imgAbierta: 'comedia/demo/pm-habla-1.jpg',
    poseDefault: 'pm-habla-1',
    emocionDefault: 'enojado',
  },
  senior: {
    nombre: 'DON RAFA · SENIOR',
    color: '#7FD1B9',
    escenario: 'oficina',
    piel: '#F2BE97',
    escalaCara: 0.95,
    boca: { cx: 76.2, cy: 52.3, rx: 5.0, ry: 2.35 },
    ojos: [
      { cx: 73.6, cy: 47.9, rx: 1.9, ry: 0.72 },
      { cx: 80.4, cy: 48.2, rx: 2.1, ry: 0.74 },
    ],
    sien: { x: 84.4, y: 44.2 },
    imgCerrada: 'comedia/demo/base.jpg',
    imgAbierta: 'comedia/demo/senior-habla.jpg',
    poseDefault: 'base',
    emocionDefault: 'sarcastico',
  },
  qa: {
    nombre: 'SOFÍA · QA',
    color: '#4CE0B3',
    escenario: 'qa',
    piel: '#D99E74',
    escalaCara: 1.4,
    boca: { cx: 53.2, cy: 51.8, rx: 11.0, ry: 5.2 },
    ojos: [
      { cx: 45.4, cy: 44.4, rx: 3.6, ry: 1.55 },
      { cx: 60.5, cy: 44.6, rx: 3.1, ry: 1.5 },
    ],
    sien: { x: 37.0, y: 38.8 },
    imgCerrada: 'comedia/qa-sofia.jpg',
    imgAbierta: 'comedia/qa-sofia-abierta.jpg',
    imgRedonda: 'comedia/qa-sofia-redonda.jpg',
    emocionDefault: 'sarcastico',
  },
  cliente: {
    nombre: 'DON BETO · CLIENTE',
    color: '#FFB454',
    escenario: 'cliente',
    piel: '#E3A67A',
    escalaCara: 1.45,
    boca: { cx: 50.0, cy: 52.8, rx: 12.0, ry: 5.5 },
    ojos: [
      { cx: 43.2, cy: 45.8, rx: 3.5, ry: 1.7 },
      { cx: 56.9, cy: 45.8, rx: 3.5, ry: 1.7 },
    ],
    sien: { x: 63.6, y: 39.2 },
    imgCerrada: 'comedia/cliente-beto.jpg',
    imgAbierta: 'comedia/cliente-beto-abierta.jpg',
    imgRedonda: 'comedia/cliente-beto-redonda.jpg',
    emocionDefault: 'feliz',
  },
};

const IMG: Record<PoseBase, string> = {
  base: 'comedia/demo/base.jpg',
  'junior-habla': 'comedia/demo/junior-habla.jpg',
  'junior-dedos': 'comedia/demo/junior-dedos.jpg',
  'pm-habla-1': 'comedia/demo/pm-habla-1.jpg',
  'pm-habla-2': 'comedia/demo/pm-habla-2.jpg',
  'senior-habla': 'comedia/demo/senior-habla.jpg',
};

const IMG_INVITADO: Record<Exclude<EscenarioComedia, 'oficina'>, string> = {
  qa: 'comedia/qa-sofia.jpg',
  cliente: 'comedia/cliente-beto.jpg',
};

const PLANOS_CAMARA: Record<Exclude<PlanoComedia, 'inserto'>, { inicio: Camara; fin: Camara; punch?: boolean }> = {
  general: { inicio: { x: 50, y: 50, zoom: 1.0 }, fin: { x: 50.8, y: 50, zoom: 1.06 } },
  'punch-junior': { inicio: { x: 50, y: 50, zoom: 1.0 }, fin: { x: 30, y: 52, zoom: 1.38 }, punch: true },
  'dos-izq': { inicio: { x: 39, y: 45.5, zoom: 1.48 }, fin: { x: 40, y: 44.8, zoom: 1.54 } },
  'dos-der': { inicio: { x: 64, y: 46, zoom: 1.48 }, fin: { x: 65, y: 45.5, zoom: 1.54 } },
  'close-junior': { inicio: { x: 25, y: 51, zoom: 1.72 }, fin: { x: 25.5, y: 50.4, zoom: 1.82 } },
  'close-pm': { inicio: { x: 51.5, y: 41.5, zoom: 1.76 }, fin: { x: 51.5, y: 41, zoom: 1.86 } },
  'close-senior': { inicio: { x: 78, y: 53, zoom: 1.78 }, fin: { x: 77.5, y: 52, zoom: 1.94 } },
  'close-qa': { inicio: { x: 51, y: 46.5, zoom: 1.24 }, fin: { x: 51.8, y: 45.8, zoom: 1.34 } },
  'medium-qa': { inicio: { x: 50, y: 48, zoom: 1.04 }, fin: { x: 50.6, y: 47.4, zoom: 1.12 } },
  'close-cliente': { inicio: { x: 50, y: 48.5, zoom: 1.22 }, fin: { x: 50.2, y: 47.8, zoom: 1.32 } },
  'medium-cliente': { inicio: { x: 50, y: 50, zoom: 1.03 }, fin: { x: 50.4, y: 49.4, zoom: 1.11 } },
};

const POSE_A_BASE: Record<PoseComedia, PoseBase> = {
  panico: 'base',
  habla: 'junior-habla',
  dedos: 'junior-dedos',
  tablet: 'pm-habla-1',
  senala: 'pm-habla-2',
  cafe: 'base',
};

/** Pistas de risas y reacciones de público de sitcom en public/sfx/comedia/. */
const PISTA_RISA: Record<RisaComedia, { src: string; seg: number; vol: number }> = {
  corta: { src: 'sfx/comedia/risa-corta.mp3', seg: 2.3, vol: 0.28 },
  fuerte: { src: 'sfx/comedia/risa-fuerte.mp3', seg: 3.6, vol: 0.36 },
  ooh: { src: 'sfx/comedia/risa-ooh.mp3', seg: 2.1, vol: 0.3 },
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);

const resolverPose = (hablante: PersonajeComedia, pose?: PoseComedia): PoseBase => {
  if (!pose) return CARAS[hablante].poseDefault ?? 'base';
  return POSE_A_BASE[pose] ?? 'base';
};

const dividirSubtitulos = (texto: string, dur: number): { desde: number; hasta: number; texto: string }[] => {
  const palabras = texto.trim().split(/\s+/).filter(Boolean);
  if (!palabras.length) return [];
  const grupos: string[] = [];
  let actual: string[] = [];
  for (const w of palabras) {
    actual.push(w);
    const cierra = /[.!?…]$/.test(w) || (actual.length >= 4 && /[,;:]$/.test(w));
    if (actual.length >= 6 || (cierra && actual.length >= 2)) {
      grupos.push(actual.join(' '));
      actual = [];
    }
  }
  if (actual.length) {
    if (actual.length === 1 && grupos.length) grupos[grupos.length - 1] += ' ' + actual[0];
    else grupos.push(actual.join(' '));
  }
  const totalChars = Math.max(1, grupos.reduce((a, g) => a + g.length, 0));
  let t = 0;
  return grupos.map((g, i) => {
    const d = i === grupos.length - 1 ? dur - t : (g.length / totalChars) * dur;
    const item = { desde: t, hasta: t + d, texto: g };
    t += d;
    return item;
  });
};

// ── Motor de lip-sync por fonema + envolvente suave de audio ─────────────────

type FormaBoca = { openY: number; round: number };

const formaPorCaracter = (ch: string): FormaBoca => {
  if (/[\s.,…¡!¿?:;"'-]/.test(ch)) return { openY: 0.04, round: 0 };
  if (/[mbp]/.test(ch)) return { openY: 0.02, round: 0 };
  if (/[fv]/.test(ch)) return { openY: 0.22, round: 0.1 };
  if (/[aá]/.test(ch)) return { openY: 1.0, round: 0.22 };
  if (/[eé]/.test(ch)) return { openY: 0.74, round: 0.1 };
  if (/[iíy]/.test(ch)) return { openY: 0.46, round: 0.0 };
  if (/[oó]/.test(ch)) return { openY: 0.82, round: 0.92 };
  if (/[uúw]/.test(ch)) return { openY: 0.56, round: 1.0 };
  if (/[ltdnrszc]/.test(ch)) return { openY: 0.42, round: 0.15 };
  return { openY: 0.48, round: 0.2 };
};

const calcularFormaBoca = (texto: string, progreso: number, t: number, volumen?: number): FormaBoca => {
  const limpio = texto.toLowerCase();
  if (!limpio.length) return { openY: 0, round: 0 };
  const pos = clamp01(progreso) * Math.max(0, limpio.length - 1);
  const i0 = Math.floor(pos);
  const i1 = Math.min(limpio.length - 1, i0 + 1);
  const frac = easeInOut(pos - i0);
  const f0 = formaPorCaracter(limpio[i0] ?? '');
  const f1 = formaPorCaracter(limpio[i1] ?? '');

  const modTexto = 0.78 + 0.22 * Math.sin(t * 21);
  const escalaVol = volumen !== undefined ? clamp01((volumen - 0.035) / 0.42) : progreso > 0.02 && progreso < 0.97 ? modTexto : 0;
  const baseOpen = lerp(f0.openY, f1.openY, frac);
  const openY = clamp01(baseOpen * (0.28 + 0.78 * escalaVol) * (volumen !== undefined && volumen < 0.055 ? 0 : 1));
  return { openY, round: lerp(f0.round, f1.round, frac) };
};

const nivelParpadeo = (t: number, periodo: number, fase: number, forzarEn?: number): number => {
  const ciclo = (t + fase) % periodo;
  let cierre = 0;
  if (ciclo < 0.22) {
    const u = ciclo / 0.22;
    cierre = u < 0.35 ? u / 0.35 : u < 0.65 ? 1 : (1 - u) / 0.35;
  }
  if (forzarEn !== undefined) {
    const dt = t - forzarEn;
    if (dt >= 0 && dt < 0.2) {
      const u = dt / 0.2;
      cierre = Math.max(cierre, u < 0.35 ? u / 0.35 : u < 0.65 ? 1 : (1 - u) / 0.35);
    }
  }
  return clamp01(cierre);
};

/** Símbolo </> impreso en el pecho de la sudadera morada de Leo, en estilo trazo caricatura 2D. */
export const LogoSudadera: React.FC = () => (
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
    <g transform="translate(23.5, 64.1) rotate(-2.2)">
      <g transform="translate(0.14, 0.14)" opacity={0.45}>
        <polyline points="-2.1,-0.9 -3.3,0 -2.1,0.9" fill="none" stroke="#181312" strokeWidth={0.55} strokeLinecap="round" strokeLinejoin="round" />
        <line x1={-0.7} y1={1.1} x2={0.7} y2={-1.1} stroke="#181312" strokeWidth={0.55} strokeLinecap="round" />
        <polyline points="2.1,-0.9 3.3,0 2.1,0.9" fill="none" stroke="#181312" strokeWidth={0.55} strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <polyline points="-2.1,-0.9 -3.3,0 -2.1,0.9" fill="none" stroke="#181312" strokeWidth={0.62} strokeLinecap="round" strokeLinejoin="round" />
      <line x1={-0.7} y1={1.1} x2={0.7} y2={-1.1} stroke="#181312" strokeWidth={0.62} strokeLinecap="round" />
      <polyline points="2.1,-0.9 3.3,0 2.1,0.9" fill="none" stroke="#181312" strokeWidth={0.62} strokeLinecap="round" strokeLinejoin="round" />
      <polyline points="-2.1,-0.9 -3.3,0 -2.1,0.9" fill="none" stroke="#F4F1FF" strokeWidth={0.34} strokeLinecap="round" strokeLinejoin="round" />
      <line x1={-0.7} y1={1.1} x2={0.7} y2={-1.1} stroke="#7FD1B9" strokeWidth={0.34} strokeLinecap="round" />
      <polyline points="2.1,-0.9 3.3,0 2.1,0.9" fill="none" stroke="#F4F1FF" strokeWidth={0.34} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  </svg>
);

/** Lip-sync fluido con bocas 100 % ilustradas en el mismo trazo caricatura 2D y transición ágil sin doble contorno. */
const BocaFluida: React.FC<{
  id: PersonajeComedia;
  forma: FormaBoca;
  hablando: boolean;
  poseActiva?: PoseBase;
}> = ({ id, forma, hablando, poseActiva }) => {
  const spec = CARAS[id];
  const { cx, cy, rx, ry } = spec.boca;
  const imgActual = spec.escenario === 'oficina' && poseActiva ? IMG[poseActiva] : spec.imgCerrada;

  const apertura = hablando ? easeInOut(clamp01((forma.openY - 0.14) / 0.18)) : 0;
  const pesoRedonda = spec.imgRedonda ? apertura * easeInOut(clamp01((forma.round - 0.42) / 0.22)) : 0;
  const pesoAbierta = Math.max(0, apertura - pesoRedonda);
  const pesoCerrada = 1 - apertura;

  const mask = `radial-gradient(ellipse ${rx}% ${ry}% at ${cx}% ${cy}%, #000 58%, transparent 100%)`;
  const estiloMascara: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    WebkitMaskImage: mask,
    maskImage: mask,
    pointerEvents: 'none',
  };

  const escalaAbiertaY = 0.96 + apertura * 0.06;
  const escalaRedonda = 0.97 + apertura * 0.05;

  return (
    <>
      {imgActual !== spec.imgCerrada && (pesoCerrada > 0.02 || pesoRedonda > 0.02 || imgActual !== spec.imgAbierta) && (
        <Img src={staticFile(spec.imgCerrada)} style={{ ...estiloMascara, opacity: 1 }} />
      )}
      {pesoAbierta > 0.02 && (
        <Img
          src={staticFile(spec.imgAbierta)}
          style={{
            ...estiloMascara,
            opacity: pesoAbierta,
            transform: `scaleY(${escalaAbiertaY.toFixed(4)})`,
            transformOrigin: `${cx}% ${cy}%`,
          }}
        />
      )}
      {spec.imgRedonda && pesoRedonda > 0.02 && (
        <Img
          src={staticFile(spec.imgRedonda)}
          style={{
            ...estiloMascara,
            opacity: pesoRedonda,
            transform: `scale(${escalaRedonda.toFixed(4)})`,
            transformOrigin: `${cx}% ${cy}%`,
          }}
        />
      )}
    </>
  );
};

const ParpadosExpresivos: React.FC<{
  id: PersonajeComedia;
  cierre: number;
  emocion: EmocionComedia;
  hablando: boolean;
  volumen: number;
}> = ({ id, cierre, emocion, hablando, volumen }) => {
  const spec = CARAS[id];
  const s = spec.escalaCara;
  const parpadoSupEnojo =
    id === 'senior'
      ? 0
      : hablando && emocion === 'enojado'
        ? 0.16 + volumen * 0.06
        : hablando && id === 'qa' && emocion === 'sarcastico'
          ? 0.14
          : 0;
  const cierreSup = Math.max(cierre, parpadoSupEnojo);

  if (cierreSup <= 0.02) return null;
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
      {spec.ojos.map((ojo, i) => {
        const clipId = `ojo-cv-${id}-${i}`;
        const altoTotal = ojo.ry * 2.15;
        const yTop = ojo.cy - ojo.ry * 1.08;
        const yBordeSup = yTop + altoTotal * cierreSup;
        const tilt = emocion === 'enojado' && cierre < 0.5 ? (i === 0 ? 0.28 * s : -0.28 * s) : 0;
        return (
          <g key={i}>
            <defs>
              <clipPath id={clipId}>
                <ellipse cx={ojo.cx} cy={ojo.cy} rx={ojo.rx * 1.06} ry={ojo.ry * 1.06} />
              </clipPath>
            </defs>
            <g clipPath={`url(#${clipId})`}>
              <polygon
                points={`${ojo.cx - ojo.rx * 1.25},${yTop - 0.5} ${ojo.cx + ojo.rx * 1.25},${yTop - 0.5} ${ojo.cx + ojo.rx * 1.25},${yBordeSup + tilt} ${ojo.cx - ojo.rx * 1.25},${yBordeSup - tilt}`}
                fill={spec.piel}
              />
              <line
                x1={ojo.cx - ojo.rx * 1.15}
                y1={yBordeSup - tilt}
                x2={ojo.cx + ojo.rx * 1.15}
                y2={yBordeSup + tilt}
                stroke="#181312"
                strokeWidth={0.25 * s}
                strokeLinecap="round"
              />
            </g>
          </g>
        );
      })}
    </svg>
  );
};

const VaporCafe: React.FC<{ t: number }> = ({ t }) => (
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
    {[0, 1, 2].map((i) => {
      const p = (t * 0.42 + i * 0.33) % 1;
      const xBase = 75.5 + i * 1.15;
      const yBase = 62.6 - p * 4.4;
      const wobble = Math.sin(p * Math.PI * 2 + i * 2) * 0.55;
      const op = Math.sin(p * Math.PI) * 0.42;
      return (
        <path
          key={i}
          d={`M ${xBase} ${yBase + 1.2} Q ${xBase + wobble} ${yBase + 0.5} ${xBase - wobble * 0.7} ${yBase - 0.6}`}
          fill="none"
          stroke="#FFF9F0"
          strokeWidth={0.26}
          strokeLinecap="round"
          opacity={op}
        />
      );
    })}
  </svg>
);

const GotaSudor: React.FC<{ local: number; id: PersonajeComedia }> = ({ local, id }) => {
  const spec = CARAS[id];
  const ciclo = (local * 0.55) % 1;
  const op = ciclo < 0.15 ? ciclo / 0.15 : ciclo > 0.8 ? (1 - ciclo) / 0.2 : 1;
  const dy = ciclo * 2.4 * spec.escalaCara;
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
      <g transform={`translate(${spec.sien.x}, ${(spec.sien.y + dy).toFixed(2)}) scale(${spec.escalaCara.toFixed(2)})`} opacity={op * 0.95}>
        <path
          d="M 0 -1.2 C 0.65 -0.1 0.95 0.55 0.85 1.15 C 0.75 1.75 0.4 2.0 0 2.0 C -0.4 2.0 -0.75 1.75 -0.85 1.15 C -0.95 0.55 -0.65 -0.1 0 -1.2 Z"
          fill="#8EE5FF"
          stroke="#181312"
          strokeWidth={0.2}
        />
        <ellipse cx={-0.25} cy={0.75} rx={0.2} ry={0.42} fill="#FFFFFF" opacity={0.85} />
      </g>
    </svg>
  );
};

const VenitaEstres: React.FC<{ local: number; id: PersonajeComedia }> = ({ local, id }) => {
  const spec = CARAS[id];
  const pulso = 0.85 + 0.22 * Math.abs(Math.sin(local * 9.5));
  const s = spec.escalaCara * pulso;
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
      <g transform={`translate(${spec.sien.x}, ${spec.sien.y}) scale(${s.toFixed(3)})`}>
        {[0, 90, 180, 270].map((a) => (
          <g key={a} transform={`rotate(${a})`}>
            <path d="M 0.35 -0.35 Q 0.7 -0.7 1.35 -0.45" fill="none" stroke="#181312" strokeWidth={0.46} strokeLinecap="round" />
            <path d="M 0.35 -0.35 Q 0.7 -0.7 1.35 -0.45" fill="none" stroke="#FF3B4E" strokeWidth={0.24} strokeLinecap="round" />
          </g>
        ))}
      </g>
    </svg>
  );
};

const ChispasIdea: React.FC<{ local: number; id: PersonajeComedia }> = ({ local, id }) => {
  const spec = CARAS[id];
  const s = spec.escalaCara;
  const puntos = [
    { x: spec.sien.x - 1.5 * s, y: spec.sien.y - 2.2 * s, fase: 0 },
    { x: spec.sien.x + 2.6 * s, y: spec.sien.y - 4.2 * s, fase: 1.4 },
    { x: spec.sien.x + 1.0 * s, y: spec.sien.y + 0.5 * s, fase: 2.7 },
  ];
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
      {puntos.map((p, k) => {
        const sc = (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(local * 6.2 + p.fase))) * s;
        return (
          <g key={k} transform={`translate(${p.x.toFixed(2)}, ${p.y.toFixed(2)}) scale(${sc.toFixed(3)})`}>
            <path
              d="M 0 -1.5 Q 0.18 -0.18 1.5 0 Q 0.18 0.18 0 1.5 Q -0.18 0.18 -1.5 0 Q -0.18 -0.18 0 -1.5 Z"
              fill="#FFD84D"
              stroke="#181312"
              strokeWidth={0.22}
            />
          </g>
        );
      })}
    </svg>
  );
};

const LineasShock: React.FC<{ local: number; desde: number; fps: number; escenario: EscenarioComedia }> = ({ local, desde, fps, escenario }) => {
  const dt = local - desde;
  if (dt < 0) return null;
  const s = spring({ frame: dt * fps, fps, config: { damping: 10, stiffness: 260 } });
  const op = dt > 1.15 ? Math.max(0, 1 - (dt - 1.15) / 0.35) : Math.min(1, s * 1.4);
  const marcas =
    escenario === 'oficina'
      ? [
          { x: 24, y: 39.2 },
          { x: 51.5, y: 28.0 },
        ]
      : [{ x: 51, y: 31 }];
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
      {marcas.map((m, idx) => (
        <g key={idx} transform={`translate(${m.x}, ${m.y}) scale(${(0.5 + 0.55 * s).toFixed(3)})`} opacity={op}>
          {[-42, 0, 42].map((ang, k) => {
            const rad = ((ang - 90) * Math.PI) / 180;
            return (
              <React.Fragment key={k}>
                <line x1={Math.cos(rad) * 1.1} y1={Math.sin(rad) * 1.1} x2={Math.cos(rad) * 2.6} y2={Math.sin(rad) * 2.6} stroke="#FFD84D" strokeWidth={0.45} strokeLinecap="round" />
                <line x1={Math.cos(rad) * 1.1} y1={Math.sin(rad) * 1.1} x2={Math.cos(rad) * 2.6} y2={Math.sin(rad) * 2.6} stroke="#181312" strokeWidth={0.18} strokeLinecap="round" />
              </React.Fragment>
            );
          })}
        </g>
      ))}
    </svg>
  );
};

/** Marco diegético de videollamada en vivo cuando habla Don Beto (el Cliente VIP). */
const MarcoVideollamada: React.FC<{ tGlobal: number; volumen: number }> = ({ tGlobal, volumen }) => {
  const pulso = 0.5 + 0.5 * Math.sin(tGlobal * 6);
  const barras = [0.55, 0.9, 1.0, 0.78, 0.45];
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div
        style={{
          position: 'absolute',
          inset: 26,
          top: 96,
          bottom: 340,
          borderRadius: 28,
          border: '3px solid rgba(255, 180, 84, 0.42)',
          boxShadow: 'inset 0 0 40px rgba(8, 12, 26, 0.42)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: 118,
          left: 52,
          right: 52,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '10px 22px',
            borderRadius: 999,
            background: 'rgba(10, 12, 22, 0.82)',
            border: '2px solid rgba(255, 92, 108, 0.7)',
            boxShadow: '0 8px 20px rgba(0,0,0,0.45)',
          }}
        >
          <span
            style={{
              width: 14,
              height: 14,
              borderRadius: '50%',
              background: '#FF4655',
              opacity: 0.45 + 0.55 * pulso,
              boxShadow: '0 0 12px #FF4655',
            }}
          />
          <span style={{ fontFamily: FUENTE_MONO, fontWeight: 700, fontSize: 22, color: '#FFFFFF', letterSpacing: '0.06em' }}>
            CALL EN VIVO · CLIENTE VIP
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '10px 18px',
            borderRadius: 999,
            background: 'rgba(10, 12, 22, 0.82)',
            border: '2px solid rgba(76, 224, 179, 0.65)',
          }}
        >
          {barras.map((m, i) => {
            const h = 8 + Math.round(clamp01(volumen * 1.4) * m * 24 + Math.abs(Math.sin(tGlobal * 12 + i)) * 4);
            return <span key={i} style={{ width: 6, height: h, borderRadius: 4, background: '#4CE0B3' }} />;
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const BloqueConVolumen: React.FC<{
  audioSrc: string;
  pausaFrames: number;
  render: (volumen: number) => React.ReactNode;
}> = ({ audioSrc, pausaFrames, render }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const datos = useAudioData(audioSrc);
  const fAudio = frame - pausaFrames;
  let volumen = 0;
  if (datos && fAudio >= 0) {
    const pesos = [
      { d: -2, w: 0.1 },
      { d: -1, w: 0.2 },
      { d: 0, w: 0.4 },
      { d: 1, w: 0.2 },
      { d: 2, w: 0.1 },
    ];
    let acc = 0;
    let wTotal = 0;
    for (const { d, w } of pesos) {
      const f = Math.max(0, fAudio + d);
      const bandas = visualizeAudio({ fps, frame: f, audioData: datos, numberOfSamples: 16 });
      const energia = bandas.slice(0, 7).reduce((a, b) => a + b, 0) / 7;
      acc += Math.min(1, energia * 4.2) * w;
      wTotal += w;
    }
    volumen = wTotal > 0 ? acc / wTotal : 0;
  }
  return <>{render(volumen)}</>;
};

const SubtituloComedia: React.FC<{ texto: string; hablante?: PersonajeComedia; localLinea: number; fps: number }> = ({
  texto,
  hablante,
  localLinea,
  fps,
}) => {
  const s = spring({ frame: Math.max(0, localLinea * fps), fps, config: { damping: 14, stiffness: 280 } });
  const spec = hablante ? CARAS[hablante] : null;
  return (
    <div
      style={{
        position: 'absolute',
        left: 54,
        right: 54,
        bottom: 390,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 14,
        pointerEvents: 'none',
        transform: `translateY(${((1 - s) * 18).toFixed(1)}px) scale(${(0.9 + 0.1 * s).toFixed(4)})`,
        opacity: Math.min(1, s * 1.8),
      }}
    >
      {spec && (
        <div
          style={{
            padding: '5px 18px',
            borderRadius: 999,
            background: 'rgba(12, 10, 20, 0.84)',
            border: `2px solid ${spec.color}`,
            fontFamily: FUENTE_TAG,
            fontWeight: 800,
            fontSize: 23,
            letterSpacing: '0.08em',
            color: spec.color,
            boxShadow: '0 6px 16px rgba(0,0,0,0.45)',
          }}
        >
          {spec.nombre}
        </div>
      )}
      <div
        style={{
          textAlign: 'center',
          fontFamily: FUENTE_SUB,
          fontWeight: 800,
          fontSize: 56,
          lineHeight: 1.14,
          color: '#FFFFFF',
          WebkitTextStroke: '12px #0B0A12',
          paintOrder: 'stroke fill',
          filter: 'drop-shadow(0 8px 18px rgba(0,0,0,0.75))',
          textWrap: 'balance',
        }}
      >
        {texto}
      </div>
    </div>
  );
};

const EscenaInsert: React.FC<{ local: number; dur: number; frame: number; inserto?: InsertoComedia }> = ({
  local,
  dur,
  frame,
  inserto,
}) => {
  const p = easeInOut(clamp01(local / Math.max(0.1, dur)));
  const zoom = 1.12 - 0.1 * p;
  const amp = local < 0.35 ? (1 - local / 0.35) * 14 : 0;
  const shakeX = Math.sin(frame * 2.4) * amp;
  const shakeY = Math.cos(frame * 3.1) * amp * 0.7;
  const pulsoRojo = 0.08 + 0.14 * Math.abs(Math.sin(local * 6.5));
  const cursorOn = Math.floor(local * 3.5) % 2 === 0;

  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#12080B' }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          transform: `translate(${shakeX.toFixed(1)}px, ${shakeY.toFixed(1)}px) scale(${zoom.toFixed(4)})`,
          transformOrigin: '50% 45%',
        }}
      >
        <Img src={staticFile('comedia/demo/insert-error.jpg')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />

        {inserto && (
          <div
            style={{
              position: 'absolute',
              left: 38,
              top: 290,
              width: 940,
              height: 690,
              transform: 'rotate(-14deg) skewX(-2deg)',
              transformOrigin: '50% 50%',
              background: 'linear-gradient(180deg, #151420 0%, #1F1219 100%)',
              borderRadius: 16,
              border: '4px solid #181312',
              padding: '44px 48px',
              boxSizing: 'border-box',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              boxShadow: 'inset 0 0 60px rgba(255,40,60,0.22)',
            }}
          >
            <div
              style={{
                background: 'linear-gradient(180deg, #6A101B 0%, #440911 100%)',
                border: '6px solid #FF3B4E',
                borderRadius: 12,
                padding: '28px 32px',
                textAlign: 'center',
                boxShadow: '0 14px 30px rgba(0,0,0,0.55)',
              }}
            >
              <div style={{ fontFamily: FUENTE_SUB, fontWeight: 800, fontSize: 88, lineHeight: 0.96, color: '#FF4655', letterSpacing: '-0.02em' }}>
                {inserto.titulo}
              </div>
              {inserto.subtitulo && (
                <div style={{ fontFamily: FUENTE_SUB, fontWeight: 800, fontSize: 44, color: '#FF7A85', marginTop: 8, letterSpacing: '0.03em' }}>
                  {inserto.subtitulo}
                </div>
              )}
            </div>
            <div
              style={{
                background: '#0F0F16',
                border: '3px solid #35324A',
                borderRadius: 12,
                padding: '24px 28px',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              {inserto.comando && (
                <div style={{ fontFamily: FUENTE_MONO, fontWeight: 700, fontSize: 32, color: '#F4F1FF', whiteSpace: 'nowrap', overflow: 'hidden' }}>
                  <span>$ {inserto.comando}</span>
                  <span style={{ display: 'inline-block', width: 16, height: 30, marginLeft: 8, verticalAlign: 'middle', background: cursorOn ? '#F4F1FF' : 'transparent' }} />
                </div>
              )}
              {inserto.detalle && (
                <div style={{ fontFamily: FUENTE_MONO, fontWeight: 700, fontSize: 24, color: '#FF5C6C' }}>● {inserto.detalle}</div>
              )}
            </div>
          </div>
        )}

        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: `radial-gradient(ellipse 75% 45% at 50% 38%, rgba(255,40,60,${pulsoRojo.toFixed(3)}), transparent 75%)`,
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
        />
        {!inserto && !cursorOn && (
          <div style={{ position: 'absolute', left: '61.2%', top: '40.1%', width: '1.8%', height: '2.3%', background: '#17171D', transform: 'rotate(-14deg)' }} />
        )}
      </div>
    </AbsoluteFill>
  );
};

const TurnoOficina: React.FC<{
  escena: EscenaComedia;
  dur: number;
  tGlobalInicio: number;
  palabras?: Palabra[];
  volumen?: number;
}> = ({ escena, dur, tGlobalInicio, palabras, volumen }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const local = frame / fps;
  const tGlobal = tGlobalInicio + local;
  const pausa = escena.pausaAntes ?? 0;
  const localHabla = Math.max(0, local - pausa);
  const durHabla = Math.max(0.2, dur - pausa);
  const vol = volumen ?? 0;

  let textoSub = '';
  let localLinea = 0;
  let progPalabra = 0;
  let palabraActivaTexto = '';
  if (local >= pausa) {
    if (palabras?.length) {
      const grupos = agruparPalabras(palabras, 5);
      const idx = indiceActual(palabras, (p) => p.inicio, localHabla);
      let acc = 0;
      const g =
        grupos.find((gr) => {
          const fin = acc + gr.length;
          const ok = idx >= acc && idx < fin;
          acc = fin;
          return ok;
        }) ?? grupos[grupos.length - 1];
      if (g?.length) {
        textoSub = g.map((p) => p.texto).join(' ');
        localLinea = Math.max(0, localHabla - g[0].inicio);
        const pal = palabras[idx];
        palabraActivaTexto = pal?.texto ?? textoSub;
        progPalabra = pal ? clamp01((localHabla - pal.inicio) / Math.max(0.08, pal.fin - pal.inicio)) : 0;
      }
    } else {
      const chunks = dividirSubtitulos(escena.narracion, durHabla);
      const ch = chunks.find((c) => localHabla >= c.desde && localHabla <= c.hasta) ?? chunks[chunks.length - 1];
      if (ch) {
        textoSub = ch.texto;
        palabraActivaTexto = ch.texto;
        localLinea = Math.max(0, localHabla - ch.desde);
        progPalabra = clamp01((localHabla - ch.desde) / Math.max(0.1, ch.hasta - ch.desde));
      }
    }
  }

  if (escena.plano === 'inserto') {
    const flash = local < 0.08 ? interpolate(local, [0, 0.08], [0.22, 0]) : 0;
    return (
      <AbsoluteFill>
        <EscenaInsert local={local} dur={dur} frame={frame} inserto={escena.inserto} />
        {textoSub && <SubtituloComedia texto={textoSub} hablante={escena.hablante} localLinea={localLinea} fps={fps} />}
        {flash > 0 && <AbsoluteFill style={{ background: '#FFFFFF', opacity: flash, pointerEvents: 'none' }} />}
      </AbsoluteFill>
    );
  }

  const specHablante = CARAS[escena.hablante];
  const escenario = specHablante.escenario;
  const emocion: EmocionComedia = escena.emocion ?? specHablante.emocionDefault;
  const hablando = local >= pausa && Boolean(textoSub);

  const planoFallback: Exclude<PlanoComedia, 'inserto'> =
    escenario === 'qa' ? 'close-qa' : escenario === 'cliente' ? 'close-cliente' : 'general';
  const camSpec = PLANOS_CAMARA[escena.plano] ?? PLANOS_CAMARA[planoFallback];
  let pCam = clamp01(local / Math.max(0.1, dur));
  if (camSpec.punch) {
    pCam = local < 0.5 ? 0 : spring({ frame: (local - 0.5) * fps, fps, config: { damping: 14, stiffness: 110 } });
  } else {
    pCam = easeInOut(pCam);
  }
  const camX = camSpec.inicio.x + (camSpec.fin.x - camSpec.inicio.x) * pCam;
  const camY = camSpec.inicio.y + (camSpec.fin.y - camSpec.inicio.y) * pCam;
  const zoom = camSpec.inicio.zoom + (camSpec.fin.zoom - camSpec.inicio.zoom) * pCam;

  const respiracionY = Math.sin(tGlobal * 2.15) * 2.8;
  const driftX = Math.sin(tGlobal * 1.15) * 2.4;
  const energiaHabla = hablando ? (volumen !== undefined ? vol : 0.45) : 0;
  const reboteVozY = -energiaHabla * (escenario === 'oficina' ? 6.5 : 9.5);
  const tiltVoz = Math.sin(localHabla * 5.2) * energiaHabla * (emocion === 'panico' || emocion === 'enojado' ? 0.95 : 0.55);
  const temblorX = hablando && emocion === 'panico' && escena.sudor ? Math.sin(frame * 2.8) * 1.6 * energiaHabla : 0;

  const tCambioPose = pausa + durHabla * 0.48;
  const hayCambioPose = escenario === 'oficina' && Boolean(escena.pose2) && local >= tCambioPose;
  const popPose =
    hayCambioPose && local - tCambioPose < 0.24
      ? Math.sin(((local - tCambioPose) / 0.24) * Math.PI) * 0.022
      : 0;

  const poseInicio = resolverPose(escena.hablante, escena.pose);
  const poseActiva: PoseBase =
    local < pausa
      ? 'base'
      : hayCambioPose && escena.pose2
        ? resolverPose(escena.hablante, escena.pose2)
        : poseInicio;

  const formaBoca = hablando ? calcularFormaBoca(palabraActivaTexto, progPalabra, tGlobal, volumen) : { openY: 0, round: 0 };

  const forzarBlink = pausa >= 0.45 ? tGlobalInicio + pausa * 0.45 : undefined;
  const blinkJunior = nivelParpadeo(tGlobal, 3.4, 0.4, forzarBlink);
  const blinkPm = nivelParpadeo(tGlobal, 4.1, 1.8, forzarBlink ? forzarBlink + 0.08 : undefined);
  const blinkSenior = nivelParpadeo(tGlobal, 4.9, 2.6, forzarBlink ? forzarBlink + 0.16 : undefined);
  const blinkInvitado = nivelParpadeo(tGlobal, 3.6, 0.9, forzarBlink);

  const minCX = 50 / zoom;
  const maxCX = 100 - minCX;
  const minCY = 50 / zoom;
  const maxCY = 100 - minCY;
  const cx = Math.max(minCX, Math.min(maxCX, camX));
  const cy = Math.max(minCY, Math.min(maxCY, camY));
  const tx = (50 - cx) * zoom;
  const ty = (50 - cy) * zoom;

  const shockDesde = escena.shock ? pausa + durHabla * 0.55 : undefined;
  const sx = zoom * (1 + popPose);
  const sy = zoom * (1 - popPose);

  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#1A1416' }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          transform: `translate(${(tx * 10.8 + driftX + temblorX).toFixed(2)}px, ${(ty * 19.2 + respiracionY + reboteVozY).toFixed(2)}px) rotate(${tiltVoz.toFixed(2)}deg) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`,
          transformOrigin: '50% 50%',
        }}
      >
        {escenario === 'oficina' ? (
          <>
            {poseActiva === 'base' || poseActiva === 'senior-habla' ? (
              <Img src={staticFile(IMG[poseActiva])} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              <>
                <Img src={staticFile(IMG.base)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
                <Img
                  src={staticFile(IMG[poseActiva])}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    clipPath: 'polygon(0% 0%, 67% 0%, 67% 53%, 59% 56%, 59% 100%, 0% 100%)',
                  }}
                />
              </>
            )}

            <LogoSudadera />
            <BocaFluida id={escena.hablante} forma={formaBoca} hablando={hablando} poseActiva={poseActiva} />

            <ParpadosExpresivos
              id="junior"
              cierre={blinkJunior}
              emocion={escena.hablante === 'junior' ? emocion : 'neutral'}
              hablando={hablando && escena.hablante === 'junior'}
              volumen={energiaHabla}
            />
            <ParpadosExpresivos
              id="pm"
              cierre={blinkPm}
              emocion={escena.hablante === 'pm' ? emocion : 'neutral'}
              hablando={hablando && escena.hablante === 'pm'}
              volumen={energiaHabla}
            />
            <ParpadosExpresivos
              id="senior"
              cierre={blinkSenior}
              emocion={escena.hablante === 'senior' ? emocion : 'sarcastico'}
              hablando={hablando && escena.hablante === 'senior'}
              volumen={energiaHabla}
            />

            <VaporCafe t={tGlobal} />
            <div
              style={{
                position: 'absolute',
                left: '2%',
                top: '63%',
                width: '24%',
                height: '8%',
                background: 'radial-gradient(ellipse at 50% 50%, rgba(160,120,255,0.22), rgba(80,240,210,0.12), transparent 72%)',
                opacity: 0.45 + 0.35 * Math.sin(tGlobal * 3.8),
                mixBlendMode: 'screen',
                pointerEvents: 'none',
              }}
            />
          </>
        ) : (
          <>
            <Img src={staticFile(IMG_INVITADO[escenario])} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
            <BocaFluida id={escena.hablante} forma={formaBoca} hablando={hablando} />
            <ParpadosExpresivos
              id={escena.hablante}
              cierre={blinkInvitado}
              emocion={emocion}
              hablando={hablando}
              volumen={energiaHabla}
            />
          </>
        )}

        {escena.sudor && <GotaSudor local={local} id={escena.hablante === 'senior' ? 'junior' : escena.hablante} />}
        {escena.venita && <VenitaEstres local={local} id={escena.hablante} />}
        {escena.chispas && <ChispasIdea local={local} id={escena.hablante} />}
        {shockDesde !== undefined && <LineasShock local={local} desde={shockDesde} fps={fps} escenario={escenario} />}
      </div>

      {escenario === 'cliente' && <MarcoVideollamada tGlobal={tGlobal} volumen={energiaHabla} />}

      <AbsoluteFill
        style={{
          background: 'radial-gradient(ellipse 95% 88% at 50% 48%, transparent 64%, rgba(10,8,16,0.38) 100%)',
          pointerEvents: 'none',
        }}
      />

      {textoSub && <SubtituloComedia texto={textoSub} hablante={escena.hablante} localLinea={localLinea} fps={fps} />}
    </AbsoluteFill>
  );
};

const CierreComedia: React.FC<{ titulo: string; handle: string; cta: string; invitados: ('qa' | 'cliente')[] }> = ({
  titulo,
  handle,
  cta,
  invitados,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const local = frame / fps;
  const sBadge = spring({ frame: local * fps, fps, config: { damping: 13, stiffness: 150 } });
  const sTexto = spring({ frame: Math.max(0, (local - 0.22) * fps), fps, config: { damping: 14, stiffness: 170 } });
  const flota = Math.sin(local * 2.6) * 8;
  const pulso = 0.5 + 0.5 * Math.sin(local * 5);
  const giro = local * 10;
  const flash = local < 0.08 ? interpolate(local, [0, 0.08], [0.2, 0]) : 0;

  return (
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 38%, #1D1642 0%, #090814 75%)', overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: 660,
          width: 920,
          height: 920,
          transform: 'translate(-50%, -50%)',
          borderRadius: '50%',
          background: `radial-gradient(circle, rgba(183,156,255,${(0.24 + 0.1 * pulso).toFixed(2)}) 0%, rgba(127,209,185,0.12) 45%, transparent 70%)`,
          filter: 'blur(26px)',
        }}
      />

      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: 650,
          width: 820,
          height: 820,
          transform: `translate(-50%, -50%) translateY(${((1 - sBadge) * 85 + flota).toFixed(1)}px) scale(${(0.84 + 0.16 * sBadge).toFixed(4)})`,
          opacity: Math.min(1, sBadge * 1.5),
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 58,
            borderRadius: '50%',
            overflow: 'hidden',
            background: '#17132B',
            boxShadow: `0 24px 70px rgba(0,0,0,0.7), 0 0 54px rgba(183,156,255,${(0.32 + 0.14 * pulso).toFixed(2)})`,
          }}
        >
          <div style={{ position: 'absolute', width: 888, height: 1579, left: '50%', top: '50%', transform: 'translate(-50%, -47%)' }}>
            <Img src={staticFile(IMG.base)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
            <LogoSudadera />
          </div>
          <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', boxShadow: 'inset 0 0 46px rgba(9,8,20,0.58)', pointerEvents: 'none' }} />
        </div>

        <svg viewBox="0 0 400 400" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}>
          <defs>
            <linearGradient id="ringGradComedia" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#B79CFF" />
              <stop offset="50%" stopColor="#7FD1B9" />
              <stop offset="100%" stopColor="#B79CFF" />
            </linearGradient>
          </defs>
          <g transform={`rotate(${giro.toFixed(2)} 200 200)`}>
            <circle cx={200} cy={200} r={186} fill="none" stroke="url(#ringGradComedia)" strokeWidth={4.5} strokeDasharray="110 28 70 28" opacity={0.92} />
            <circle cx={200} cy={200} r={174} fill="none" stroke="#7FD1B9" strokeWidth={2.2} strokeDasharray="52 38" opacity={0.68} />
            {[0, 90, 180, 270].map((a) => {
              const rad = (a * Math.PI) / 180;
              return <circle key={a} cx={200 + Math.cos(rad) * 186} cy={200 + Math.sin(rad) * 186} r={5.5} fill="#090814" stroke="#7FD1B9" strokeWidth={2.6} />;
            })}
          </g>
          <circle cx={200} cy={200} r={168} fill="none" stroke="url(#ringGradComedia)" strokeWidth={5} />
          {[
            { x: 200, y: 15, label: '</>', color: '#7FD1B9' },
            { x: 200, y: 385, label: '</>', color: '#B79CFF' },
            { x: 16, y: 200, label: '{ }', color: '#B79CFF' },
            { x: 384, y: 200, label: '{ }', color: '#7FD1B9' },
          ].map((b, i) => (
            <g key={i} transform={`translate(${b.x}, ${b.y})`}>
              <rect x={-26} y={-14} width={52} height={28} rx={14} fill="#0D0B1E" stroke={b.color} strokeWidth={2.4} />
              <text x={0} y={5} textAnchor="middle" fill={b.color} fontSize={14} fontWeight={800} fontFamily={FUENTE_TAG}>
                {b.label}
              </text>
            </g>
          ))}
        </svg>

        {invitados.map((inv, idx) => {
          const sInv = spring({ frame: Math.max(0, (local - 0.18 - idx * 0.12) * fps), fps, config: { damping: 12, stiffness: 180 } });
          const color = CARAS[inv].color;
          const esIzq = idx === 0;
          return (
            <div
              key={inv}
              style={{
                position: 'absolute',
                bottom: -24,
                ...(esIzq ? { left: -24 } : { right: -24 }),
                width: 210,
                height: 210,
                borderRadius: '50%',
                overflow: 'hidden',
                border: `5px solid ${color}`,
                background: '#121024',
                boxShadow: `0 14px 32px rgba(0,0,0,0.65), 0 0 26px ${color}66`,
                transform: `scale(${(0.5 + 0.5 * sInv).toFixed(4)}) translateY(${(Math.sin(local * 3.1 + idx * 2) * 5).toFixed(1)}px)`,
                opacity: Math.min(1, sInv * 1.4),
              }}
            >
              <Img
                src={staticFile(IMG_INVITADO[inv])}
                style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 34%', transform: 'scale(1.45)' }}
              />
            </div>
          );
        })}
      </div>

      <div
        style={{
          position: 'absolute',
          left: 60,
          right: 60,
          bottom: 245,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 20,
          opacity: Math.min(1, sTexto * 1.5),
          transform: `translateY(${((1 - sTexto) * 44).toFixed(1)}px) scale(${(0.92 + 0.08 * sTexto).toFixed(4)})`,
        }}
      >
        <div
          style={{
            textAlign: 'center',
            fontFamily: FUENTE_SUB,
            fontWeight: 800,
            fontSize: titulo.length > 14 ? 78 : 104,
            letterSpacing: '-0.02em',
            color: '#FFFFFF',
            lineHeight: 0.98,
            WebkitTextStroke: '13px #0B0A12',
            paintOrder: 'stroke fill',
            filter: `drop-shadow(0 12px 26px rgba(183,156,255,${(0.35 + 0.2 * pulso).toFixed(2)}))`,
          }}
        >
          {titulo}
        </div>
        <div
          style={{
            fontFamily: FUENTE_SUB,
            fontWeight: 800,
            fontSize: 64,
            color: '#7FD1B9',
            WebkitTextStroke: '9px #0B0A12',
            paintOrder: 'stroke fill',
          }}
        >
          {handle}
        </div>
        <div
          style={{
            marginTop: 6,
            padding: '10px 28px',
            borderRadius: 999,
            background: 'rgba(183,156,255,0.16)',
            border: '2px solid rgba(183,156,255,0.6)',
            fontFamily: FUENTE_TAG,
            fontWeight: 700,
            fontSize: 30,
            color: '#F4F1FF',
          }}
        >
          {cta}
        </div>
      </div>

      {flash > 0 && <AbsoluteFill style={{ background: '#FFFFFF', opacity: flash, pointerEvents: 'none' }} />}
    </AbsoluteFill>
  );
};

export const ComediaVideo: React.FC<ComediaProps> = ({ guion, timing, marca }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const escenas: EscenaComedia[] = [guion.gancho, ...guion.escenas];
  const duracionesAjustadas = timing.duraciones.map((d, i) => d + (i < escenas.length ? (escenas[i].pausaAntes ?? 0) : 0));
  const framesBloques = framesPorBloque(duracionesAjustadas);

  let inicio = 0;
  const secuencia = framesBloques.map((durF, i) => {
    const item = { inicio, durF, i };
    inicio += durF;
    return item;
  });

  const conSonidos = Boolean(marca.sonidos && timing.conAudio);
  const invitados = (['qa', 'cliente'] as const).filter(
    (inv) => escenas.some((e) => e.hablante === inv) || guion.cierre.hablante === inv,
  );

  // Risas de público estilo sitcom a nivel composición para que fluyan limpias sobre los cortes sin cortarse en seco
  const risas = conSonidos
    ? secuencia.slice(0, escenas.length).flatMap(({ inicio: from, durF, i }) => {
        const escena = escenas[i];
        const tipo: RisaComedia | undefined = escena.risa ?? (escena.shock ? 'fuerte' : undefined);
        if (!tipo) return [];
        const spec = PISTA_RISA[tipo];
        const durRisaF = Math.round(spec.seg * FPS);
        // Entra justo al rematar la frase (~0.8 s antes del corte) y se atenúa suave sobre el inicio del siguiente turno
        const startF = Math.max(0, from + durF - Math.round(0.8 * FPS));
        return [{ key: `risa-${i}`, startF, durRisaF, src: spec.src, volMax: spec.vol }];
      })
    : [];

  return (
    <AbsoluteFill style={{ background: '#090814' }}>
      {secuencia.map(({ inicio: from, durF, i }) => {
        const esCierre = i === escenas.length;
        const audioSrc = timing.conAudio ? staticFile(`audio/${guion.slug}/bloque-${i}.mp3`) : undefined;
        const durSeg = durF / FPS;
        const tGlobalInicio = from / FPS;

        if (esCierre) {
          return (
            <Sequence key={i} from={from} durationInFrames={durF}>
              <CierreComedia
                titulo={guion.cierre.titulo || '¡SÍGUENOS!'}
                handle={marca.handle}
                cta={marca.ctaSecundario}
                invitados={invitados}
              />
              {audioSrc && <Audio src={audioSrc} />}
              {conSonidos && <Audio src={staticFile('sfx/pop.wav')} volume={0.35} />}
            </Sequence>
          );
        }

        const escena = escenas[i];
        const pausaF = Math.round((escena.pausaAntes ?? 0) * FPS);
        const palabras = timing.palabras?.[i];

        return (
          <Sequence key={i} from={from} durationInFrames={durF}>
            {audioSrc ? (
              <>
                <BloqueConVolumen
                  audioSrc={audioSrc}
                  pausaFrames={pausaF}
                  render={(vol) => <TurnoOficina escena={escena} dur={durSeg} tGlobalInicio={tGlobalInicio} palabras={palabras} volumen={vol} />}
                />
                <Sequence from={pausaF}>
                  <Audio src={audioSrc} />
                </Sequence>
              </>
            ) : (
              <TurnoOficina escena={escena} dur={durSeg} tGlobalInicio={tGlobalInicio} palabras={palabras} />
            )}
            {conSonidos && escena.plano === 'inserto' && <Audio src={staticFile('sfx/impacto.wav')} volume={0.45} />}
            {conSonidos && (escena.shock || escena.chispas) && (
              <Sequence from={escena.shock ? Math.max(0, Math.round((durSeg - (escena.pausaAntes ?? 0)) * 0.55 * FPS + pausaF)) : pausaF}>
                <Audio src={staticFile('sfx/pop.wav')} volume={0.36} />
              </Sequence>
            )}
          </Sequence>
        );
      })}

      {/* Pistas de risas de público estilo sitcom con fade-in/out natural */}
      {risas.map((r) => (
        <Sequence key={r.key} from={r.startF} durationInFrames={r.durRisaF}>
          <Audio
            src={staticFile(r.src)}
            volume={(f) =>
              interpolate(f, [0, 6, Math.max(8, r.durRisaF - 22), r.durRisaF], [0, r.volMax, r.volMax * 0.85, 0], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              })
            }
          />
        </Sequence>
      ))}

      <div
        style={{
          position: 'absolute',
          top: 52,
          left: 56,
          right: 56,
          height: 6,
          borderRadius: 999,
          background: 'rgba(255,255,255,0.18)',
          overflow: 'hidden',
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${(clamp01(frame / Math.max(1, durationInFrames)) * 100).toFixed(2)}%`,
            background: 'linear-gradient(90deg, #B79CFF, #7FD1B9)',
            borderRadius: 999,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};

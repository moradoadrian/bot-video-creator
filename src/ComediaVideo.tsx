import '@fontsource/bricolage-grotesque/800.css';
import '@fontsource/jetbrains-mono/700.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import { useAudioData, visualizeAudio } from '@remotion/media-utils';
import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { FPS, framesPorBloque } from './FiestaVideo';
import { agruparPalabras, indiceActual } from './subtitulos';
import { ComediaProps, EscenaComedia, InsertoComedia, Palabra, PersonajeComedia, PlanoComedia, PoseComedia } from './types';

const FUENTE_SUB = '"Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
const FUENTE_TAG = '"Plus Jakarta Sans", sans-serif';
const FUENTE_MONO = '"JetBrains Mono", monospace';

type PoseBase = 'base' | 'junior-habla' | 'junior-dedos' | 'pm-habla-1' | 'pm-habla-2' | 'senior-habla';
type Visema = 'cerrada' | 'abierta' | 'redonda';
type Camara = { x: number; y: number; zoom: number };
type OjoSpec = { cx: number; cy: number; rx: number; ry: number };
type CaraSpec = {
  nombre: string;
  color: string;
  piel: string;
  boca: { cx: number; cy: number; rx: number; ry: number };
  ojos: [OjoSpec, OjoSpec];
  imgAbierta: PoseBase;
  imgRedonda?: PoseBase;
  poseDefault: PoseBase;
};

/** Coordenadas calibradas sobre las imágenes 756×1344 de public/comedia/demo/. */
const CARAS: Record<PersonajeComedia, CaraSpec> = {
  junior: {
    nombre: 'LEO · JUNIOR',
    color: '#B79CFF',
    piel: '#DFA273',
    boca: { cx: 26.2, cy: 51.3, rx: 4.4, ry: 2.0 },
    ojos: [
      { cx: 22.1, cy: 47.7, rx: 2.45, ry: 1.38 },
      { cx: 28.9, cy: 47.2, rx: 2.25, ry: 1.38 },
    ],
    imgAbierta: 'junior-habla',
    imgRedonda: 'junior-dedos',
    poseDefault: 'junior-habla',
  },
  pm: {
    nombre: 'CARLOS · PM',
    color: '#6CC4FF',
    piel: '#F8C39B',
    boca: { cx: 51.5, cy: 40.3, rx: 4.1, ry: 1.95 },
    ojos: [
      { cx: 47.7, cy: 36.2, rx: 2.15, ry: 1.28 },
      { cx: 53.9, cy: 36.2, rx: 2.25, ry: 1.28 },
    ],
    imgAbierta: 'pm-habla-1',
    poseDefault: 'pm-habla-1',
  },
  senior: {
    nombre: 'DON RAFA · SENIOR',
    color: '#7FD1B9',
    piel: '#DBA684',
    boca: { cx: 76.2, cy: 52.3, rx: 4.6, ry: 2.0 },
    ojos: [
      { cx: 73.6, cy: 48.0, rx: 1.85, ry: 0.65 },
      { cx: 80.4, cy: 48.3, rx: 2.1, ry: 0.68 },
    ],
    imgAbierta: 'senior-habla',
    poseDefault: 'senior-habla',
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

const PLANOS_CAMARA: Record<Exclude<PlanoComedia, 'inserto'>, { inicio: Camara; fin: Camara; punch?: boolean }> = {
  general: { inicio: { x: 50, y: 50, zoom: 1.0 }, fin: { x: 50.8, y: 50, zoom: 1.06 } },
  'punch-junior': { inicio: { x: 50, y: 50, zoom: 1.0 }, fin: { x: 30, y: 52, zoom: 1.38 }, punch: true },
  'dos-izq': { inicio: { x: 39, y: 45.5, zoom: 1.48 }, fin: { x: 40, y: 44.8, zoom: 1.54 } },
  'dos-der': { inicio: { x: 64, y: 46, zoom: 1.48 }, fin: { x: 65, y: 45.5, zoom: 1.54 } },
  'close-junior': { inicio: { x: 25, y: 51, zoom: 1.72 }, fin: { x: 25.5, y: 50.4, zoom: 1.82 } },
  'close-pm': { inicio: { x: 51.5, y: 41.5, zoom: 1.76 }, fin: { x: 51.5, y: 41, zoom: 1.86 } },
  'close-senior': { inicio: { x: 78, y: 53, zoom: 1.78 }, fin: { x: 77.5, y: 52, zoom: 1.94 } },
};

const POSE_A_BASE: Record<PoseComedia, PoseBase> = {
  panico: 'base',
  habla: 'junior-habla',
  dedos: 'junior-dedos',
  tablet: 'pm-habla-1',
  senala: 'pm-habla-2',
  cafe: 'senior-habla',
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);

/** Resuelve la imagen corporal a partir de la pose pedida y el hablante. */
const resolverPose = (hablante: PersonajeComedia, pose?: PoseComedia): PoseBase => {
  if (!pose) return CARAS[hablante].poseDefault;
  return POSE_A_BASE[pose] ?? CARAS[hablante].poseDefault;
};

/** Divide un texto largo en subtítulos cortos (4 a 7 palabras) cuando no hay tiempos por palabra. */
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

/** Visema labial en "twos" (15 cambios/s máx): usa volumen real del audio si existe, o cadencia silábica del texto. */
const visemaActual = (texto: string, progreso: number, frame: number, volumen?: number): Visema => {
  if (volumen !== undefined) {
    if (volumen < 0.07) return 'cerrada';
    const paso = Math.floor(frame / 2);
    const limpio = texto.toLowerCase();
    const idx = limpio.length ? Math.min(limpio.length - 1, Math.floor(clamp01(progreso) * limpio.length)) : 0;
    const ch = limpio[idx] ?? '';
    if (/[oóuú]/.test(ch) || (volumen < 0.24 && paso % 2 === 0)) return 'redonda';
    return 'abierta';
  }
  const limpio = texto.toLowerCase();
  if (!limpio.length || progreso <= 0.02 || progreso >= 0.96) return 'cerrada';
  const paso = Math.floor(frame / 2);
  const idx = Math.min(limpio.length - 1, Math.floor(progreso * limpio.length));
  const ch = limpio[idx];
  if (/[\s.,…¡!¿?:;-]/.test(ch)) return 'cerrada';
  if (/[oóuú]/.test(ch)) return 'redonda';
  if (/[aáeéií]/.test(ch)) return paso % 5 === 0 ? 'cerrada' : 'abierta';
  const mod = (paso + idx) % 4;
  return mod === 0 ? 'cerrada' : mod === 2 ? 'redonda' : 'abierta';
};

/** Parpadeo orgánico por personaje. */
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
      {/* Sombra sutil sobre la tela */}
      <g transform="translate(0.14, 0.14)" opacity={0.45}>
        <polyline points="-2.1,-0.9 -3.3,0 -2.1,0.9" fill="none" stroke="#181312" strokeWidth={0.55} strokeLinecap="round" strokeLinejoin="round" />
        <line x1={-0.7} y1={1.1} x2={0.7} y2={-1.1} stroke="#181312" strokeWidth={0.55} strokeLinecap="round" />
        <polyline points="2.1,-0.9 3.3,0 2.1,0.9" fill="none" stroke="#181312" strokeWidth={0.55} strokeLinecap="round" strokeLinejoin="round" />
      </g>
      {/* Contorno negro grueso estilo caricatura */}
      <polyline points="-2.1,-0.9 -3.3,0 -2.1,0.9" fill="none" stroke="#181312" strokeWidth={0.62} strokeLinecap="round" strokeLinejoin="round" />
      <line x1={-0.7} y1={1.1} x2={0.7} y2={-1.1} stroke="#181312" strokeWidth={0.62} strokeLinecap="round" />
      <polyline points="2.1,-0.9 3.3,0 2.1,0.9" fill="none" stroke="#181312" strokeWidth={0.62} strokeLinecap="round" strokeLinejoin="round" />
      {/* Relleno blanco lavanda */}
      <polyline points="-2.1,-0.9 -3.3,0 -2.1,0.9" fill="none" stroke="#F4F1FF" strokeWidth={0.34} strokeLinecap="round" strokeLinejoin="round" />
      <line x1={-0.7} y1={1.1} x2={0.7} y2={-1.1} stroke="#7FD1B9" strokeWidth={0.34} strokeLinecap="round" />
      <polyline points="2.1,-0.9 3.3,0 2.1,0.9" fill="none" stroke="#F4F1FF" strokeWidth={0.34} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  </svg>
);

const Parpados: React.FC<{ id: PersonajeComedia; cierre: number }> = ({ id, cierre }) => {
  if (cierre <= 0.02) return null;
  const spec = CARAS[id];
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
      {spec.ojos.map((ojo, i) => {
        const clipId = `ojo-cv-${id}-${i}`;
        const altoTotal = ojo.ry * 2.15;
        const yTop = ojo.cy - ojo.ry * 1.08;
        const yBorde = yTop + altoTotal * cierre;
        return (
          <g key={i}>
            <defs>
              <clipPath id={clipId}>
                <ellipse cx={ojo.cx} cy={ojo.cy} rx={ojo.rx * 1.06} ry={ojo.ry * 1.06} />
              </clipPath>
            </defs>
            <g clipPath={`url(#${clipId})`}>
              <rect x={ojo.cx - ojo.rx * 1.2} y={yTop} width={ojo.rx * 2.4} height={altoTotal * cierre} fill={spec.piel} />
              <line x1={ojo.cx - ojo.rx * 1.15} y1={yBorde} x2={ojo.cx + ojo.rx * 1.15} y2={yBorde} stroke="#181312" strokeWidth={0.28} strokeLinecap="round" />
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

const GotaSudor: React.FC<{ local: number }> = ({ local }) => {
  const ciclo = (local * 0.55) % 1;
  const op = ciclo < 0.15 ? ciclo / 0.15 : ciclo > 0.8 ? (1 - ciclo) / 0.2 : 1;
  const dy = ciclo * 2.4;
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
      <g transform={`translate(17.9, ${44.5 + dy})`} opacity={op * 0.95}>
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

const LineasShock: React.FC<{ local: number; desde: number; fps: number }> = ({ local, desde, fps }) => {
  const dt = local - desde;
  if (dt < 0) return null;
  const s = spring({ frame: dt * fps, fps, config: { damping: 10, stiffness: 260 } });
  const op = dt > 1.15 ? Math.max(0, 1 - (dt - 1.15) / 0.35) : Math.min(1, s * 1.4);
  const marcas = [
    { x: 24, y: 39.2 },
    { x: 51.5, y: 28.0 },
  ];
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

/** Lee el volumen real del archivo MP3 de este bloque para el lip-sync (si hay audio). */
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
    const bandas = visualizeAudio({ fps, frame: fAudio, audioData: datos, numberOfSamples: 16 });
    const graves = bandas.slice(0, 6).reduce((a, b) => a + b, 0) / 6;
    volumen = Math.min(1, graves * 3.6);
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

/** Plano inserto: monitor + teclado RGB con sacudida, pulso rojo y pantalla personalizable por episodio. */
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

        {/* Si el guion trae un error/comando propio para este episodio, se pinta sobre el monitor con la misma inclinación */}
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
              <div style={{ fontFamily: FUENTE_SUB, fontWeight: 800, fontSize: 94, lineHeight: 0.96, color: '#FF4655', letterSpacing: '-0.02em' }}>
                {inserto.titulo}
              </div>
              {inserto.subtitulo && (
                <div style={{ fontFamily: FUENTE_SUB, fontWeight: 800, fontSize: 46, color: '#FF7A85', marginTop: 8, letterSpacing: '0.03em' }}>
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
                <div style={{ fontFamily: FUENTE_MONO, fontWeight: 700, fontSize: 34, color: '#F4F1FF', whiteSpace: 'nowrap', overflow: 'hidden' }}>
                  <span>$ {inserto.comando}</span>
                  <span style={{ display: 'inline-block', width: 16, height: 32, marginLeft: 8, verticalAlign: 'middle', background: cursorOn ? '#F4F1FF' : 'transparent' }} />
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

/** Escena de oficina conducida por el guion y el audio/subtítulos reales. */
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

  // Subtítulo activo (usa tiempos reales de ElevenLabs si existen; si no, divide proporcionalmente)
  let textoSub = '';
  let localLinea = 0;
  let progPalabra = 0;
  if (local >= pausa) {
    if (palabras?.length) {
      const grupos = agruparPalabras(palabras, 5);
      const idx = indiceActual(palabras, (p) => p.inicio, localHabla);
      let acc = 0;
      const g = grupos.find((gr) => {
        const fin = acc + gr.length;
        const ok = idx >= acc && idx < fin;
        acc = fin;
        return ok;
      }) ?? grupos[grupos.length - 1];
      if (g?.length) {
        textoSub = g.map((p) => p.texto).join(' ');
        localLinea = Math.max(0, localHabla - g[0].inicio);
        const pal = palabras[idx];
        progPalabra = pal ? clamp01((localHabla - pal.inicio) / Math.max(0.08, pal.fin - pal.inicio)) : 0;
      }
    } else {
      const chunks = dividirSubtitulos(escena.narracion, durHabla);
      const ch = chunks.find((c) => localHabla >= c.desde && localHabla <= c.hasta) ?? chunks[chunks.length - 1];
      if (ch) {
        textoSub = ch.texto;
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

  const camSpec = PLANOS_CAMARA[escena.plano] ?? PLANOS_CAMARA.general;
  let pCam = clamp01(local / Math.max(0.1, dur));
  if (camSpec.punch) {
    pCam = local < 0.5 ? 0 : spring({ frame: (local - 0.5) * fps, fps, config: { damping: 14, stiffness: 110 } });
  } else {
    pCam = easeInOut(pCam);
  }
  const camX = camSpec.inicio.x + (camSpec.fin.x - camSpec.inicio.x) * pCam;
  const camY = camSpec.inicio.y + (camSpec.fin.y - camSpec.inicio.y) * pCam;
  const zoom = camSpec.inicio.zoom + (camSpec.fin.zoom - camSpec.inicio.zoom) * pCam;

  const driftX = Math.sin(tGlobal * 1.1) * 2.4;
  const driftY = Math.cos(tGlobal * 0.85) * 1.9;

  // Pose corporal: durante pausaAntes queda en base (calma/silencio); luego cambia a pose / pose2
  const poseInicio = resolverPose(escena.hablante, escena.pose);
  const poseActiva: PoseBase =
    local < pausa
      ? 'base'
      : escena.pose2 && localHabla >= durHabla * 0.48
        ? resolverPose(escena.hablante, escena.pose2)
        : poseInicio;

  const specHablante = CARAS[escena.hablante];
  const hablando = local >= pausa && Boolean(textoSub);
  let imgBoca: PoseBase | null = null;
  if (hablando) {
    const palabraTexto = palabras?.length ? (palabras[indiceActual(palabras, (p) => p.inicio, localHabla)]?.texto ?? textoSub) : textoSub;
    const vis = visemaActual(palabraTexto, progPalabra, frame, volumen);
    if (vis === 'cerrada') imgBoca = 'base';
    else if (vis === 'redonda' && specHablante.imgRedonda) imgBoca = specHablante.imgRedonda;
    else imgBoca = specHablante.imgAbierta;
  }

  const forzarBlink = pausa >= 0.45 ? tGlobalInicio + pausa * 0.45 : undefined;
  const blinkJunior = nivelParpadeo(tGlobal, 3.4, 0.4, forzarBlink);
  const blinkPm = nivelParpadeo(tGlobal, 4.1, 1.8, forzarBlink ? forzarBlink + 0.08 : undefined);
  const blinkSenior = nivelParpadeo(tGlobal, 4.9, 2.6, forzarBlink ? forzarBlink + 0.16 : undefined);

  const minCX = 50 / zoom;
  const maxCX = 100 - minCX;
  const minCY = 50 / zoom;
  const maxCY = 100 - minCY;
  const cx = Math.max(minCX, Math.min(maxCX, camX));
  const cy = Math.max(minCY, Math.min(maxCY, camY));
  const tx = (50 - cx) * zoom;
  const ty = (50 - cy) * zoom;

  const shockDesde = escena.shock ? pausa + durHabla * 0.55 : undefined;

  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#1A1416' }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          transform: `translate(${(tx * 10.8 + driftX).toFixed(2)}px, ${(ty * 19.2 + driftY).toFixed(2)}px) scale(${zoom.toFixed(4)})`,
          transformOrigin: '50% 50%',
        }}
      >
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

        {/* Logotipo </> en la sudadera morada de Leo */}
        <LogoSudadera />

        {/* Lip-sync real con bocas dibujadas en el mismo trazo y piel */}
        {imgBoca && imgBoca !== poseActiva && (
          <Img
            src={staticFile(IMG[imgBoca])}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              clipPath: `ellipse(${specHablante.boca.rx}% ${specHablante.boca.ry}% at ${specHablante.boca.cx}% ${specHablante.boca.cy}%)`,
            }}
          />
        )}

        <Parpados id="junior" cierre={blinkJunior} />
        <Parpados id="pm" cierre={blinkPm} />
        <Parpados id="senior" cierre={blinkSenior} />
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

        {escena.sudor && <GotaSudor local={local} />}
        {shockDesde !== undefined && <LineasShock local={local} desde={shockDesde} fps={fps} />}
      </div>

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

/** Cierre animado con anillo circuito neón y los 3 personajes exactos (con </> en la sudadera de Leo). */
const CierreComedia: React.FC<{ titulo: string; handle: string; cta: string }> = ({ titulo, handle, cta }) => {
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
          {/* Contenedor 9:16 exacto para que el logo </> de Leo quede alineado al píxel también en el cierre */}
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

  // Duración por bloque: incluye pausaAntes si la escena pide silencio cómico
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
              <CierreComedia titulo={guion.cierre.titulo || '¡SÍGUENOS!'} handle={marca.handle} cta={marca.ctaSecundario} />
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
            {conSonidos && escena.shock && (
              <Sequence from={Math.max(0, Math.round((durSeg - (escena.pausaAntes ?? 0)) * 0.55 * FPS + pausaF))}>
                <Audio src={staticFile('sfx/pop.wav')} volume={0.4} />
              </Sequence>
            )}
          </Sequence>
        );
      })}

      {/* Barra de progreso discreta arriba */}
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

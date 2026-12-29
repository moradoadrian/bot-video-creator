import '@fontsource/bricolage-grotesque/800.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import React from 'react';
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { LogoSudadera } from './ComediaVideo';

export const FPS_COMEDIA = 30;
export const DURACION_COMEDIA_DEMO = Math.round(23 * FPS_COMEDIA);

const FUENTE_SUB = '"Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
const FUENTE_TAG = '"Plus Jakarta Sans", sans-serif';

type PersonajeId = 'junior' | 'pm' | 'senior';
type PoseBase = 'base' | 'junior-habla' | 'junior-dedos' | 'pm-habla-1' | 'pm-habla-2' | 'senior-habla';
type Visema = 'cerrada' | 'abierta' | 'redonda';

type OjoSpec = { cx: number; cy: number; rx: number; ry: number };
type CaraSpec = {
  nombre: string;
  color: string;
  piel: string;
  boca: { cx: number; cy: number; rx: number; ry: number };
  ojos: [OjoSpec, OjoSpec];
  imgAbierta: PoseBase;
  imgRedonda?: PoseBase;
};

/** Coordenadas calibradas en porcentaje exacto sobre las imágenes 756×1344 de public/comedia/demo/. */
const CARAS: Record<PersonajeId, CaraSpec> = {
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

type Camara = { x: number; y: number; zoom: number };

type Plano = {
  desde: number;
  hasta: number;
  tipo: 'oficina' | 'insert' | 'outro';
  camInicio: Camara;
  camFin: Camara;
  /** Curva de movimiento de cámara: 'corte' queda fija con deriva sutil, 'empuje' acerca suavemente, 'punch' salta rápido al inicio. */
  movimiento?: 'suave' | 'punch';
  hablante?: PersonajeId;
  /** Pose principal del plano (y pose secundaria opcional a partir de cierto segundo del plano). */
  pose?: PoseBase;
  pose2?: { desdeLocal: number; pose: PoseBase };
  /** Momento local donde empieza a hablar (útil para silencios cómicos antes del remate). */
  hablaDesdeLocal?: number;
  /** Subtítulos dentro del plano. */
  lineas?: { desdeLocal: number; hastaLocal: number; texto: string }[];
  sudor?: boolean;
  shockDesdeLocal?: number;
};

const PLANOS: Plano[] = [
  // 1. Plano general → punch-in rápido a Leo en pánico
  {
    desde: 0,
    hasta: 3.3,
    tipo: 'oficina',
    camInicio: { x: 50, y: 50, zoom: 1.0 },
    camFin: { x: 30, y: 52, zoom: 1.38 },
    movimiento: 'punch',
    hablante: 'junior',
    pose: 'junior-habla',
    hablaDesdeLocal: 0.25,
    sudor: true,
    lineas: [
      { desdeLocal: 0.25, hastaLocal: 1.75, texto: '¡Jefe, se cayó producción!' },
      { desdeLocal: 1.75, hastaLocal: 3.25, texto: '¡Y juro que no toqué nada!' },
    ],
  },
  // 2. Corte seco a 2-shot: Carlos (PM) señalando tablet → señalando a Leo
  {
    desde: 3.3,
    hasta: 6.6,
    tipo: 'oficina',
    camInicio: { x: 39, y: 45, zoom: 1.48 },
    camFin: { x: 40, y: 44.5, zoom: 1.54 },
    movimiento: 'suave',
    hablante: 'pm',
    pose: 'pm-habla-1',
    pose2: { desdeLocal: 1.55, pose: 'pm-habla-2' },
    hablaDesdeLocal: 0.12,
    lineas: [
      { desdeLocal: 0.12, hastaLocal: 1.55, texto: 'Leo, el log dice que hiciste' },
      { desdeLocal: 1.55, hastaLocal: 3.22, texto: 'un push hace dos minutos.' },
    ],
  },
  // 3. Corte seco a close-up de Leo contando con los dedos
  {
    desde: 6.6,
    hasta: 10.6,
    tipo: 'oficina',
    camInicio: { x: 25, y: 51, zoom: 1.72 },
    camFin: { x: 25.5, y: 50.5, zoom: 1.82 },
    movimiento: 'suave',
    hablante: 'junior',
    pose: 'junior-dedos',
    hablaDesdeLocal: 0.1,
    sudor: true,
    lineas: [
      { desdeLocal: 0.1, hastaLocal: 2.1, texto: 'Solo borré unas tablas viejas, reinicié Redis…' },
      { desdeLocal: 2.1, hastaLocal: 3.9, texto: '…y forcé un pequeño deploy rápido.' },
    ],
  },
  // 4. Plano inserto dramático: pantalla 500 ERROR + teclado RGB
  {
    desde: 10.6,
    hasta: 13.4,
    tipo: 'insert',
    camInicio: { x: 50, y: 48, zoom: 1.12 },
    camFin: { x: 50, y: 50, zoom: 1.02 },
    movimiento: 'suave',
    hablante: 'junior',
    lineas: [{ desdeLocal: 0.3, hastaLocal: 2.7, texto: '¡Pero en mi compu sí jalaba!' }],
  },
  // 5. Corte seco a Don Rafa (Senior) imperturbable con acercamiento lento
  {
    desde: 13.4,
    hasta: 17.4,
    tipo: 'oficina',
    camInicio: { x: 78, y: 53, zoom: 1.78 },
    camFin: { x: 77.5, y: 52, zoom: 1.94 },
    movimiento: 'suave',
    hablante: 'senior',
    pose: 'senior-habla',
    hablaDesdeLocal: 0.2,
    lineas: [
      { desdeLocal: 0.2, hastaLocal: 2.25, texto: 'Tranquilo… ese servidor era el de pruebas.' },
      { desdeLocal: 2.25, hastaLocal: 3.9, texto: 'Producción se cayó sola.' },
    ],
  },
  // 6. Plano general de remate cómico: silencio incómodo + punchline de Don Rafa
  {
    desde: 17.4,
    hasta: 20.4,
    tipo: 'oficina',
    camInicio: { x: 50, y: 50, zoom: 1.0 },
    camFin: { x: 51, y: 50, zoom: 1.07 },
    movimiento: 'suave',
    hablante: 'senior',
    pose: 'base',
    pose2: { desdeLocal: 0.78, pose: 'senior-habla' },
    hablaDesdeLocal: 0.78,
    shockDesdeLocal: 1.75,
    lineas: [
      { desdeLocal: 0.8, hastaLocal: 1.75, texto: 'Ah no, espera…' },
      { desdeLocal: 1.75, hastaLocal: 2.95, texto: 'sí era producción.' },
    ],
  },
  // 7. Outro de marca con emblema del elenco
  {
    desde: 20.4,
    hasta: 23.0,
    tipo: 'outro',
    camInicio: { x: 50, y: 50, zoom: 1.0 },
    camFin: { x: 50, y: 50, zoom: 1.0 },
  },
];

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);

/**
 * Lip-sync en "twos" estilo caricatura 2D: lee la letra actual del subtítulo para elegir
 * entre boca cerrada (consonantes/pausas), redonda (o/u) o abierta (a/e/i), con cadencia natural.
 */
const visemaParaTexto = (texto: string, progreso: number, frame: number): Visema => {
  const limpio = texto.toLowerCase();
  if (!limpio.length || progreso <= 0.02 || progreso >= 0.96) return 'cerrada';
  // Cuantizar a "twos" (15 cambios/seg máx) como animación 2D tradicional
  const paso = Math.floor(frame / 2);
  const idx = Math.min(limpio.length - 1, Math.floor(progreso * limpio.length));
  const ch = limpio[idx];
  if (/[\s.,…¡!¿?:;-]/.test(ch)) return 'cerrada';
  if (/[oóuú]/.test(ch)) return 'redonda';
  if (/[aáeéií]/.test(ch)) return paso % 5 === 0 ? 'cerrada' : 'abierta';
  // Consonantes: alterna rápido entre semicerrada y abierta para dar sensación silábica
  const mod = (paso + idx) % 4;
  if (mod === 0) return 'cerrada';
  if (mod === 2) return 'redonda';
  return 'abierta';
};

/** Parpadeo orgánico por personaje (cada 2.9–4.3 s; 2f cierre, 2f cerrado, 2f apertura). */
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

/** Capa de párpados en SVG con el tono de piel exacto y línea de pestaña estilo caricatura. */
const Parpados: React.FC<{ id: PersonajeId; cierre: number }> = ({ id, cierre }) => {
  if (cierre <= 0.02) return null;
  const spec = CARAS[id];
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
      {spec.ojos.map((ojo, i) => {
        const clipId = `ojo-${id}-${i}`;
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
              <line
                x1={ojo.cx - ojo.rx * 1.15}
                y1={yBorde}
                x2={ojo.cx + ojo.rx * 1.15}
                y2={yBorde}
                stroke="#181312"
                strokeWidth={0.28}
                strokeLinecap="round"
              />
            </g>
          </g>
        );
      })}
    </svg>
  );
};

/** Vapor sutil saliendo de la taza de café de Don Rafa (da vida al plano sin distraer). */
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

/** Gota de sudor estilo caricatura cayendo en la sien de Leo cuando entra en pánico. */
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

/** Líneas cómicas de shock al soltar Don Rafa el remate ("sí era producción"). */
const LineasShock: React.FC<{ local: number; desde: number; fps: number }> = ({ local, desde, fps }) => {
  const dt = local - desde;
  if (dt < 0) return null;
  const s = spring({ frame: dt * fps, fps, config: { damping: 10, stiffness: 260 } });
  const op = dt > 1.1 ? Math.max(0, 1 - (dt - 1.1) / 0.35) : Math.min(1, s * 1.4);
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
            const r1 = 1.1;
            const r2 = 2.6;
            return (
              <line
                key={k}
                x1={Math.cos(rad) * r1}
                y1={Math.sin(rad) * r1}
                x2={Math.cos(rad) * r2}
                y2={Math.sin(rad) * r2}
                stroke="#FFD84D"
                strokeWidth={0.45}
                strokeLinecap="round"
              />
            );
          })}
          {[-42, 0, 42].map((ang, k) => {
            const rad = ((ang - 90) * Math.PI) / 180;
            const r1 = 1.1;
            const r2 = 2.6;
            return (
              <line
                key={`b-${k}`}
                x1={Math.cos(rad) * r1}
                y1={Math.sin(rad) * r1}
                x2={Math.cos(rad) * r2}
                y2={Math.sin(rad) * r2}
                stroke="#181312"
                strokeWidth={0.18}
                strokeLinecap="round"
              />
            );
          })}
        </g>
      ))}
    </svg>
  );
};

/** Escena de oficina con cámara de sitcom, poses bloqueadas, lip-sync por visema y parpadeo natural. */
const EscenaOficina: React.FC<{ plano: Plano; local: number; dur: number; tGlobal: number; frame: number; fps: number }> = ({
  plano,
  local,
  dur,
  tGlobal,
  frame,
  fps,
}) => {
  // Movimiento de cámara
  let pCam = clamp01(local / Math.max(0.1, dur));
  if (plano.movimiento === 'punch') {
    // Establece plano general 0.55s y luego hace punch-in snappy
    pCam = local < 0.55 ? 0 : spring({ frame: (local - 0.55) * fps, fps, config: { damping: 14, stiffness: 110 } });
  } else {
    pCam = easeInOut(pCam);
  }
  const camX = plano.camInicio.x + (plano.camFin.x - plano.camInicio.x) * pCam;
  const camY = plano.camInicio.y + (plano.camFin.y - plano.camInicio.y) * pCam;
  const zoom = plano.camInicio.zoom + (plano.camFin.zoom - plano.camInicio.zoom) * pCam;

  // Deriva orgánica sutil (nunca se siente foto muerta)
  const driftX = Math.sin(tGlobal * 1.1) * 2.5;
  const driftY = Math.cos(tGlobal * 0.85) * 2.0;

  // Pose corporal activa (cambia en el segundo indicado si hay pose2)
  const poseActiva: PoseBase =
    plano.pose2 && local >= plano.pose2.desdeLocal ? plano.pose2.pose : (plano.pose ?? 'base');

  // Línea de diálogo activa en este instante
  const lineaActiva = plano.lineas?.find((l) => local >= l.desdeLocal && local <= l.hastaLocal);
  const hablando =
    Boolean(plano.hablante && lineaActiva) && (plano.hablaDesdeLocal === undefined || local >= plano.hablaDesdeLocal);

  // Visema labial según el texto que se está diciendo
  let imgBoca: PoseBase | null = null;
  if (hablando && plano.hablante && lineaActiva) {
    const spec = CARAS[plano.hablante];
    const prog = (local - lineaActiva.desdeLocal) / Math.max(0.1, lineaActiva.hastaLocal - lineaActiva.desdeLocal);
    const vis = visemaParaTexto(lineaActiva.texto, prog, frame);
    if (vis === 'cerrada') imgBoca = 'base';
    else if (vis === 'redonda' && spec.imgRedonda) imgBoca = spec.imgRedonda;
    else imgBoca = spec.imgAbierta;
  }

  // En el plano 6 (silencio incómodo), forzamos un parpadeo coordinado antes del remate
  const forzarParpadeo = plano.desde === 17.4 ? 17.75 : undefined;
  const blinkJunior = nivelParpadeo(tGlobal, 3.4, 0.4, forzarParpadeo);
  const blinkPm = nivelParpadeo(tGlobal, 4.1, 1.8, forzarParpadeo ? forzarParpadeo + 0.08 : undefined);
  const blinkSenior = nivelParpadeo(tGlobal, 4.9, 2.6, forzarParpadeo ? forzarParpadeo + 0.16 : undefined);

  // Encuadre seguro: nunca deja bordes negros al hacer zoom/paneo
  const minCenterX = 50 / zoom;
  const maxCenterX = 100 - minCenterX;
  const minCenterY = 50 / zoom;
  const maxCenterY = 100 - minCenterY;
  const cx = Math.max(minCenterX, Math.min(maxCenterX, camX));
  const cy = Math.max(minCenterY, Math.min(maxCenterY, camY));
  const tx = (50 - cx) * zoom;
  const ty = (50 - cy) * zoom;

  const specHablante = plano.hablante ? CARAS[plano.hablante] : null;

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
        {/* Capa 1: Base actualizada con el nuevo Don Rafa + overlay recortado a izquierda cuando actúan Leo o Carlos */}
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

        {/* Capa 1b: Logo </> en la sudadera morada de Leo */}
        <LogoSudadera />

        {/* Capa 2: Lip-sync con bocas reales dibujadas en el mismo trazo y piel (clip elíptico exacto) */}
        {imgBoca && imgBoca !== poseActiva && specHablante && (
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

        {/* Capa 3: Parpadeo independiente de los 3 personajes */}
        <Parpados id="junior" cierre={blinkJunior} />
        <Parpados id="pm" cierre={blinkPm} />
        <Parpados id="senior" cierre={blinkSenior} />

        {/* Capa 4: Vida ambiental sutil (vapor de café + brillo RGB del teclado) */}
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

        {/* Capa 5: FX cómicos (gota de sudor en Leo / líneas de shock en el remate) */}
        {plano.sudor && <GotaSudor local={local} />}
        {plano.shockDesdeLocal !== undefined && <LineasShock local={local} desde={plano.shockDesdeLocal} fps={fps} />}
      </div>
    </AbsoluteFill>
  );
};

/** Plano inserto dramático: 500 ERROR / PRODUCTION DOWN con sacudida de impacto, parpadeo de alarma y cursor. */
const EscenaInsert: React.FC<{ plano: Plano; local: number; dur: number; frame: number }> = ({ plano, local, dur, frame }) => {
  const p = easeInOut(clamp01(local / Math.max(0.1, dur)));
  const zoom = plano.camInicio.zoom + (plano.camFin.zoom - plano.camInicio.zoom) * p;
  // Micro-sacudida al entrar el corte dramático (primeros 0.35s)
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
        {/* Pulso de alarma roja sobre la pantalla */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: `radial-gradient(ellipse 75% 45% at 50% 38%, rgba(255,40,60,${pulsoRojo.toFixed(3)}), transparent 75%)`,
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
        />
        {/* Parpadeo del cursor de la terminal */}
        {!cursorOn && (
          <div
            style={{
              position: 'absolute',
              left: '61.2%',
              top: '40.1%',
              width: '1.8%',
              height: '2.3%',
              background: '#17171D',
              transform: 'rotate(-14deg)',
            }}
          />
        )}
      </div>
    </AbsoluteFill>
  );
};

/** Cierre animado estilo sitcom dev: anillo circuito neón animado con el elenco exacto + ¡SÍGUENOS! @devmorado. */
const EscenaOutro: React.FC<{ local: number; fps: number }> = ({ local, fps }) => {
  const sBadge = spring({ frame: local * fps, fps, config: { damping: 13, stiffness: 150 } });
  const sTexto = spring({ frame: Math.max(0, (local - 0.25) * fps), fps, config: { damping: 14, stiffness: 170 } });
  const flota = Math.sin(local * 2.6) * 8;
  const pulso = 0.5 + 0.5 * Math.sin(local * 5);
  const giro = local * 10;

  return (
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 38%, #1D1642 0%, #090814 75%)', overflow: 'hidden' }}>
      {/* Resplandor neón detrás del emblema */}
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

      {/* Emblema circular con los 3 personajes exactos (incluyendo al nuevo Don Rafa) y anillo circuito animado */}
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
        {/* Retrato grupal circular recortado limpio sobre base.jpg */}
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
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: '50%',
              boxShadow: 'inset 0 0 46px rgba(9,8,20,0.58)',
              pointerEvents: 'none',
            }}
          />
        </div>

        {/* Anillo exterior circuito neón morado/menta con etiquetas </> y {} */}
        <svg viewBox="0 0 400 400" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}>
          <defs>
            <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#B79CFF" />
              <stop offset="50%" stopColor="#7FD1B9" />
              <stop offset="100%" stopColor="#B79CFF" />
            </linearGradient>
          </defs>
          <g transform={`rotate(${giro.toFixed(2)} 200 200)`}>
            <circle cx={200} cy={200} r={186} fill="none" stroke="url(#ringGrad)" strokeWidth={4.5} strokeDasharray="110 28 70 28" opacity={0.92} />
            <circle cx={200} cy={200} r={174} fill="none" stroke="#7FD1B9" strokeWidth={2.2} strokeDasharray="52 38" opacity={0.68} />
            {[0, 90, 180, 270].map((a) => {
              const rad = (a * Math.PI) / 180;
              return <circle key={a} cx={200 + Math.cos(rad) * 186} cy={200 + Math.sin(rad) * 186} r={5.5} fill="#090814" stroke="#7FD1B9" strokeWidth={2.6} />;
            })}
          </g>
          <circle cx={200} cy={200} r={168} fill="none" stroke="url(#ringGrad)" strokeWidth={5} />
          {/* Insignias </> y {} fijas en los 4 polos del anillo */}
          {[
            { x: 200, y: 15, label: '</>', color: '#7FD1B9' },
            { x: 200, y: 385, label: '</>', color: '#B79CFF' },
            { x: 16, y: 200, label: '{ }', color: '#B79CFF' },
            { x: 384, y: 200, label: '{ }', color: '#7FD1B9' },
          ].map((b, i) => (
            <g key={i} transform={`translate(${b.x}, ${b.y})`}>
              <rect x={-26} y={-14} width={52} height={28} rx={14} fill="#0D0B1E" stroke={b.color} strokeWidth={2.4} />
              <text
                x={0}
                y={5}
                textAnchor="middle"
                fill={b.color}
                fontSize={14}
                fontWeight={800}
                fontFamily={FUENTE_TAG}
              >
                {b.label}
              </text>
            </g>
          ))}
        </svg>
      </div>

      {/* Call to action animado */}
      <div
        style={{
          position: 'absolute',
          left: 60,
          right: 60,
          bottom: 245,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 22,
          opacity: Math.min(1, sTexto * 1.5),
          transform: `translateY(${((1 - sTexto) * 44).toFixed(1)}px) scale(${(0.92 + 0.08 * sTexto).toFixed(4)})`,
        }}
      >
        <div
          style={{
            fontFamily: FUENTE_SUB,
            fontWeight: 800,
            fontSize: 108,
            letterSpacing: '-0.02em',
            color: '#FFFFFF',
            lineHeight: 0.95,
            WebkitTextStroke: '14px #0B0A12',
            paintOrder: 'stroke fill',
            filter: `drop-shadow(0 12px 26px rgba(183,156,255,${(0.35 + 0.2 * pulso).toFixed(2)}))`,
          }}
        >
          ¡SÍGUENOS!
        </div>
        <div
          style={{
            fontFamily: FUENTE_SUB,
            fontWeight: 800,
            fontSize: 64,
            color: '#7FD1B9',
            WebkitTextStroke: '9px #0B0A12',
            paintOrder: 'stroke fill',
            letterSpacing: '-0.01em',
          }}
        >
          @devmorado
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
            letterSpacing: '0.03em',
          }}
        >
          Comedia dev · sin rollos
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Subtítulos estilo sitcom viral: blanco grueso con contorno negro + etiqueta discreta de quién habla. */
const SubtituloComedia: React.FC<{ texto: string; hablante?: PersonajeId; localLinea: number; fps: number }> = ({
  texto,
  hablante,
  localLinea,
  fps,
}) => {
  const s = spring({ frame: localLinea * fps, fps, config: { damping: 14, stiffness: 280 } });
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
          fontSize: 58,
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

export const ComediaDemo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const plano = PLANOS.find((p) => t >= p.desde && t < p.hasta) ?? PLANOS[PLANOS.length - 1];
  const local = Math.max(0, t - plano.desde);
  const dur = plano.hasta - plano.desde;
  const lineaActiva = plano.lineas?.find((l) => local >= l.desdeLocal && local <= l.hastaLocal);

  // Micro-flash de 2 frames al cortar al insert dramático o al outro
  const flashCorte = (plano.tipo === 'insert' || plano.tipo === 'outro') && local < 0.08 ? interpolate(local, [0, 0.08], [0.22, 0]) : 0;

  return (
    <AbsoluteFill style={{ background: '#090814' }}>
      {plano.tipo === 'oficina' && <EscenaOficina plano={plano} local={local} dur={dur} tGlobal={t} frame={frame} fps={fps} />}
      {plano.tipo === 'insert' && <EscenaInsert plano={plano} local={local} dur={dur} frame={frame} />}
      {plano.tipo === 'outro' && <EscenaOutro local={local} fps={fps} />}

      {/* Viñeta cinematográfica suave en escenas de oficina */}
      {plano.tipo === 'oficina' && (
        <AbsoluteFill
          style={{
            background: 'radial-gradient(ellipse 95% 88% at 50% 48%, transparent 64%, rgba(10,8,16,0.38) 100%)',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Subtítulo activo */}
      {lineaActiva && (
        <SubtituloComedia
          texto={lineaActiva.texto}
          hablante={plano.hablante}
          localLinea={local - lineaActiva.desdeLocal}
          fps={fps}
        />
      )}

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
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${(clamp01(t / 23) * 100).toFixed(2)}%`,
            background: 'linear-gradient(90deg, #B79CFF, #7FD1B9)',
            borderRadius: 999,
          }}
        />
      </div>

      {flashCorte > 0 && <AbsoluteFill style={{ background: '#FFFFFF', opacity: flashCorte, pointerEvents: 'none' }} />}
    </AbsoluteFill>
  );
};

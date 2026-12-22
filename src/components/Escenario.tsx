/**
 * Profundidad del canal de código: paneles con perspectiva que se inclinan cuando no están
 * en foco, una columna que sigue a la cámara del escenario y capas de parallax
 * (fondo cercano y primer plano) que se mueven a distinta velocidad que el contenido.
 */
import React from 'react';
import { AbsoluteFill, random, useCurrentFrame, useVideoConfig } from 'remotion';
import { Encuadre, VENTANA } from '../escenario';
import { MONO, TINTA } from '../temaCodigo';

export type VistaEscenario = {
  encuadre: Encuadre;
  /** 1 = de frente; 0 = inclinado y atenuado. */
  pesoEditor: number;
  pesoAbajo: number;
  /** Entrada de cada panel (0 → 1, con rebote). */
  entraEditor: number;
  entraAbajo: number;
  /** Si viaja, el panel fuera de foco casi no se ve: se puede inclinar más. */
  viaja: boolean;
};

/** Inclinación de un panel: de frente cuando está en foco, girado hacia atrás cuando no. lado = -1 izquierda, 1 derecha. */
export const panel3D = (peso: number, lado: number, entra: number, viajando: boolean): React.CSSProperties => {
  const fuera = 1 - peso;
  const fuerza = viajando ? 1.25 : 1;
  return {
    transform: `translateZ(${-fuera * 50 * fuerza - (1 - entra) * 260}px) rotateX(${fuera * 4 * fuerza + (1 - entra) * 32}deg) rotateY(${lado * fuera * 5 * fuerza + (1 - entra) * lado * -14}deg)`,
    opacity: (1 - fuera * (viajando ? 0.3 : 0.14)) * Math.min(1, entra * 1.6),
    transformOrigin: '50% 50%',
  };
};

/** La columna de paneles sigue a la cámara del escenario y da la perspectiva a sus hijos. */
export const columnaEscenario = (v?: VistaEscenario): React.CSSProperties =>
  v
    ? {
        transform: `translateY(${v.encuadre.dy}px) scale(${v.encuadre.escala})`,
        transformOrigin: `50% ${v.encuadre.origen}px`,
        perspective: 1600,
        perspectiveOrigin: `50% ${v.encuadre.origen - v.encuadre.dy}px`,
      }
    : {};

/** Cuando la cámara viaja, lo que sale de la ventana se desvanece en vez de tapar el título o el subtítulo. */
export const Ventana: React.FC<{ activa: boolean; children: React.ReactNode }> = ({ activa, children }) => {
  if (!activa) return <>{children}</>;
  const borde = 28;
  const mascara = `linear-gradient(to bottom, transparent 0px, transparent ${VENTANA.arriba - borde - 10}px, black ${VENTANA.arriba - 10}px, black ${VENTANA.abajo}px, transparent ${VENTANA.abajo + borde}px)`;
  return <AbsoluteFill style={{ maskImage: mascara, WebkitMaskImage: mascara }}>{children}</AbsoluteFill>;
};

export type MovimientoCamara = { x: number; y: number; escala: number; dy: number };

type MotivoDev = 'terminal' | 'codigo' | 'git' | 'llaves' | 'chip';

const FIGURAS_DEV: {
  tipo: MotivoDev;
  x: number;
  y: number;
  tam: number;
  blur: number;
  op: number;
  velRot: number;
}[] = [
  { tipo: 'codigo', x: 755, y: 365, tam: 195, blur: 0.9, op: 0.16, velRot: 2.2 },
  { tipo: 'terminal', x: 42, y: 515, tam: 210, blur: 1.0, op: 0.15, velRot: -1.8 },
  { tipo: 'git', x: 800, y: 970, tam: 185, blur: 1.1, op: 0.15, velRot: 2.4 },
  { tipo: 'llaves', x: 64, y: 1110, tam: 175, blur: 0.9, op: 0.16, velRot: -2.1 },
  { tipo: 'chip', x: 745, y: 1495, tam: 170, blur: 1.4, op: 0.13, velRot: 2.0 },
];

/** Ilustraciones vectoriales finas alusivas a programación (tarjetas IDE, terminal, git, llaves, chip). */
const MotivoProgramacion: React.FC<{ tipo: MotivoDev; color: string; colorSec: string }> = ({ tipo, color, colorSec }) => {
  if (tipo === 'terminal') {
    return (
      <svg width="100%" height="100%" viewBox="0 0 140 110" fill="none">
        <rect x={6} y={8} width={128} height={94} rx={16} fill={color} fillOpacity={0.07} stroke={color} strokeWidth={1.5} />
        <line x1={6} y1={32} x2={134} y2={32} stroke={TINTA} strokeOpacity={0.28} strokeWidth={1.2} />
        <circle cx={22} cy={20} r={3.2} fill="#FF7A8A" fillOpacity={0.85} />
        <circle cx={34} cy={20} r={3.2} fill="#FFB454" fillOpacity={0.85} />
        <circle cx={46} cy={20} r={3.2} fill="#7FD1B9" fillOpacity={0.85} />
        {/* Prompt >_ + líneas abstractas de código */}
        <path d="M22 50 L32 58 L22 66" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
        <line x1={40} y1={65} x2={68} y2={65} stroke={TINTA} strokeWidth={2.4} strokeLinecap="round" strokeOpacity={0.78} />
        <line x1={22} y1={82} x2={52} y2={82} stroke={colorSec} strokeWidth={2.2} strokeLinecap="round" strokeOpacity={0.75} />
        <line x1={60} y1={82} x2={104} y2={82} stroke={TINTA} strokeWidth={2.2} strokeLinecap="round" strokeOpacity={0.42} />
      </svg>
    );
  }
  if (tipo === 'codigo') {
    return (
      <svg width="100%" height="100%" viewBox="0 0 130 130" fill="none">
        {/* Badge estilizado </> con esquinas técnicas */}
        <rect x={12} y={18} width={106} height={94} rx={22} fill={color} fillOpacity={0.08} stroke={color} strokeWidth={1.5} />
        <path d="M46 47 L28 65 L46 83" stroke={color} strokeWidth={4.2} strokeLinecap="round" strokeLinejoin="round" />
        <path d="M84 47 L102 65 L84 83" stroke={color} strokeWidth={4.2} strokeLinecap="round" strokeLinejoin="round" />
        <line x1={71} y1={42} x2={59} y2={88} stroke={TINTA} strokeWidth={3.8} strokeLinecap="round" strokeOpacity={0.85} />
      </svg>
    );
  }
  if (tipo === 'git') {
    return (
      <svg width="100%" height="100%" viewBox="0 0 120 120" fill="none">
        {/* Grafo de ramas Git / Pull Request */}
        <rect x={10} y={10} width={100} height={100} rx={22} fill={color} fillOpacity={0.06} stroke={TINTA} strokeOpacity={0.28} strokeWidth={1.2} />
        <path d="M40 28 V92" stroke={TINTA} strokeWidth={2.4} strokeOpacity={0.68} strokeLinecap="round" />
        <path d="M40 42 C40 60, 80 54, 80 74 V86" stroke={color} strokeWidth={2.6} strokeLinecap="round" />
        <circle cx={40} cy={30} r={7.5} fill="#0E0C1E" stroke={TINTA} strokeWidth={2.4} />
        <circle cx={40} cy={90} r={7.5} fill="#0E0C1E" stroke={colorSec} strokeWidth={2.4} />
        <circle cx={80} cy={84} r={7.5} fill="#0E0C1E" stroke={color} strokeWidth={2.6} />
      </svg>
    );
  }
  if (tipo === 'llaves') {
    return (
      <svg width="100%" height="100%" viewBox="0 0 130 120" fill="none">
        {/* Bloque { ... } con líneas de sintaxis en su interior */}
        <text
          x={26}
          y={66}
          textAnchor="middle"
          dominantBaseline="central"
          fill={color}
          fontFamily={MONO}
          fontWeight={700}
          fontSize={64}
        >
          {'{'}
        </text>
        <text
          x={104}
          y={66}
          textAnchor="middle"
          dominantBaseline="central"
          fill={color}
          fontFamily={MONO}
          fontWeight={700}
          fontSize={64}
        >
          {'}'}
        </text>
        <line x1={46} y1={44} x2={82} y2={44} stroke={TINTA} strokeWidth={3.2} strokeLinecap="round" strokeOpacity={0.72} />
        <line x1={52} y1={60} x2={86} y2={60} stroke={colorSec} strokeWidth={3.2} strokeLinecap="round" strokeOpacity={0.85} />
        <line x1={46} y1={76} x2={74} y2={76} stroke={TINTA} strokeWidth={3.2} strokeLinecap="round" strokeOpacity={0.5} />
      </svg>
    );
  }
  return (
    <svg width="100%" height="100%" viewBox="0 0 120 120" fill="none">
      {/* Procesador / Chip de ingeniería con pines */}
      <rect x={30} y={30} width={60} height={60} rx={12} fill={color} fillOpacity={0.08} stroke={color} strokeWidth={1.6} />
      <rect x={44} y={44} width={32} height={32} rx={6} stroke={TINTA} strokeOpacity={0.65} strokeWidth={1.3} />
      <text x={60} y={61} textAnchor="middle" dominantBaseline="central" fill={color} fontFamily={MONO} fontWeight={700} fontSize={15}>
        01
      </text>
      {[42, 60, 78].map((p) => (
        <React.Fragment key={p}>
          <line x1={p} y1={16} x2={p} y2={30} stroke={TINTA} strokeOpacity={0.5} strokeWidth={1.8} strokeLinecap="round" />
          <line x1={p} y1={90} x2={p} y2={104} stroke={TINTA} strokeOpacity={0.5} strokeWidth={1.8} strokeLinecap="round" />
          <line x1={16} y1={p} x2={30} y2={p} stroke={color} strokeOpacity={0.65} strokeWidth={1.8} strokeLinecap="round" />
          <line x1={90} y1={p} x2={104} y2={p} stroke={color} strokeOpacity={0.65} strokeWidth={1.8} strokeLinecap="round" />
        </React.Fragment>
      ))}
    </svg>
  );
};

/**
 * Capa de fondo cercano: figuras estilizadas de programación (terminal, </>, ramas git,
 * llaves de código y microchip) con parallax a 0.35× de la cámara para dar identidad dev limpia.
 */
export const FondoCercano: React.FC<{ camara: MovimientoCamara; semilla: string; colores: string[] }> = ({ camara, semilla, colores }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const f = 0.35;
  return (
    <AbsoluteFill
      style={{
        transform: `translate(${camara.x * f}px, ${camara.y * f + camara.dy * f}px) scale(${1 + (camara.escala - 1) * f})`,
        pointerEvents: 'none',
      }}
    >
      {FIGURAS_DEV.map((fig, i) => {
        const r = (k: string) => random(`${semilla}-dev-${i}-${k}`);
        const dx = (r('dx') - 0.5) * 75 + Math.cos(t * 0.36 + i * 1.7) * 16;
        const dy = (r('dy') - 0.5) * 95 + Math.sin(t * 0.44 + i * 1.3) * 22;
        const rot = (r('r') - 0.5) * 16 + Math.sin(t * 0.32 + i) * 4 + t * fig.velRot * 0.3;
        const col = colores[i % colores.length];
        const colSec = colores[(i + 1) % colores.length];
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: fig.x + dx,
              top: fig.y + dy,
              width: fig.tam,
              height: fig.tam,
              opacity: fig.op * 1.2,
              // Profundidad de campo: quedan detrás del plano de enfoque del contenido
              filter: `blur(${(fig.blur * 3.4).toFixed(1)}px)`,
              transform: `rotate(${rot.toFixed(2)}deg)`,
            }}
          >
            <MotivoProgramacion tipo={fig.tipo} color={col} colorSec={colSec} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/**
 * Primer plano: orbes bokeh muy desenfocados que pasan más rápido que la cámara (1.5×)
 * por los bordes superior e izquierdo, dando profundidad óptica sin distraer con figuras duras.
 */
export const PrimerPlano: React.FC<{ camara: MovimientoCamara; semilla: string; colores: string[] }> = ({ camara, semilla, colores }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const f = 1.5;
  const orbes = Array.from({ length: 5 }, (_, i) => {
    const r = (k: string) => random(`${semilla}-frente-${i}-${k}`);
    const arriba = i < 3;
    return {
      x: arriba ? 110 + r('x') * 780 : -65 + r('x') * 32,
      y: arriba ? -16 + r('y') * 68 : 420 + r('y') * 780,
      tam: arriba ? 68 + r('t') * 64 : 95 + r('t') * 70,
      color: colores[i % colores.length],
      fase: r('f') * 6,
    };
  });
  return (
    <AbsoluteFill
      style={{
        transform: `translate(${camara.x * f}px, ${camara.y * f + camara.dy * 0.25}px)`,
        pointerEvents: 'none',
      }}
    >
      {orbes.map((s, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: s.x + Math.sin(t * 0.55 + s.fase) * 20,
            top: s.y + Math.cos(t * 0.42 + s.fase) * 14,
            width: s.tam,
            height: s.tam,
            borderRadius: '50%',
            background: `radial-gradient(circle, ${s.color}55 0%, ${s.color}1A 45%, transparent 72%)`,
            opacity: 0.22 + 0.08 * Math.sin(t * 0.9 + s.fase),
            transform: `scale(${1 + (camara.escala - 1) * 1.8})`,
          }}
        />
      ))}
      {/* Destello sutil que cruza la franja superior de vez en cuando */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: ((t * 180) % 2400) - 600,
          width: 260,
          height: 260,
          background: `linear-gradient(100deg, transparent, ${TINTA}08, transparent)`,
          transform: 'skewX(-18deg)',
        }}
      />
    </AbsoluteFill>
  );
};

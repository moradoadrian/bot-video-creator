import React from 'react';
import { AbsoluteFill, Img, random, staticFile } from 'remotion';
import {
  siAngular,
  siClaude,
  siDart,
  siDocker,
  siFlutter,
  siGit,
  siGooglegemini,
  siJavascript,
  siKotlin,
  siNextdotjs,
  siNodedotjs,
  siPython,
  siReact,
  siRust,
  siSvelte,
  siTailwindcss,
  siTypescript,
  siVite,
  siVuedotjs,
} from 'simple-icons';
import marca from '../config/marca-codigo.json';
import { ArbolCodigo, BRILLOS, C, Cielo, Nieve, Regalo } from './Navidad';

/**
 * Portada del video de Navidad (1080×1920, un fotograma).
 * Lo importante vive en la zona 3:4 del perfil (y 240–1680); arriba y abajo solo hay adornos.
 * Las luces del árbol de la ciudad son tecnologías: cada foco lleva el logo encendido por dentro.
 */
const W = 1080;

type Icono = { title: string; path: string; hex: string };
/** Logos con color de marca muy oscuro: se encienden con un color que sí brille. */
const COLOR_FOCO: Record<string, string> = { Angular: '#E23237', 'Next.js': '#EDEDED', Rust: '#F46623' };
const colorFoco = (i: Icono) => COLOR_FOCO[i.title] ?? `#${i.hex}`;
const esClaro = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 170;
};

/** Foco de vidrio con el logo dentro, colgando de su casquillo en (0,0). */
const Foco: React.FC<{ icono: Icono; id: string; escala: number; giro: number; x: number; y: number }> = ({ icono, id, escala, giro, x, y }) => {
  const color = colorFoco(icono);
  const tinta = esClaro(color) ? '#1B1530' : '#FFFFFF';
  const logo = 48;
  return (
    <g transform={`translate(${x} ${y}) rotate(${giro}) scale(${escala})`}>
      <defs>
        <radialGradient id={`halo-${id}`}>
          <stop offset="0" stopColor={color} stopOpacity="0.55" />
          <stop offset="0.45" stopColor={color} stopOpacity="0.18" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`vidrio-${id}`} cx="38%" cy="30%" r="80%">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.85" />
          <stop offset="0.14" stopColor={color} />
          <stop offset="0.8" stopColor={color} />
          <stop offset="1" stopColor="#000" stopOpacity="0.5" />
        </radialGradient>
        <linearGradient id={`metal-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#7C7768" />
          <stop offset="0.45" stopColor="#E9E2C8" />
          <stop offset="1" stopColor="#6A6556" />
        </linearGradient>
      </defs>
      <circle cx={0} cy={70} r={120} fill={`url(#halo-${id})`} />
      {/* Vidrio */}
      <path d="M -17 24 C -46 44, -50 98, 0 124 C 50 98, 46 44, 17 24 Z" fill={`url(#vidrio-${id})`} />
      <path d="M -17 24 C -46 44, -50 98, 0 124 C 50 98, 46 44, 17 24 Z" fill="none" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="2" />
      <g transform={`translate(${-logo / 2} ${74 - logo / 2}) scale(${logo / 24})`}>
        <path d={icono.path} fill={tinta} opacity={0.95} />
      </g>
      {/* Reflejo */}
      <path d="M -33 58 C -36 70, -34 82, -28 92" fill="none" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="4" strokeLinecap="round" />
      {/* Casquillo */}
      <rect x={-17} y={0} width={34} height={28} rx={5} fill={`url(#metal-${id})`} />
      {[7, 14, 21].map((yy) => (
        <line key={yy} x1={-17} x2={17} y1={yy} y2={yy} stroke="#4A4638" strokeOpacity="0.5" strokeWidth="1.5" />
      ))}
    </g>
  );
};

/** Un cable de luces entre dos puntos, con su caída. Los focos se alinean con el cable. */
const Tira: React.FC<{ desde: [number, number]; hasta: [number, number]; caida: number; iconos: Icono[]; escala: number; clave: string; desenfoque?: number; opacidad?: number }> = ({
  desde,
  hasta,
  caida,
  iconos,
  escala,
  clave,
  desenfoque = 0,
  opacidad = 1,
}) => {
  const p0 = { x: desde[0], y: desde[1] };
  const p2 = { x: hasta[0], y: hasta[1] };
  const c = { x: (p0.x + p2.x) / 2, y: (p0.y + p2.y) / 2 + caida * 2 };
  const punto = (u: number) => ({
    x: (1 - u) ** 2 * p0.x + 2 * (1 - u) * u * c.x + u ** 2 * p2.x,
    y: (1 - u) ** 2 * p0.y + 2 * (1 - u) * u * c.y + u ** 2 * p2.y,
  });
  const pendiente = (u: number) => {
    const dx = 2 * (1 - u) * (c.x - p0.x) + 2 * u * (p2.x - c.x);
    const dy = 2 * (1 - u) * (c.y - p0.y) + 2 * u * (p2.y - c.y);
    return (Math.atan2(dy, dx) * 180) / Math.PI;
  };
  return (
    <svg width={W} height={1920} style={{ position: 'absolute', inset: 0, overflow: 'visible', filter: desenfoque ? `blur(${desenfoque}px)` : undefined, opacity: opacidad }}>
      <path d={`M ${p0.x} ${p0.y} Q ${c.x} ${c.y} ${p2.x} ${p2.y}`} fill="none" stroke="#14261C" strokeWidth={6 * escala} />
      <path d={`M ${p0.x} ${p0.y} Q ${c.x} ${c.y} ${p2.x} ${p2.y}`} fill="none" stroke="#2F5A40" strokeWidth={2 * escala} strokeDasharray="10 14" />
      {iconos.map((icono, i) => {
        const u = (i + 0.5) / iconos.length;
        const p = punto(u);
        const giro = pendiente(u) * 0.6 + (random(`${clave}${i}`) - 0.5) * 16;
        return <Foco key={i} icono={icono} id={`${clave}${i}`} escala={escala} giro={giro} x={p.x} y={p.y - 4} />;
      })}
    </svg>
  );
};

const Destello: React.FC<{ x: number; y: number; s: number; color?: string }> = ({ x, y, s, color = '#FFF6D6' }) => (
  <svg width={s * 2} height={s * 2} style={{ position: 'absolute', left: x - s, top: y - s, overflow: 'visible', filter: `drop-shadow(0 0 ${s * 0.5}px ${color})` }}>
    <path d={`M ${s} 0 Q ${s * 1.1} ${s * 0.9} ${s * 2} ${s} Q ${s * 1.1} ${s * 1.1} ${s} ${s * 2} Q ${s * 0.9} ${s * 1.1} 0 ${s} Q ${s * 0.9} ${s * 0.9} ${s} 0 Z`} fill={color} />
  </svg>
);

const FRENTE: Icono[] = [siReact, siAngular, siFlutter, siClaude, siGooglegemini, siTypescript, siJavascript, siPython];
const FONDO: Icono[] = [siVuedotjs, siNodedotjs, siDocker, siNextdotjs, siRust, siKotlin, siDart, siSvelte, siTailwindcss, siVite, siGit];

export const PortadaNavidad: React.FC = () => {
  const alto = 880;
  const ancho = Math.round(alto * (marca.personaje.cuerpo.ancho / marca.personaje.cuerpo.alto));
  const pies = 1655;
  const escalaArbol = 0.66;
  return (
    <AbsoluteFill style={{ background: '#08071C', overflow: 'hidden' }}>
      <Cielo t={0} />
      {/* Bokeh de colores de las tecnologías, muy desenfocado */}
      <AbsoluteFill style={{ filter: 'blur(26px)' }}>
        {[...FRENTE, ...FONDO].map((ic, i) => {
          const x = random(`bk${i}`) * W;
          const y = 260 + random(`bky${i}`) * 1300;
          const r = 30 + random(`bkr${i}`) * 60;
          return <div key={i} style={{ position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: '50%', background: colorFoco(ic), opacity: 0.16 }} />;
        })}
      </AbsoluteFill>
      {/* Luz cálida central */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(48% 26% at 50% 33%, ${C.oro}22 0%, transparent 75%), radial-gradient(55% 30% at 62% 74%, ${C.morado}30 0%, transparent 75%)`,
        }}
      />
      <Nieve t={7.3} capa="fondo" />

      {/* Tira de fondo: cruza detrás del árbol y de DevMorado */}
      <Tira clave="b" desde={[-60, 850]} hasta={[1140, 790]} caida={90} iconos={FONDO} escala={0.7} desenfoque={0.9} opacidad={0.9} />

      {/* Título: serif itálica + grotesca pesada */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 318,
          textAlign: 'center',
          fontFamily: 'Instrument Serif',
          fontStyle: 'italic',
          fontSize: 176,
          lineHeight: 1,
          color: C.oro,
          letterSpacing: -2,
          textShadow: `0 0 40px ${C.oro}77, 0 6px 18px rgba(0,0,0,0.45)`,
        }}
      >
        ¡Feliz
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 478, display: 'flex', justifyContent: 'center' }}>
        {[...'NAVIDAD!'].map((ch, i) => {
          const col = BRILLOS[i % BRILLOS.length];
          return (
            <span
              key={i}
              style={{
                fontFamily: 'Bricolage Grotesque',
                fontWeight: 800,
                fontSize: 178,
                lineHeight: 1,
                letterSpacing: -4,
                background: 'linear-gradient(180deg, #FFFFFF 0%, #FFF3DE 60%, #FFD9A8 100%)',
                WebkitBackgroundClip: 'text',
                color: 'transparent',
                filter: `drop-shadow(0 8px 0 ${col}) drop-shadow(0 0 28px ${col}88)`,
              }}
            >
              {ch}
            </span>
          );
        })}
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 696,
          textAlign: 'center',
          fontFamily: 'JetBrains Mono',
          fontWeight: 700,
          fontSize: 34,
          letterSpacing: 0.5,
          color: C.texto,
        }}
      >
        <span style={{ color: C.morado }}>while</span> (<span style={{ color: C.azul }}>navidad</span>) {'{ '}
        <span style={{ color: C.oro }}>gracias</span>++ {'}'}
      </div>
      <Destello x={168} y={360} s={26} />
      <Destello x={930} y={400} s={18} color={C.oro} />
      <Destello x={1000} y={650} s={14} />
      <Destello x={70} y={610} s={16} color={C.menta} />

      {/* Árbol de código */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: W,
          height: 1920,
          transformOrigin: '0 0',
          transform: `translate(${300 - 540 * escalaArbol}px, ${985 - 430 * escalaArbol}px) scale(${escalaArbol})`,
        }}
      >
        <ArbolCodigo t={1.1} final />
      </div>

      {/* Piso nevado */}
      <svg width={W} height={1920} style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <linearGradient id="pisoNieve" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#F4F6FF" />
            <stop offset="1" stopColor="#AEB8EA" />
          </linearGradient>
        </defs>
        <path d="M0 1600 Q 220 1556 460 1598 Q 760 1652 1080 1580 L1080 1920 L0 1920 Z" fill="url(#pisoNieve)" />
        <path d="M0 1662 Q 300 1622 580 1668 T 1080 1650 L1080 1920 L0 1920 Z" fill="#E6EAFF" />
      </svg>

      <Regalo t={99} desde={0} x={62} y={1500} w={136} h={114} color={C.morado} cinta={C.oro} etiqueta="</>" />
      <Regalo t={99} desde={0} x={218} y={1466} w={114} h={148} color={C.rosa} cinta="#FFF3D6" etiqueta="2027" />
      <Regalo t={99} desde={0} x={352} y={1520} w={140} h={96} color={C.azul} cinta={C.rosa} etiqueta="♥" />

      {/* DevMorado, sin gorro, con luz de contorno */}
      <div style={{ position: 'absolute', left: 1050 - ancho, top: pies - alto, width: ancho, height: alto }}>
        <div
          style={{
            position: 'absolute',
            left: -ancho * 0.45,
            right: -ancho * 0.45,
            top: alto * 0.0,
            bottom: alto * 0.15,
            borderRadius: '50%',
            background: `radial-gradient(ellipse at 50% 35%, ${C.morado}55 0%, ${C.morado}18 45%, transparent 72%)`,
            filter: 'blur(20px)',
          }}
        />
        <div style={{ position: 'absolute', left: ancho * 0.06, width: ancho * 0.88, bottom: -16, height: 34, borderRadius: '50%', background: 'radial-gradient(ellipse, rgba(40,40,100,0.55) 0%, transparent 70%)' }} />
        <Img
          src={staticFile(marca.personaje.cuerpo.imagen)}
          style={{ position: 'absolute', inset: 0, width: ancho, height: alto, filter: `drop-shadow(0 0 3px ${C.morado}AA) drop-shadow(0 20px 28px rgba(0,0,0,0.5))` }}
        />
      </div>

      {/* Tira del frente: arriba, la más grande y nítida */}
      <Tira clave="a" desde={[-50, 120]} hasta={[1130, 120]} caida={70} iconos={FRENTE} escala={1} />

      {/* Marca */}
      <div style={{ position: 'absolute', left: 70, top: 1636 }}>
        <div
          style={{
            fontFamily: 'JetBrains Mono',
            fontWeight: 700,
            fontSize: 32,
            color: '#fff',
            padding: '10px 24px',
            borderRadius: 40,
            background: `linear-gradient(135deg, ${C.morado}, #7B4BD6)`,
            boxShadow: '0 10px 24px rgba(123,75,214,0.5)',
          }}
        >
          {marca.handle}
        </div>
      </div>

      <Nieve t={7.3} capa="frente" />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, transparent 62%, rgba(0,0,0,0.42) 100%)' }} />
    </AbsoluteFill>
  );
};

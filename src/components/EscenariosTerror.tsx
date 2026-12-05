/**
 * Escenarios de las historias de terror: siluetas en capas dibujadas en SVG, sin imágenes.
 * Cada uno define dónde se para la figura, dónde se abren los ojos y dónde está su puerta,
 * para que los eventos caigan en un lugar que tenga sentido dentro del dibujo.
 * Todo lo que se mueve sale del segundo `t` y de random() con semilla: el render es reproducible.
 */
import React from 'react';
import { random } from 'remotion';
import { EscenarioTerror, LuzTerror } from '../types';

export type Anclas = {
  /** Pie de la figura (x, y) y su altura en px. */
  figura: { x: number; y: number; alto: number };
  ojos: { x: number; y: number; tam: number };
  /** Hueco de la puerta; la bisagra está a la izquierda. */
  puerta?: { x: number; y: number; ancho: number; alto: number };
  /** Dónde queda la huella de la mano (sobre un vidrio del dibujo o el de la cámara). */
  mano: { x: number; y: number; tam: number };
};

export const ANCLAS: Record<EscenarioTerror, Anclas> = {
  bosque: { figura: { x: 600, y: 1240, alto: 300 }, ojos: { x: 360, y: 960, tam: 1 }, mano: { x: 540, y: 820, tam: 1.4 } },
  casa: { figura: { x: 410, y: 1172, alto: 170 }, ojos: { x: 540, y: 806, tam: 0.7 }, puerta: { x: 506, y: 1022, ancho: 68, alto: 150 }, mano: { x: 540, y: 820, tam: 1.4 } },
  pasillo: { figura: { x: 540, y: 1080, alto: 300 }, ojos: { x: 196, y: 930, tam: 0.9 }, puerta: { x: 478, y: 830, ancho: 124, alto: 250 }, mano: { x: 540, y: 820, tam: 1.4 } },
  cuarto: { figura: { x: 150, y: 1290, alto: 560 }, ojos: { x: 866, y: 760, tam: 0.85 }, puerta: { x: 760, y: 470, ancho: 220, alto: 720 }, mano: { x: 372, y: 660, tam: 1 } },
  carretera: { figura: { x: 540, y: 1010, alto: 130 }, ojos: { x: 250, y: 900, tam: 0.6 }, mano: { x: 540, y: 820, tam: 1.4 } },
  cementerio: { figura: { x: 650, y: 1130, alto: 230 }, ojos: { x: 300, y: 1060, tam: 0.8 }, mano: { x: 540, y: 820, tam: 1.4 } },
};

const NEGRO = '#030405';
const MEDIO = '#0a0e14';
const LEJOS = '#16202c';

const Cielo: React.FC<{ id: string; arriba: string; abajo: string }> = ({ id, arriba, abajo }) => (
  <>
    <defs>
      <linearGradient id={`cielo-${id}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={arriba} />
        <stop offset="1" stopColor={abajo} />
      </linearGradient>
    </defs>
    <rect width="1080" height="1920" fill={`url(#cielo-${id})`} />
  </>
);

const Luna: React.FC<{ x: number; y: number; r: number; t: number }> = ({ x, y, r, t }) => (
  <g>
    <defs>
      <radialGradient id={`halo-${x}`}>
        <stop offset="0" stopColor="#cfd9e6" stopOpacity="0.5" />
        <stop offset="0.35" stopColor="#8fa3b8" stopOpacity="0.16" />
        <stop offset="1" stopColor="#8fa3b8" stopOpacity="0" />
      </radialGradient>
    </defs>
    <circle cx={x} cy={y} r={r * 4.2} fill={`url(#halo-${x})`} />
    <circle cx={x} cy={y} r={r} fill="#dfe6ee" />
    <circle cx={x - r * 0.3} cy={y - r * 0.2} r={r * 0.22} fill="#c7d0da" />
    <circle cx={x + r * 0.35} cy={y + r * 0.3} r={r * 0.14} fill="#c7d0da" />
    {/* Una nube delgada cruza la luna muy despacio */}
    <ellipse cx={x - 260 + ((t * 9) % 560)} cy={y + r * 0.25} rx={r * 1.6} ry={r * 0.18} fill="#0d141d" opacity="0.75" />
  </g>
);

/** Tronco con algunas ramas secas; s = semilla. */
const Arbol: React.FC<{ x: number; base: number; alto: number; grueso: number; color: string; s: string }> = ({ x, base, alto, grueso, color, s }) => {
  const r = (k: string) => random(`${s}-${k}`);
  const top = base - alto;
  const ramas = Array.from({ length: 4 }, (_, i) => {
    const y = top + alto * (0.15 + i * 0.16 + r(`y${i}`) * 0.08);
    const lado = (i + Math.round(r('l') * 2)) % 2 ? 1 : -1;
    const largo = grueso * (2.5 + r(`l${i}`) * 3);
    return `M${x} ${y} q${lado * largo * 0.5} ${-largo * 0.2} ${lado * largo} ${-largo * (0.5 + r(`a${i}`) * 0.4)}`;
  });
  return (
    <g>
      <path d={`M${x - grueso / 2} ${base} L${x - grueso * 0.32} ${top} L${x + grueso * 0.32} ${top} L${x + grueso / 2} ${base} Z`} fill={color} />
      {ramas.map((d, i) => (
        <path key={i} d={d} stroke={color} strokeWidth={Math.max(3, grueso * 0.18)} fill="none" strokeLinecap="round" />
      ))}
    </g>
  );
};

const Bosque: React.FC<{ t: number }> = ({ t }) => (
  <g>
    <Cielo id="bosque" arriba="#05080d" abajo="#1a2532" />
    <Luna x={770} y={370} r={92} t={t} />
    {Array.from({ length: 16 }, (_, i) => (
      <Arbol key={`l${i}`} x={30 + i * 68 + random(`bl${i}`) * 30} base={1290} alto={1500} grueso={14 + random(`blg${i}`) * 10} color={LEJOS} s={`bl${i}`} />
    ))}
    <rect y="1060" width="1080" height="320" fill="#5f6f80" opacity="0.13" />
    {[90, 260, 820, 980, 430].map((x, i) => (
      <Arbol key={`m${i}`} x={x} base={1330} alto={1500} grueso={34 + random(`bmg${i}`) * 16} color={MEDIO} s={`bm${i}`} />
    ))}
    <path d="M0 1300 Q270 1270 540 1290 T1080 1285 V1920 H0 Z" fill={NEGRO} />
    <Arbol x={-20} base={1960} alto={2100} grueso={160} color={NEGRO} s="bc1" />
    <Arbol x={1060} base={1960} alto={2100} grueso={130} color={NEGRO} s="bc2" />
  </g>
);

const Casa: React.FC<{ t: number }> = ({ t }) => {
  const parpadea = 0.7 + 0.3 * Math.sin(t * 2.3) * Math.sin(t * 0.7);
  return (
    <g>
      <Cielo id="casa" arriba="#04060b" abajo="#1c2633" />
      {/* Abajo a la derecha, detrás del árbol: arriba va el título del gancho */}
      <Luna x={830} y={600} r={78} t={t} />
      <path d="M-50 1250 Q540 1080 1130 1250 V1920 H-50 Z" fill={MEDIO} />
      {/* Casa: cuerpo, techo, torre y chimenea */}
      <g fill={NEGRO}>
        <rect x="330" y="880" width="420" height="300" />
        <path d="M300 890 L540 700 L780 890 Z" />
        <rect x="660" y="720" width="34" height="120" />
        <rect x="250" y="760" width="110" height="420" />
        <path d="M232 770 L305 560 L378 770 Z" />
      </g>
      {/* Ventanas: la del ático tiene una luz débil */}
      <rect x="512" y="782" width="56" height="48" fill="#d9a441" opacity={0.28 * parpadea} />
      <g fill="#1d2735">
        <rect x="372" y="930" width="64" height="80" />
        <rect x="644" y="930" width="64" height="80" />
        <rect x="282" y="820" width="46" height="70" />
      </g>
      <rect x="506" y="1022" width="68" height="150" fill="#06080b" />
      <rect x="380" y="1172" width="320" height="10" fill={NEGRO} />
      <Arbol x={900} base={1260} alto={640} grueso={40} color={NEGRO} s="casa-arbol" />
      {/* Reja al frente */}
      <g fill={NEGRO}>
        <rect x="0" y="1400" width="1080" height="14" />
        {Array.from({ length: 19 }, (_, i) => (
          <path key={i} d={`M${12 + i * 58} 1480 V1330 l8 -20 l8 20 V1480 Z`} />
        ))}
      </g>
      <rect x="0" y="1470" width="1080" height="450" fill={NEGRO} />
    </g>
  );
};

const Pasillo: React.FC<{ t: number }> = ({ t }) => {
  const foco = 0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 3.1);
  return (
    <g>
      <defs>
        <linearGradient id="pared-izq" x1="0" x2="1">
          <stop offset="0" stopColor="#040605" />
          <stop offset="1" stopColor="#1b221e" />
        </linearGradient>
        <linearGradient id="pared-der" x1="1" x2="0">
          <stop offset="0" stopColor="#040605" />
          <stop offset="1" stopColor="#1b221e" />
        </linearGradient>
        <linearGradient id="piso" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#050505" />
          <stop offset="1" stopColor="#1e1a16" />
        </linearGradient>
        <radialGradient id="foco">
          <stop offset="0" stopColor="#f3e3b5" stopOpacity="0.55" />
          <stop offset="1" stopColor="#f3e3b5" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1080" height="1920" fill="#060807" />
      {/* Techo, piso y paredes que convergen al fondo */}
      <path d="M0 0 H1080 L680 720 H400 Z" fill="#0b0e0c" />
      <path d="M0 1920 H1080 L680 1080 H400 Z" fill="url(#piso)" />
      <path d="M0 0 L400 720 V1080 L0 1920 Z" fill="url(#pared-izq)" />
      <path d="M1080 0 L680 720 V1080 L1080 1920 Z" fill="url(#pared-der)" />
      <rect x="400" y="720" width="280" height="360" fill="#151a17" />
      {/* Tablas del piso */}
      {[-3, -2, -1, 0, 1, 2, 3].map((k) => (
        <line key={k} x1={540 + k * 40} y1="1080" x2={540 + k * 380} y2="1920" stroke="#000" strokeWidth="3" opacity="0.5" />
      ))}
      {/* Puertas laterales */}
      <path d="M150 760 L300 900 V1240 L150 1450 Z" fill="#050605" />
      <path d="M930 760 L780 900 V1240 L930 1450 Z" fill="#0a0d0b" />
      <circle cx="792" cy="1090" r="7" fill="#3a352c" />
      {/* Puerta del fondo y foco del techo */}
      <rect x="478" y="830" width="124" height="250" fill="#0c0f0d" stroke="#000" strokeWidth="4" />
      <circle cx="586" cy="960" r="5" fill="#4a4236" />
      <line x1="540" y1="560" x2="540" y2="640" stroke="#000" strokeWidth="3" />
      <circle cx="540" cy="650" r="200" fill="url(#foco)" opacity={foco} />
      <circle cx="540" cy="650" r="14" fill="#f8ecc9" opacity={foco} />
    </g>
  );
};

const Cuarto: React.FC<{ t: number }> = ({ t }) => (
  <g>
    <defs>
      <linearGradient id="noche-ventana" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#0d1622" />
        <stop offset="1" stopColor="#2a3a4e" />
      </linearGradient>
      <linearGradient id="luz-piso" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#8fa3b8" stopOpacity="0.22" />
        <stop offset="1" stopColor="#8fa3b8" stopOpacity="0" />
      </linearGradient>
    </defs>
    <rect width="1080" height="1920" fill="#0b0f15" />
    <rect y="1260" width="1080" height="660" fill="#07090c" />
    {/* Ventana con la noche y una rama que se mece */}
    <rect x="180" y="420" width="380" height="480" fill="url(#noche-ventana)" />
    <circle cx="460" cy="520" r="44" fill="#dfe6ee" opacity="0.85" />
    <path d={`M170 ${700 + Math.sin(t * 0.8) * 8} q120 -40 210 -150 q40 -50 120 -60`} stroke="#05070a" strokeWidth="14" fill="none" strokeLinecap="round" />
    <rect x="180" y="420" width="380" height="480" fill="#9fb3c8" opacity="0.06" />
    <g fill="none" stroke="#05070a" strokeWidth="18">
      <rect x="180" y="420" width="380" height="480" />
      <line x1="370" y1="420" x2="370" y2="900" />
      <line x1="180" y1="660" x2="560" y2="660" />
    </g>
    <path d="M180 900 L560 900 L760 1600 L60 1600 Z" fill="url(#luz-piso)" />
    {/* Ropero con la puerta cerrada */}
    <rect x="740" y="450" width="260" height="760" fill="#05070a" />
    <rect x="760" y="470" width="220" height="720" fill="#0e131a" />
    <line x1="870" y1="470" x2="870" y2="1190" stroke="#05070a" strokeWidth="6" />
    {/* Cama */}
    <path d="M420 1180 H1080 V1440 H420 Z" fill="#06080b" />
    <path d="M440 1150 H1080 V1210 H440 Z" fill="#161d27" />
    <rect x="420" y="1060" width="40" height="400" fill="#04060a" />
  </g>
);

const Carretera: React.FC<{ t: number }> = ({ t }) => {
  // Líneas del centro que vienen hacia la cámara: el auto avanza
  const lineas = Array.from({ length: 7 }, (_, i) => {
    const p = ((i / 7 + t * 0.32) % 1) ** 2.2;
    const y = 920 + p * 1000;
    const ancho = 4 + p * 46;
    const largo = 10 + p * 190;
    return <rect key={i} x={540 - ancho / 2} y={y} width={ancho} height={largo} fill="#c9b98a" opacity={0.25 + p * 0.5} />;
  });
  return (
    <g>
      <defs>
        <linearGradient id="faros" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#c9c2a8" stopOpacity="0.34" />
          <stop offset="0.6" stopColor="#c9c2a8" stopOpacity="0.06" />
          <stop offset="1" stopColor="#c9c2a8" stopOpacity="0" />
        </linearGradient>
      </defs>
      <Cielo id="carretera" arriba="#04060a" abajo="#1b2430" />
      <Luna x={820} y={420} r={60} t={t} />
      {/* Bosque lejano en el horizonte */}
      <path d="M0 920 L0 820 l30 -60 l25 50 l35 -90 l30 80 l40 -40 l30 60 l45 -100 l40 90 l35 -30 l30 40 V920 Z" fill={LEJOS} />
      <path d="M1080 920 V810 l-35 -70 l-30 60 l-40 -110 l-35 90 l-30 -40 l-40 70 l-30 -50 l-40 80 V920 Z" fill={LEJOS} />
      <rect y="900" width="1080" height="1020" fill="#060708" />
      <path d="M520 920 H560 L1300 1920 H-220 Z" fill="#101215" />
      <path d="M520 920 H560 L1300 1920 H-220 Z" fill="url(#faros)" />
      {lineas}
      {/* Postes que pasan */}
      {[0, 1, 2].map((i) => {
        const p = ((i / 3 + t * 0.18) % 1) ** 2.4;
        const x = 470 - p * 900;
        const alto = 40 + p * 1500;
        return <rect key={i} x={x} y={930 - alto * 0.85} width={3 + p * 40} height={alto} fill={NEGRO} />;
      })}
    </g>
  );
};

const Cementerio: React.FC<{ t: number }> = ({ t }) => {
  const lapida = (x: number, base: number, esc: number, color: string, cruz: boolean, k: number) =>
    cruz ? (
      <g key={k} fill={color} transform={`translate(${x} ${base}) scale(${esc}) rotate(${(random(`cr${k}`) - 0.5) * 10})`}>
        <rect x="-9" y="-150" width="18" height="150" />
        <rect x="-45" y="-118" width="90" height="16" />
      </g>
    ) : (
      <path key={k} fill={color} transform={`translate(${x} ${base}) scale(${esc}) rotate(${(random(`lp${k}`) - 0.5) * 8})`} d="M-50 0 V-90 Q-50 -140 0 -140 Q50 -140 50 -90 V0 Z" />
    );
  return (
    <g>
      <Cielo id="cementerio" arriba="#05070c" abajo="#1d2734" />
      <Luna x={780} y={330} r={100} t={t} />
      <path d="M0 1000 Q300 960 540 990 T1080 970 V1920 H0 Z" fill={LEJOS} />
      {Array.from({ length: 9 }, (_, i) => lapida(80 + i * 115, 1020, 0.45, '#101821', i % 3 === 0, i))}
      <rect y="980" width="1080" height="160" fill="#6a7a8c" opacity="0.1" />
      <path d="M0 1120 Q540 1080 1080 1120 V1920 H0 Z" fill={MEDIO} />
      {[120, 330, 840, 990].map((x, i) => lapida(x, 1180, 0.9, '#070a0f', i % 2 === 1, 20 + i))}
      <Arbol x={60} base={1300} alto={900} grueso={56} color={NEGRO} s="cem-arbol" />
      <path d="M0 1380 Q540 1330 1080 1380 V1920 H0 Z" fill={NEGRO} />
      {lapida(250, 1520, 2.1, NEGRO, false, 40)}
      {lapida(880, 1560, 2.6, NEGRO, true, 41)}
    </g>
  );
};

const DIBUJO: Record<EscenarioTerror, React.FC<{ t: number }>> = {
  bosque: Bosque,
  casa: Casa,
  pasillo: Pasillo,
  cuarto: Cuarto,
  carretera: Carretera,
  cementerio: Cementerio,
};

export const Escenario: React.FC<{ tipo: EscenarioTerror; t: number; luz: LuzTerror }> = ({ tipo, t, luz }) => {
  const Dibujo = DIBUJO[tipo];
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
      <Dibujo t={t} />
      {/* La vela tiñe todo de cálido; la luna y la linterna, de frío */}
      <rect width="1080" height="1920" fill={luz === 'vela' ? '#ff8a3c' : '#3d6a9a'} opacity={luz === 'vela' ? 0.09 : 0.07} style={{ mixBlendMode: 'overlay' }} />
    </svg>
  );
};

/** Silueta humana delgada, de pie, con los brazos largos. Mide 100 × 300 antes de escalar. */
export const Figura: React.FC<{ x: number; y: number; alto: number; opacidad: number; balanceo: number }> = ({ x, y, alto, opacidad, balanceo }) => {
  const esc = alto / 300;
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0, opacity: opacidad }}>
      <g transform={`translate(${x} ${y}) scale(${esc}) rotate(${balanceo} 0 -150)`} fill="#000">
        <ellipse cx="0" cy="-272" rx="17" ry="22" />
        <path d="M-8 -252 h16 l4 14 h-24 Z" />
        <path d="M-30 -236 Q0 -246 30 -236 L36 -120 L44 0 H-44 L-36 -120 Z" />
        <path d="M-30 -232 Q-44 -170 -42 -88 l-6 22 l10 -4 l6 -18 Q-26 -160 -22 -200 Z" />
        <path d="M30 -232 Q44 -170 42 -88 l6 22 l-10 -4 l-6 -18 Q26 -160 22 -200 Z" />
      </g>
    </svg>
  );
};

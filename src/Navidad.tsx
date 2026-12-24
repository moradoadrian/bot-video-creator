import '@fontsource/bricolage-grotesque/800.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/700.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import marca from '../config/marca-codigo.json';
import voz from '../public/navidad/voz.json';
import { CuerpoCompleto } from './components/noticia/CuerpoCompleto';
import { CON_FRENO, CON_FRENO_EXPO, CON_VAIVEN, FIJAR, RESORTE, easeIn } from './curvas';

/**
 * Felicitación de Navidad del canal de programación (1080×1920, 33 s).
 * 1) El primer programa de todos: un for imprime un árbol de asteriscos en la consola, y esos asteriscos
 *    vuelan para formar un árbol grande hecho de código, con luces, esferas y estrella.
 * 2) Un sobre llega, se rompe el sello, sale una carta que se desdobla y se escribe sola al ritmo de la voz.
 * 3) "¡Feliz Navidad!" con fuegos artificiales, el árbol, regalos y DevMorado de cuerpo completo con gorro.
 * Voz: public/navidad/voz.mp3 (scripts/navidad-voz.ts). Música: public/navidad/musica.wav (scripts/navidad-musica.ts).
 */

const FPS = 30;
export const DURACION_NAVIDAD = 33 * FPS;
const W = 1080;

export const C = {
  oro: '#FFB454',
  menta: '#7FD1B9',
  morado: '#B79CFF',
  rosa: '#FF7A8A',
  azul: '#6CC4FF',
  tinta: '#2A2150',
  papel: '#FBF3E4',
  rojo: '#C8303F',
  gris: '#8B86A8',
  texto: '#E9E6F7',
};
export const BRILLOS = [C.rosa, C.oro, C.menta, C.azul, C.morado];
const VERDES = ['#2ECC71', '#7FD1B9', '#4FBF7F', '#A6EBB4', '#1FA463', '#5EE0A0'];

const p01 = (t: number, a: number, b: number, opts: Parameters<typeof interpolate>[3] = CON_FRENO) => interpolate(t, [a, b], [0, 1], opts);
const resorte = (t: number, desde: number, config = RESORTE.vivo) => (t < desde ? 0 : spring({ frame: (t - desde) * FPS, fps: FPS, config }));

// ── Voz: una toma partida en tres frases, cada una en su escena ──────────────────────────────
const TRAMOS = [
  { desde: 0, hasta: 6.4, en: 1.2 },
  { desde: 6.45, hasta: 13.52, en: 13.6 },
  { desde: 13.55, hasta: 18.3, en: 24.3 },
];
type Palabra = { texto: string; inicio: number; fin: number };
const PALABRAS: Palabra[] = (voz.palabras as Palabra[]).map((p) => {
  const tr = TRAMOS.find((x) => p.inicio >= x.desde && p.inicio < x.hasta) ?? TRAMOS[TRAMOS.length - 1];
  return { texto: p.texto, inicio: p.inicio - tr.desde + tr.en, fin: p.fin - tr.desde + tr.en };
});
const VENTANAS_VOZ = TRAMOS.map((x) => [x.en, x.en + (x.hasta - x.desde)]);
const T_BOTON = 28.8;

// ── Fondo: cielo nocturno que se entibia durante la carta ─────────────────────────────────────
export const Cielo: React.FC<{ t: number }> = ({ t }) => {
  const calidez = interpolate(t, [12.4, 13.2, 23.7, 24.4], [0, 1, 1, 0], FIJAR);
  const a = (x: number, y: number) => `rgb(${Math.round(x + (y - x) * calidez)}`;
  const mezcla = (n: [number, number, number], c: [number, number, number]) =>
    `${a(n[0], c[0])},${Math.round(n[1] + (c[1] - n[1]) * calidez)},${Math.round(n[2] + (c[2] - n[2]) * calidez)})`;
  const deriva = Math.sin(t * 0.35) * 60;
  return (
    <AbsoluteFill>
      <AbsoluteFill
        style={{
          background: `linear-gradient(180deg, ${mezcla([8, 7, 28], [28, 8, 22])} 0%, ${mezcla([22, 14, 58], [58, 16, 40])} 55%, ${mezcla([38, 20, 78], [86, 28, 46])} 100%)`,
        }}
      />
      {/* Auroras suaves */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(60% 30% at ${30 + deriva / 20}% 18%, ${C.morado}33 0%, transparent 70%), radial-gradient(55% 28% at ${72 - deriva / 25}% 34%, ${C.menta}22 0%, transparent 70%)`,
          opacity: 1 - calidez * 0.7,
        }}
      />
      {/* Bokeh cálido detrás del sobre */}
      <AbsoluteFill style={{ opacity: calidez }}>
        {Array.from({ length: 16 }, (_, i) => {
          const x = random(`bx${i}`) * W;
          const y = random(`by${i}`) * 1920 + Math.sin(t * 0.5 + i) * 30;
          const r = 60 + random(`br${i}`) * 120;
          const col = [C.oro, C.rosa, C.oro, C.morado][i % 4];
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: x - r,
                top: y - r,
                width: r * 2,
                height: r * 2,
                borderRadius: '50%',
                background: `radial-gradient(circle, ${col}38 0%, ${col}10 55%, transparent 72%)`,
                opacity: 0.55 + 0.45 * Math.sin(t * 1.3 + i * 2.1),
              }}
            />
          );
        })}
      </AbsoluteFill>
      {/* Colinas nevadas */}
      <svg width={W} height={1920} style={{ position: 'absolute', inset: 0, opacity: 1 - calidez }}>
        <defs>
          <linearGradient id="nieve" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#E9EEFF" stopOpacity="0.32" />
            <stop offset="1" stopColor="#B9C3F0" stopOpacity="0.08" />
          </linearGradient>
        </defs>
        <path d="M0 1700 Q 260 1610 520 1690 T 1080 1660 L1080 1920 L0 1920 Z" fill="url(#nieve)" />
        <path d="M0 1790 Q 330 1720 640 1800 T 1080 1770 L1080 1920 L0 1920 Z" fill="#DCE3FF" opacity={0.14} />
      </svg>
    </AbsoluteFill>
  );
};

// ── Nieve: copos suaves y unos y ceros que caen ──────────────────────────────────────────────
export const Nieve: React.FC<{ t: number; capa: 'fondo' | 'frente' }> = ({ t, capa }) => {
  const n = capa === 'fondo' ? 70 : 12;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {Array.from({ length: n }, (_, i) => {
        const k = `${capa}${i}`;
        const v = capa === 'fondo' ? 45 + random(`v${k}`) * 70 : 140 + random(`v${k}`) * 80;
        const y = ((random(`y${k}`) * 2050 + t * v) % 2050) - 60;
        const x = random(`x${k}`) * W + Math.sin(t * (0.6 + random(`s${k}`)) + i) * 24;
        const esBit = capa === 'fondo' && i % 4 === 0;
        if (esBit) {
          return (
            <div
              key={k}
              style={{
                position: 'absolute',
                left: x,
                top: y,
                fontFamily: 'JetBrains Mono',
                fontWeight: 700,
                fontSize: 20 + random(`f${k}`) * 14,
                color: i % 8 === 0 ? C.menta : C.morado,
                opacity: 0.35,
              }}
            >
              {random(`b${k}`) > 0.5 ? '1' : '0'}
            </div>
          );
        }
        const r = capa === 'fondo' ? 2 + random(`r${k}`) * 5 : 9 + random(`r${k}`) * 10;
        return (
          <div
            key={k}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: r * 2,
              height: r * 2,
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.4) 45%, transparent 72%)',
              filter: capa === 'frente' ? 'blur(3px)' : undefined,
              opacity: capa === 'frente' ? 0.55 : 0.75,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

// ── Escena 1: editor y consola ───────────────────────────────────────────────────────────────
type Token = [string, string];
const P = '#C9C4E6';
const CODIGO: Token[][] = [
  [['// mi primer árbol de Navidad', C.gris]],
  [['for', C.morado], [' (', P], ['let', C.morado], [' i = ', P], ['1', C.oro], ['; i <= ', P], ['8', C.oro], ['; i++) {', P]],
  [['  ', P], ['log', C.azul], ['(', P], ["' '", C.menta], ['.', P], ['repeat', C.azul], ['(', P], ['8', C.oro], ['-i) + ', P], ["'*'", C.menta], ['.', P], ['repeat', C.azul], ['(', P], ['2', C.oro], ['*i-', P], ['1', C.oro], ['))', P]],
  [['}', P]],
];
const T_TECLEO = [0.9, 4.0];
const LARGOS = CODIGO.map((l) => l.reduce((s, [x]) => s + x.length, 0));
const TOTAL_CODIGO = LARGOS.reduce((a, b) => a + b, 0);
/** Segundo en que aparece el carácter n del código (con una pausa breve en cada salto de línea). */
const tiempoCaracter = (n: number) => {
  let linea = 0;
  let resto = n;
  while (linea < LARGOS.length && resto >= LARGOS[linea]) {
    resto -= LARGOS[linea];
    linea++;
  }
  const pausa = 0.12;
  const util = T_TECLEO[1] - T_TECLEO[0] - pausa * (LARGOS.length - 1);
  return T_TECLEO[0] + (n / TOTAL_CODIGO) * util + linea * pausa;
};

const FILAS_CONSOLA = 8;
const T_FILA = (k: number) => 4.6 + k * 0.32;
const CONSOLA = { fuente: 40, ancho: 24, alto: 52, y: 790 };
const posConsola = (k: number, j: number) => ({ x: W / 2 + (j - k) * CONSOLA.ancho, y: CONSOLA.y + k * CONSOLA.alto + CONSOLA.alto / 2 });

const Ventana: React.FC<{ top: number; height: number; titulo: string; children: React.ReactNode; style?: React.CSSProperties }> = ({
  top,
  height,
  titulo,
  children,
  style,
}) => (
  <div
    style={{
      position: 'absolute',
      left: 70,
      top,
      width: 940,
      height,
      borderRadius: 26,
      background: 'linear-gradient(180deg, rgba(30,24,62,0.92), rgba(18,14,40,0.92))',
      border: '1.5px solid rgba(183,156,255,0.28)',
      boxShadow: '0 30px 80px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.06)',
      overflow: 'hidden',
      ...style,
    }}
  >
    <div style={{ height: 64, display: 'flex', alignItems: 'center', gap: 12, padding: '0 26px', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
      {[C.rosa, C.oro, C.menta].map((c) => (
        <div key={c} style={{ width: 18, height: 18, borderRadius: 9, background: c }} />
      ))}
      <div style={{ marginLeft: 18, fontFamily: 'JetBrains Mono', fontWeight: 500, fontSize: 24, color: C.gris }}>{titulo}</div>
    </div>
    {children}
  </div>
);

const Editor: React.FC<{ t: number }> = ({ t }) => {
  let restante = 0;
  for (let n = 0; n < TOTAL_CODIGO; n++) if (tiempoCaracter(n) <= t) restante = n + 1;
  const terminado = restante >= TOTAL_CODIGO;
  let usado = 0;
  const cursorVisible = Math.floor(t * 2.2) % 2 === 0 || !terminado;
  return (
    <div style={{ padding: '26px 40px', fontFamily: 'JetBrains Mono', fontWeight: 500, fontSize: 33, lineHeight: '56px', whiteSpace: 'pre' }}>
      {CODIGO.map((linea, i) => {
        const inicio = usado;
        usado += LARGOS[i];
        const mostrar = Math.max(0, Math.min(LARGOS[i], restante - inicio));
        let quedan = mostrar;
        const esActual = restante >= inicio && (restante < usado || (i === CODIGO.length - 1 && terminado));
        return (
          <div key={i} style={{ height: 56, display: 'flex' }}>
            <span style={{ color: '#5A5480', width: 46, display: 'inline-block' }}>{i + 1}</span>
            {linea.map(([txt, col], j) => {
              const parte = txt.slice(0, Math.max(0, quedan));
              quedan -= txt.length;
              return (
                <span key={j} style={{ color: col, fontStyle: col === C.gris ? 'italic' : undefined }}>
                  {parte}
                </span>
              );
            })}
            {esActual && cursorVisible && <span style={{ display: 'inline-block', width: 3, height: 40, marginTop: 8, background: C.menta, boxShadow: `0 0 10px ${C.menta}` }} />}
          </div>
        );
      })}
    </div>
  );
};

const Consola: React.FC<{ t: number; ocultarEstrellas: boolean }> = ({ t, ocultarEstrellas }) => {
  const cmd = 'node arbol.js';
  const nCmd = Math.floor(interpolate(t, [4.05, 4.45], [0, cmd.length], FIJAR));
  return (
    <>
      <div style={{ position: 'absolute', left: 40, top: 86, fontFamily: 'JetBrains Mono', fontWeight: 700, fontSize: 30, color: C.texto, opacity: t > 4.0 ? 1 : 0 }}>
        <span style={{ color: C.menta }}>➜ </span>
        <span style={{ color: C.azul }}>~/navidad </span>
        {cmd.slice(0, nCmd)}
      </div>
      {!ocultarEstrellas &&
        Array.from({ length: FILAS_CONSOLA }, (_, k) => {
          const a = p01(t, T_FILA(k), T_FILA(k) + 0.12);
          if (a <= 0) return null;
          return (
            <div
              key={k}
              style={{
                position: 'absolute',
                left: 0,
                width: 940,
                top: CONSOLA.y - 630 + k * CONSOLA.alto,
                textAlign: 'center',
                fontFamily: 'JetBrains Mono',
                fontWeight: 700,
                fontSize: CONSOLA.fuente,
                lineHeight: `${CONSOLA.alto}px`,
                color: k === 0 ? C.oro : C.menta,
                textShadow: `0 0 14px ${k === 0 ? C.oro : C.menta}88`,
                opacity: a,
                transform: `translateY(${(1 - a) * 10}px)`,
                whiteSpace: 'pre',
              }}
            >
              {'*'.repeat(2 * k + 1)}
            </div>
          );
        })}
    </>
  );
};

// ── El árbol de código ───────────────────────────────────────────────────────────────────────
const FILAS_ARBOL = 13;
const ARBOL = { cx: W / 2, top: 560, paso: 27, alto: 52 };
const yFila = (r: number) => ARBOL.top + r * ARBOL.alto;
const medioAncho = (r: number) => r * ARBOL.paso + 16;
const SIMBOLOS = '{}()<>[];=+*/&|!01$#%?:';
const GLIFOS = (() => {
  const g: { x: number; y: number; ch: string; color: string; inicio: number; desde: { x: number; y: number }; giro: number; empuje: { x: number; y: number }; fase: number }[] = [];
  for (let r = 0; r < FILAS_ARBOL; r++) {
    for (let j = 0; j <= 2 * r; j++) {
      const k = `${r}-${j}`;
      const kr = Math.min(FILAS_CONSOLA - 1, Math.floor((r * FILAS_CONSOLA) / FILAS_ARBOL));
      const kj = r === 0 ? 0 : Math.round((j / (2 * r)) * 2 * kr);
      const ang = random(`a${k}`) * Math.PI * 2;
      const fuerza = 90 + random(`f${k}`) * 200;
      g.push({
        x: ARBOL.cx + (j - r) * ARBOL.paso,
        y: yFila(r),
        ch: SIMBOLOS[Math.floor(random(`c${k}`) * SIMBOLOS.length)],
        color: VERDES[Math.floor(random(`v${k}`) * VERDES.length)],
        inicio: 7.55 + r * 0.07 + random(`d${k}`) * 0.28,
        desde: posConsola(kr, kj),
        giro: (random(`g${k}`) - 0.5) * 540,
        empuje: { x: Math.cos(ang) * fuerza, y: Math.sin(ang) * fuerza },
        fase: random(`p${k}`) * Math.PI * 2,
      });
    }
  }
  return g;
})();

const GUIRNALDAS = [
  { a: 2, b: 5, lr: true, n: 7 },
  { a: 5, b: 8, lr: false, n: 9 },
  { a: 8, b: 11, lr: true, n: 11 },
  { a: 10, b: 12, lr: false, n: 12 },
].map((g, k) => {
  const p0 = { x: ARBOL.cx + (g.lr ? -1 : 1) * medioAncho(g.a), y: yFila(g.a) + 8 };
  const p2 = { x: ARBOL.cx + (g.lr ? 1 : -1) * medioAncho(g.b), y: yFila(g.b) + 8 };
  const c = { x: (p0.x + p2.x) / 2, y: (p0.y + p2.y) / 2 + 70 };
  const punto = (u: number) => ({
    x: (1 - u) ** 2 * p0.x + 2 * (1 - u) * u * c.x + u ** 2 * p2.x,
    y: (1 - u) ** 2 * p0.y + 2 * (1 - u) * u * c.y + u ** 2 * p2.y,
  });
  return { ...g, d: `M ${p0.x} ${p0.y} Q ${c.x} ${c.y} ${p2.x} ${p2.y}`, punto, inicio: 9.6 + k * 0.22 };
});

const ESFERAS = [
  [3, 1], [4, 6], [5, 3], [6, 10], [7, 2], [7, 9], [8, 13], [9, 5], [9, 14], [10, 1], [10, 17], [11, 11], [12, 4], [12, 20],
].map(([r, j], i) => ({
  x: ARBOL.cx + (j - r) * ARBOL.paso,
  y: yFila(r) + 10,
  r: 15 + random(`er${i}`) * 7,
  color: BRILLOS[i % BRILLOS.length],
  inicio: 10.25 + i * 0.07,
}));
const T_ESTRELLA = 10.85;
const ESTRELLA = { x: ARBOL.cx, y: ARBOL.top - 62 };

export const puntasEstrella = (cx: number, cy: number, R: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? R : r;
    return `${(cx + Math.cos(ang) * rad).toFixed(1)},${(cy + Math.sin(ang) * rad).toFixed(1)}`;
  }).join(' ');

/** final: el árbol ya armado (para el cierre); las luces siguen titilando con t. */
export const ArbolCodigo: React.FC<{ t: number; final?: boolean }> = ({ t, final }) => {
  const tt = final ? 99 : t;
  const sEstrella = resorte(tt, T_ESTRELLA, { damping: 11, stiffness: 140, mass: 0.9 });
  const yEstrella = ESTRELLA.y - (1 - sEstrella) * 700;
  const aterrizo = tt - (T_ESTRELLA + 0.42);
  const destello = aterrizo > 0 ? Math.max(0, 1 - aterrizo / 0.7) : 0;
  return (
    <>
      {/* Resplandor del árbol */}
      <div
        style={{
          position: 'absolute',
          left: ARBOL.cx - 420,
          top: ARBOL.top - 80,
          width: 840,
          height: 820,
          borderRadius: '50%',
          background: `radial-gradient(ellipse at 50% 55%, ${C.menta}22 0%, transparent 65%)`,
          opacity: p01(tt, 8.5, 10),
        }}
      />
      {GLIFOS.map((g, i) => {
        const e = p01(tt, g.inicio, g.inicio + 0.95, CON_VAIVEN);
        if (tt < g.inicio) return null;
        const arco = Math.sin(e * Math.PI);
        const x = g.desde.x + (g.x - g.desde.x) * e + g.empuje.x * arco;
        const y = g.desde.y + (g.y - g.desde.y) * e + g.empuje.y * arco;
        const llego = e >= 1;
        const titila = llego ? 0.72 + 0.28 * Math.sin(t * 3.1 + g.fase) : 1;
        const esCodigo = e > 0.45;
        const color = esCodigo ? g.color : C.menta;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x - 14,
              top: y - 26,
              width: 28,
              height: 52,
              textAlign: 'center',
              fontFamily: 'JetBrains Mono',
              fontWeight: 700,
              fontSize: esCodigo ? 42 : 40,
              lineHeight: '52px',
              color,
              textShadow: `0 0 12px ${color}99`,
              opacity: titila,
              transform: `rotate(${(g.giro * (1 - e)).toFixed(1)}deg) scale(${1 + arco * 0.35})`,
            }}
          >
            {esCodigo ? g.ch : '*'}
          </div>
        );
      })}
      {/* Tronco */}
      {[0, 1].map((k) => {
        const a = p01(tt, 9.1 + k * 0.1, 9.45 + k * 0.1);
        return (
          <div
            key={k}
            style={{
              position: 'absolute',
              left: ARBOL.cx - 60,
              width: 120,
              top: yFila(FILAS_ARBOL) + k * ARBOL.alto - 26,
              textAlign: 'center',
              fontFamily: 'JetBrains Mono',
              fontWeight: 700,
              fontSize: 42,
              lineHeight: '52px',
              color: '#C98A4B',
              textShadow: '0 0 10px #C98A4B66',
              opacity: a,
              transform: `translateY(${(1 - a) * 20}px)`,
            }}
          >
            [#]
          </div>
        );
      })}
      {/* Guirnaldas de luces */}
      <svg width={W} height={1920} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        {GUIRNALDAS.map((g, k) => {
          const pr = p01(tt, g.inicio, g.inicio + 0.5, CON_FRENO_EXPO);
          if (pr <= 0) return null;
          return (
            <g key={k}>
              <path d={g.d} pathLength={1} fill="none" stroke="#F4E7C8" strokeOpacity={0.55} strokeWidth={2.5} strokeDasharray={`${pr} 1`} />
              {Array.from({ length: g.n }, (_, i) => {
                const u = (i + 0.5) / g.n;
                if (u > pr) return null;
                const p = g.punto(u);
                const col = BRILLOS[(i + k) % BRILLOS.length];
                const encendido = (i + k + Math.floor(t * 3)) % 3 !== 0;
                return (
                  <g key={i}>
                    <circle cx={p.x} cy={p.y + 5} r={encendido ? 16 : 9} fill={col} opacity={encendido ? 0.28 : 0.1} />
                    <circle cx={p.x} cy={p.y + 5} r={6.5} fill={encendido ? col : '#3A3358'} stroke={col} strokeWidth={1.5} />
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
      {/* Esferas */}
      {ESFERAS.map((e, i) => {
        const s = resorte(tt, e.inicio, { damping: 9, stiffness: 200, mass: 0.6 });
        if (s <= 0) return null;
        const vaiven = Math.sin(t * 2 + i) * 4;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: e.x - e.r,
              top: e.y - e.r,
              width: e.r * 2,
              height: e.r * 2,
              borderRadius: '50%',
              background: `radial-gradient(circle at 35% 30%, #fff 0%, ${e.color} 28%, ${e.color} 60%, rgba(0,0,0,0.35) 100%)`,
              boxShadow: `0 0 18px ${e.color}AA`,
              transform: `scale(${s}) rotate(${vaiven}deg)`,
            }}
          />
        );
      })}
      {/* Estrella */}
      {tt >= T_ESTRELLA && (
        <svg width={W} height={1920} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
          <defs>
            <radialGradient id="estrellaG" cx="50%" cy="40%" r="60%">
              <stop offset="0" stopColor="#FFF6D6" />
              <stop offset="0.55" stopColor={C.oro} />
              <stop offset="1" stopColor="#E08A1E" />
            </radialGradient>
          </defs>
          {aterrizo > 0 && (
            <g transform={`rotate(${(t * 25) % 360} ${ESTRELLA.x} ${yEstrella})`} opacity={0.5 + 0.2 * Math.sin(t * 4)}>
              {Array.from({ length: 12 }, (_, i) => {
                const ang = (i / 12) * Math.PI * 2;
                const largo = i % 2 === 0 ? 150 : 100;
                return (
                  <line
                    key={i}
                    x1={ESTRELLA.x + Math.cos(ang) * 70}
                    y1={yEstrella + Math.sin(ang) * 70}
                    x2={ESTRELLA.x + Math.cos(ang) * largo}
                    y2={yEstrella + Math.sin(ang) * largo}
                    stroke={C.oro}
                    strokeWidth={4}
                    strokeLinecap="round"
                    opacity={0.5}
                  />
                );
              })}
            </g>
          )}
          <radialGradient id="haloG">
            <stop offset="0" stopColor="#FFF1C9" stopOpacity="0.95" />
            <stop offset="0.35" stopColor={C.oro} stopOpacity="0.45" />
            <stop offset="1" stopColor={C.oro} stopOpacity="0" />
          </radialGradient>
          <circle cx={ESTRELLA.x} cy={yEstrella} r={110 + destello * 220} fill="url(#haloG)" opacity={0.45 + destello * 0.55} />
          <polygon
            points={puntasEstrella(ESTRELLA.x, yEstrella, 66, 28)}
            fill="url(#estrellaG)"
            stroke="#FFF2C4"
            strokeWidth={3}
            style={{ filter: `drop-shadow(0 0 ${18 + destello * 30}px ${C.oro})` }}
            transform={`rotate(${(1 - sEstrella) * 200} ${ESTRELLA.x} ${yEstrella})`}
          />
        </svg>
      )}
    </>
  );
};

const Subtitulos: React.FC<{ t: number; grupos: [number, number][]; top: number }> = ({ t, grupos, top }) => {
  const g = grupos.find(([a, b], i) => {
    const desde = PALABRAS[a].inicio - 0.2;
    const hasta = i + 1 < grupos.length ? PALABRAS[grupos[i + 1][0]].inicio - 0.2 : PALABRAS[b].fin + 0.6;
    return t >= desde && t < hasta;
  });
  if (!g) return null;
  const palabras = PALABRAS.slice(g[0], g[1] + 1);
  return (
    <div
      style={{
        position: 'absolute',
        left: 90,
        right: 90,
        top,
        textAlign: 'center',
        fontFamily: 'Plus Jakarta Sans',
        fontWeight: 800,
        fontSize: 52,
        lineHeight: 1.22,
        color: '#fff',
        textShadow: '0 4px 18px rgba(0,0,0,0.7)',
      }}
    >
      {palabras.map((p, i) => {
        const a = p01(t, p.inicio - 0.08, p.inicio + 0.1);
        const activa = t >= p.inicio && t < p.fin + 0.15;
        return (
          <span
            key={i}
            style={{ display: 'inline-block', marginRight: 14, opacity: 0.35 + a * 0.65, color: activa ? C.oro : '#fff', transform: `translateY(${(1 - a) * 8}px)` }}
          >
            {p.texto}
          </span>
        );
      })}
    </div>
  );
};

const EscenaArbol: React.FC<{ t: number }> = ({ t }) => {
  const entra = resorte(t, 0.15, RESORTE.firme);
  const entraConsola = resorte(t, 0.45, RESORTE.firme);
  const sale = p01(t, 7.45, 8.1, { ...FIJAR, easing: easeIn });
  const ocultarEstrellas = t >= 7.55;
  // Al final la cámara se mete en la estrella
  const zoom = interpolate(t, [11.95, 12.65], [1, 7], { ...FIJAR, easing: easeIn });
  const chip = resorte(t, 11.45);
  return (
    <AbsoluteFill style={{ transform: `scale(${zoom})`, transformOrigin: `${ESTRELLA.x}px ${ESTRELLA.y}px`, filter: zoom > 1.05 ? `blur(${(zoom - 1) * 1.2}px)` : undefined }}>
      <Ventana
        top={250}
        height={344}
        titulo="arbol.js"
        style={{ opacity: Math.min(entra, 1 - sale), transform: `translateY(${(1 - entra) * 60 - sale * 80}px) scale(${1 - sale * 0.06})` }}
      >
        <Editor t={t} />
      </Ventana>
      <Ventana
        top={630}
        height={640}
        titulo="terminal — zsh"
        style={{ opacity: Math.min(entraConsola, 1 - sale), transform: `translateY(${(1 - entraConsola) * 80 + sale * 60}px) scale(${1 - sale * 0.06})` }}
      >
        <Consola t={t} ocultarEstrellas={ocultarEstrellas} />
      </Ventana>
      {ocultarEstrellas && <ArbolCodigo t={t} />}
      {chip > 0 && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 1370,
            display: 'flex',
            justifyContent: 'center',
            opacity: Math.min(1, chip),
            transform: `translateY(${(1 - chip) * 30}px)`,
          }}
        >
          <div
            style={{
              fontFamily: 'JetBrains Mono',
              fontWeight: 700,
              fontSize: 30,
              color: C.menta,
              padding: '12px 26px',
              borderRadius: 40,
              background: 'rgba(127,209,185,0.12)',
              border: `1.5px solid ${C.menta}66`,
            }}
          >
            ✓ build exitoso · 0 errores
          </div>
        </div>
      )}
      <Subtitulos t={t} grupos={[[0, 10], [11, 18]]} top={1470} />
    </AbsoluteFill>
  );
};

// ── Escena 2: sobre y carta ──────────────────────────────────────────────────────────────────
const SOBRE = { left: 140, top: 800, w: 800, h: 520 };
const CARTA = { w: 880, h: 1260, panel: 420 };

type Trazo = { texto: string; color?: string; rodear?: boolean };
/** Texto escrito a mano: cada letra aparece con un poco de tinta corrida al principio. */
const Escrito: React.FC<{ t: number; partes: Trazo[]; desde: number; hasta: number; style: React.CSSProperties; rodearEn?: number }> = ({
  t,
  partes,
  desde,
  hasta,
  style,
  rodearEn,
}) => {
  const total = partes.reduce((s, p) => s + p.texto.length, 0);
  const avance = interpolate(t, [desde, hasta], [0, total], FIJAR);
  let n = 0;
  return (
    <div style={{ position: 'absolute', whiteSpace: 'pre', ...style }}>
      {partes.map((parte, i) => {
        const letras = [...parte.texto].map((ch, j) => {
          const a = Math.max(0, Math.min(1, (avance - n - j) * 1.6));
          return (
            <span key={j} style={{ opacity: a, filter: a < 1 ? `blur(${(1 - a) * 2}px)` : undefined, display: 'inline-block', transform: `translateY(${(1 - a) * 5}px)` }}>
              {ch === ' ' ? '\u00A0' : ch}
            </span>
          );
        });
        n += parte.texto.length;
        if (!parte.rodear) return <span key={i} style={{ color: parte.color }}>{letras}</span>;
        const pr = rodearEn === undefined ? 0 : p01(t, rodearEn, rodearEn + 0.45, CON_FRENO_EXPO);
        return (
          <span key={i} style={{ position: 'relative', display: 'inline-block', color: parte.color }}>
            {letras}
            <svg viewBox="0 0 100 50" preserveAspectRatio="none" style={{ position: 'absolute', left: '-18%', top: '-12%', width: '136%', height: '130%', overflow: 'visible' }}>
              <path
                d="M 8 30 C 4 10, 40 2, 70 6 C 96 10, 100 34, 76 44 C 50 52, 12 46, 6 30 C 4 22, 14 14, 26 12"
                pathLength={1}
                fill="none"
                stroke={C.morado}
                strokeWidth={3.2}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                strokeDasharray={`${pr} 1`}
              />
            </svg>
          </span>
        );
      })}
    </div>
  );
};

const L1 = 15.5;
const ContenidoCarta: React.FC<{ t: number }> = ({ t }) => {
  const serif: React.CSSProperties = { fontFamily: 'Instrument Serif', fontStyle: 'italic', color: C.tinta };
  const garabato = p01(t, 21.7, 22.7, CON_FRENO_EXPO);
  const pd = 'P.D. git commit -m "gracias ♥"';
  const nPd = Math.floor(interpolate(t, [22.0, 23.1], [0, pd.length], FIJAR));
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      {/* Papel: renglones, margen y textura */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `radial-gradient(120% 90% at 50% 40%, ${C.papel} 0%, #F3E6CC 100%)`,
        }}
      />
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i} style={{ position: 'absolute', left: 60, right: 50, top: 318 + i * 76, height: 2, background: 'rgba(90,120,190,0.17)' }} />
      ))}
      <div style={{ position: 'absolute', top: 0, bottom: 0, left: 92, width: 2, background: 'rgba(220,80,90,0.32)' }} />
      {/* Estampilla y matasellos */}
      <div style={{ position: 'absolute', left: 660, top: 44, width: 160, height: 192, transform: 'rotate(5deg)' }}>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: '#fff',
            WebkitMask: 'radial-gradient(circle 7px at 7px 7px, transparent 98%, #000) -7px -7px / 20px 20px',
            boxShadow: '0 4px 10px rgba(0,0,0,0.15)',
          }}
        />
        <div style={{ position: 'absolute', inset: 14, background: 'linear-gradient(180deg, #1B1440, #34205E)', borderRadius: 4, overflow: 'hidden' }}>
          <svg viewBox="0 0 132 164" width="132" height="164">
            <polygon points="66,24 104,118 28,118" fill="#2ECC71" />
            <polygon points="66,42 94,100 38,100" fill="#4FBF7F" />
            <rect x="58" y="118" width="16" height="14" fill="#C98A4B" />
            <polygon points={puntasEstrella(66, 22, 12, 5)} fill={C.oro} />
            {[[54, 80, C.rosa], [78, 96, C.azul], [66, 64, C.oro], [84, 110, C.morado]].map(([x, y, c], i) => (
              <circle key={i} cx={x as number} cy={y as number} r={4.5} fill={c as string} />
            ))}
            <text x="66" y="154" textAnchor="middle" fontFamily="JetBrains Mono" fontWeight={700} fontSize="15" fill={C.menta}>
              2026
            </text>
          </svg>
        </div>
      </div>
      <svg width="260" height="200" style={{ position: 'absolute', left: 520, top: 70, opacity: 0.45 }}>
        <circle cx="120" cy="90" r="66" fill="none" stroke={C.tinta} strokeWidth="3" />
        <circle cx="120" cy="90" r="52" fill="none" stroke={C.tinta} strokeWidth="1.5" />
        <text x="120" y="84" textAnchor="middle" fontFamily="JetBrains Mono" fontWeight={700} fontSize="15" fill={C.tinta}>
          NAVIDAD
        </text>
        <text x="120" y="104" textAnchor="middle" fontFamily="JetBrains Mono" fontWeight={700} fontSize="13" fill={C.tinta}>
          24·12·2026
        </text>
        {[0, 1, 2, 3].map((i) => (
          <path key={i} d={`M 196 ${54 + i * 16} q 14 -8 28 0 t 28 0`} fill="none" stroke={C.tinta} strokeWidth="2.5" />
        ))}
      </svg>
      <div style={{ ...serif, position: 'absolute', left: 120, top: 120, fontSize: 36, color: '#6E6690' }}>24 de diciembre</div>
      <Escrito t={t} desde={14.95} hasta={15.55} partes={[{ texto: 'Querida comunidad:' }]} style={{ ...serif, left: 116, top: 214, fontSize: 86 }} />
      <Escrito t={t} desde={L1} hasta={17.0} partes={[{ texto: 'Gracias por aprender conmigo,' }]} style={{ ...serif, left: 120, top: 338, fontSize: 62 }} />
      <Escrito t={t} desde={17.3} hasta={18.35} partes={[{ texto: 'por cada comentario' }]} style={{ ...serif, left: 120, top: 414, fontSize: 62 }} />
      <Escrito
        t={t}
        desde={18.4}
        hasta={19.4}
        rodearEn={19.3}
        partes={[{ texto: 'y por cada ' }, { texto: 'bug', rodear: true, color: '#5B3CC4' }, { texto: ' que' }]}
        style={{ ...serif, left: 120, top: 490, fontSize: 62 }}
      />
      <Escrito t={t} desde={19.45} hasta={20.5} partes={[{ texto: 'arreglamos juntos.' }]} style={{ ...serif, left: 120, top: 566, fontSize: 62 }} />
      <Escrito t={t} desde={20.75} hasta={21.15} partes={[{ texto: 'Con cariño,' }]} style={{ ...serif, left: 400, top: 700, fontSize: 56 }} />
      <Escrito t={t} desde={21.1} hasta={21.75} partes={[{ texto: 'DevMorado' }]} style={{ ...serif, left: 380, top: 764, fontSize: 98, color: '#5B3CC4' }} />
      {/* Garabato: arbolito de llaves y un corazón */}
      <svg width="300" height="260" style={{ position: 'absolute', left: 110, top: 690, overflow: 'visible' }}>
        <g fill="none" stroke="#2E8B57" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 120 20 L 70 100 L 100 100 L 50 180 L 190 180 L 140 100 L 170 100 Z" pathLength={1} strokeDasharray={`${garabato} 1`} />
          <path d="M 110 180 L 110 210 L 130 210 L 130 180" pathLength={1} strokeDasharray={`${garabato} 1`} stroke="#9A6B3A" />
        </g>
        <path
          transform="translate(-40 20)"
          d="M 230 60 C 230 40, 260 40, 260 62 C 260 40, 290 40, 290 60 C 290 84, 260 100, 260 110 C 260 100, 230 84, 230 60 Z"
          pathLength={1}
          fill={garabato > 0.95 ? `${C.rosa}55` : 'none'}
          stroke={C.rosa}
          strokeWidth="4.5"
          strokeDasharray={`${garabato} 1`}
        />
        <text x="120" y="150" textAnchor="middle" fontFamily="JetBrains Mono" fontWeight={700} fontSize="30" fill="#2E8B57" opacity={p01(t, 22.4, 22.7)}>
          {'{ }'}
        </text>
      </svg>
      <div style={{ position: 'absolute', left: 120, top: 1040, fontFamily: 'JetBrains Mono', fontWeight: 500, fontSize: 30, color: '#4A4270', whiteSpace: 'pre' }}>
        {pd.slice(0, nPd)}
        {t > 21.9 && t < 23.6 && Math.floor(t * 3) % 2 === 0 && <span style={{ color: C.tinta }}>▍</span>}
      </div>
    </div>
  );
};

const Carta: React.FC<{ t: number; dySobre: number }> = ({ t, dySobre }) => {
  const sube = p01(t, 13.9, 14.65, CON_VAIVEN);
  const asienta = p01(t, 14.65, 15.3, CON_FRENO);
  const sale = p01(t, 23.65, 24.3, { ...FIJAR, easing: easeIn });
  const enSobre = sube <= 0 ? dySobre : 0;
  const top = 840 + enSobre - sube * 590 + asienta * 80 - sale * 1700;
  const escala = 0.82 + asienta * 0.18 - sale * 0.25;
  const giro = -1.2 + asienta * 0.4 - sale * 14;
  const sy1 = p01(t, 14.75, 15.15, CON_VAIVEN);
  const sy2 = p01(t, 15.0, 15.42, CON_VAIVEN);
  const escalas = [1, sy1, sy2];
  const tops = [0, CARTA.panel, CARTA.panel + CARTA.panel * sy1];
  const altoTotal = CARTA.panel * (1 + sy1 + sy2);
  return (
    <div style={{ position: 'absolute', left: (W - CARTA.w) / 2, top, width: CARTA.w, height: CARTA.h, transform: `scale(${escala}) rotate(${giro}deg)`, transformOrigin: '50% 0' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: CARTA.w, height: altoTotal, borderRadius: 10, boxShadow: '0 40px 90px rgba(0,0,0,0.5)' }} />
      {escalas.map((sy, k) =>
        sy <= 0.001 ? null : (
          <div key={k} style={{ position: 'absolute', left: 0, top: tops[k], width: CARTA.w, height: CARTA.panel * sy, overflow: 'hidden', borderRadius: k === 0 ? '10px 10px 0 0' : k === 2 ? '0 0 10px 10px' : 0 }}>
            <div style={{ position: 'absolute', left: 0, top: 0, width: CARTA.w, height: CARTA.h, transform: `scaleY(${sy}) translateY(${-CARTA.panel * k}px)`, transformOrigin: '0 0' }}>
              <ContenidoCarta t={t} />
            </div>
            {/* Sombra del doblez mientras se abre */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: `linear-gradient(180deg, rgba(70,40,20,${(1 - sy) * 0.5}) 0%, rgba(70,40,20,${(1 - sy) * 0.15}) 100%)`,
                borderTop: k > 0 ? '1px solid rgba(120,90,50,0.18)' : undefined,
              }}
            />
          </div>
        ),
      )}
    </div>
  );
};

const EscenaCarta: React.FC<{ t: number }> = ({ t }) => {
  const sEntra = resorte(t, 12.6, { damping: 15, stiffness: 90, mass: 1 });
  const sal = p01(t, 14.55, 15.25, { ...FIJAR, easing: easeIn });
  const dySobre = (1 - sEntra) * 1300 + sal * 1900;
  const sobreVisible = t < 15.3;
  const giroSobre = (1 - sEntra) * -9 + sal * 12;
  const sello = p01(t, 13.42, 13.62);
  const tapa = interpolate(t, [13.55, 14.05], [0, 180], { ...FIJAR, easing: CON_VAIVEN.easing });
  const transformSobre = `translateY(${dySobre}px) rotate(${giroSobre}deg)`;
  const tapaAbierta = tapa >= 90;
  const Tapa = (
    <div
      style={{
        position: 'absolute',
        left: SOBRE.left,
        top: SOBRE.top,
        width: SOBRE.w,
        height: SOBRE.h,
        transform: transformSobre,
        transformOrigin: '50% 50%',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: SOBRE.w,
          height: 330,
          transformOrigin: '50% 0',
          transform: `perspective(1500px) rotateX(${tapa}deg)`,
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            clipPath: 'polygon(0 0, 100% 0, 50% 100%)',
            background: tapaAbierta ? 'linear-gradient(0deg, #6E3FC0, #4A2A8C)' : 'linear-gradient(180deg, #D7384B, #A81F33)',
          }}
        />
        {!tapaAbierta && sello < 1 && (
          <div
            style={{
              position: 'absolute',
              left: SOBRE.w / 2 - 58,
              top: 330 - 92,
              width: 116,
              height: 116,
              borderRadius: '50%',
              background: `radial-gradient(circle at 38% 32%, #D9C8FF 0%, ${C.morado} 35%, #6B3FD0 100%)`,
              boxShadow: '0 6px 16px rgba(0,0,0,0.4), inset 0 -4px 10px rgba(0,0,0,0.25)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: 'JetBrains Mono',
              fontWeight: 700,
              fontSize: 36,
              color: '#2B1563',
              opacity: 1 - sello,
              transform: `scale(${1 + sello * 0.5}) rotate(${sello * 25}deg)`,
            }}
          >
            {'</>'}
          </div>
        )}
      </div>
    </div>
  );
  return (
    <AbsoluteFill>
      {/* Fondo del sobre */}
      {sobreVisible && <div style={{ position: 'absolute', left: SOBRE.left, top: SOBRE.top, width: SOBRE.w, height: SOBRE.h, transform: transformSobre, borderRadius: 14, background: '#7E1A2C', boxShadow: '0 40px 90px rgba(0,0,0,0.55)' }} />}
      {sobreVisible && tapaAbierta && Tapa}
      <Carta t={t} dySobre={dySobre} />
      {/* Frente del sobre (bolsillo) */}
      {sobreVisible && <svg
        width={SOBRE.w}
        height={SOBRE.h}
        style={{ position: 'absolute', left: SOBRE.left, top: SOBRE.top, transform: transformSobre, overflow: 'visible' }}
      >
        <defs>
          <linearGradient id="sobreG" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#D23447" />
            <stop offset="1" stopColor="#A41F31" />
          </linearGradient>
        </defs>
        <path d={`M0 14 Q0 0 14 0 L400 292 L786 0 Q800 0 800 14 L800 506 Q800 520 786 520 L14 520 Q0 520 0 506 Z`} fill="url(#sobreG)" />
        <path d="M0 520 L340 262 M800 520 L460 262" stroke="rgba(0,0,0,0.14)" strokeWidth="3" />
        <rect x="6" y="6" width="788" height="508" rx="12" fill="none" stroke={C.oro} strokeOpacity="0.45" strokeWidth="3" strokeDasharray="14 10" />
        <text x="230" y="418" fontFamily="Instrument Serif" fontStyle="italic" fontSize="50" fill="#FCEBD7">
          Para: la comunidad
        </text>
        <text x="232" y="466" fontFamily="JetBrains Mono" fontWeight={500} fontSize="26" fill="#FCD9C0" opacity="0.85">
          de: {marca.handle}
        </text>
      </svg>}
      {!tapaAbierta && Tapa}
      {/* Chispas del sello al romperse */}
      {t > 13.42 && t < 14.3 &&
        Array.from({ length: 14 }, (_, i) => {
          const tau = t - 13.42;
          const ang = (i / 14) * Math.PI * 2;
          const d = 40 + tau * 420;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: W / 2 + Math.cos(ang) * d - 5,
                top: SOBRE.top + 330 - 34 + Math.sin(ang) * d + tau * tau * 200 + dySobre - 5,
                width: 10,
                height: 10,
                borderRadius: 5,
                background: i % 2 ? C.oro : C.morado,
                boxShadow: `0 0 10px ${i % 2 ? C.oro : C.morado}`,
                opacity: 1 - tau / 0.88,
              }}
            />
          );
        })}
    </AbsoluteFill>
  );
};

// ── Escena 3: ¡Feliz Navidad! ────────────────────────────────────────────────────────────────
const FUEGOS = [
  { t: 24.3, x: 230, y: 300, c: C.oro },
  { t: 24.65, x: 850, y: 250, c: C.rosa },
  { t: 25.2, x: 540, y: 150, c: C.menta },
  { t: 26.4, x: 180, y: 620, c: C.morado },
  { t: 27.6, x: 900, y: 560, c: C.azul },
];
const Fuegos: React.FC<{ t: number }> = ({ t }) => (
  <>
    {FUEGOS.map((f, k) => {
      const tau = t - f.t;
      if (tau < 0 || tau > 1.6) return null;
      return Array.from({ length: 30 }, (_, i) => {
        const ang = (i / 30) * Math.PI * 2 + random(`fa${k}${i}`) * 0.2;
        const v = 260 + random(`fv${k}${i}`) * 180;
        const d = v * (1 - Math.exp(-tau * 2.6)) / 1.3;
        const x = f.x + Math.cos(ang) * d;
        const y = f.y + Math.sin(ang) * d + 90 * tau * tau;
        const col = i % 3 === 0 ? '#FFFFFF' : f.c;
        return (
          <div
            key={`${k}-${i}`}
            style={{
              position: 'absolute',
              left: x - 4,
              top: y - 4,
              width: 8,
              height: 8,
              borderRadius: 4,
              background: col,
              boxShadow: `0 0 12px ${col}, 0 0 24px ${f.c}`,
              opacity: Math.max(0, 1 - tau / 1.6) * (0.75 + 0.25 * Math.sin(tau * 30 + i)),
            }}
          />
        );
      });
    })}
  </>
);

const TituloLetras: React.FC<{ t: number; texto: string; top: number; desde: number }> = ({ t, texto, top, desde }) => (
  <div style={{ position: 'absolute', left: 0, right: 0, top, display: 'flex', justifyContent: 'center' }}>
    {[...texto].map((ch, i) => {
      const s = resorte(t, desde + i * 0.055, { damping: 10, stiffness: 160, mass: 0.8 });
      const col = BRILLOS[i % BRILLOS.length];
      const balanceo = Math.sin(t * 2.2 + i * 0.9) * 3;
      return (
        <span
          key={i}
          style={{
            display: 'inline-block',
            fontFamily: 'Bricolage Grotesque',
            fontWeight: 800,
            fontSize: 168,
            lineHeight: 1,
            color: '#FFF8EE',
            textShadow: `0 7px 0 ${col}, 0 0 34px ${col}AA`,
            opacity: Math.min(1, s * 1.5),
            transform: `translateY(${(1 - s) * -380}px) rotate(${balanceo + (1 - s) * 30}deg)`,
            transformOrigin: '50% 0',
          }}
        >
          {ch}
        </span>
      );
    })}
  </div>
);

export const Regalo: React.FC<{ x: number; y: number; w: number; h: number; color: string; cinta: string; etiqueta: string; desde: number; t: number }> = ({
  x,
  y,
  w,
  h,
  color,
  cinta,
  etiqueta,
  desde,
  t,
}) => {
  const s = resorte(t, desde, { damping: 9, stiffness: 200, mass: 0.7 });
  if (s <= 0) return null;
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, transform: `scale(${s})`, transformOrigin: '50% 100%' }}>
      <div style={{ position: 'absolute', inset: 0, top: 14, borderRadius: 8, background: `linear-gradient(180deg, ${color}, ${color}CC)`, boxShadow: `0 10px 20px rgba(0,0,0,0.4), 0 0 20px ${color}44` }} />
      <div style={{ position: 'absolute', left: -6, right: -6, top: 4, height: 26, borderRadius: 6, background: color, filter: 'brightness(1.12)' }} />
      <div style={{ position: 'absolute', left: w / 2 - 9, width: 18, top: 4, bottom: 0, background: cinta }} />
      <div style={{ position: 'absolute', left: w / 2 - 34, top: -22, width: 32, height: 26, borderRadius: '50% 50% 10% 50%', border: `6px solid ${cinta}`, transform: 'rotate(-20deg)' }} />
      <div style={{ position: 'absolute', left: w / 2 + 2, top: -22, width: 32, height: 26, borderRadius: '50% 50% 50% 10%', border: `6px solid ${cinta}`, transform: 'rotate(20deg)' }} />
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: h / 2 + 2,
          textAlign: 'center',
          fontFamily: 'JetBrains Mono',
          fontWeight: 700,
          fontSize: 22,
          color: '#fff',
          textShadow: '0 2px 4px rgba(0,0,0,0.5)',
        }}
      >
        {etiqueta}
      </div>
    </div>
  );
};

/** Gorro navideño en coordenadas de la ilustración de cuerpo completo (290×714). */
export const GorroNavidad = (
  <g transform="rotate(-9 150 40)">
    <defs>
      <linearGradient id="gorroRojo" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#E8384D" />
        <stop offset="1" stopColor="#A11A2D" />
      </linearGradient>
      <radialGradient id="pompon" cx="40%" cy="35%" r="65%">
        <stop offset="0" stopColor="#FFFFFF" />
        <stop offset="1" stopColor="#D9DDEA" />
      </radialGradient>
    </defs>
    <path d="M 98 44 C 104 -2, 146 -40, 198 -40 C 232 -40, 254 -14, 262 22 L 247 28 C 238 4, 222 -8, 204 -6 C 200 14, 204 32, 208 44 Z" fill="url(#gorroRojo)" />
    <path d="M 120 18 C 136 -12, 166 -30, 196 -30" fill="none" stroke="#FF8A98" strokeOpacity="0.55" strokeWidth="5" strokeLinecap="round" />
    <circle cx="255" cy="32" r="17" fill="url(#pompon)" />
    <rect x="86" y="30" width="134" height="30" rx="15" fill="url(#pompon)" />
  </g>
);

const EscenaFinal: React.FC<{ t: number }> = ({ t }) => {
  const { fps } = useVideoConfig();
  const comunidad = p01(t, 25.0, 25.7, CON_FRENO_EXPO);
  const arbol = resorte(t, 24.7, RESORTE.vivo);
  const boton = resorte(t, T_BOTON, { damping: 9, stiffness: 190, mass: 0.7 });
  const pulso = t > T_BOTON + 0.6 ? 1 + Math.sin((t - T_BOTON) * 5) * 0.025 : 1;
  const sub = PALABRAS.slice(PALABRAS.findIndex((p) => p.texto === 'Que'));
  const escalaArbol = 0.56;
  return (
    <AbsoluteFill>
      <Fuegos t={t} />
      <TituloLetras t={t} texto="¡Feliz" top={150} desde={24.32} />
      <TituloLetras t={t} texto="Navidad!" top={305} desde={24.6} />
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 462,
          textAlign: 'center',
          fontFamily: 'Instrument Serif',
          fontStyle: 'italic',
          fontSize: 96,
          lineHeight: 1,
          color: C.oro,
          textShadow: `0 0 30px ${C.oro}88`,
          clipPath: `inset(0 ${(1 - comunidad) * 100}% 0 0)`,
        }}
      >
        comunidad
      </div>
      <div
        style={{
          position: 'absolute',
          left: 40,
          right: 40,
          top: 578,
          textAlign: 'center',
          fontFamily: 'Plus Jakarta Sans',
          fontWeight: 700,
          fontSize: 34,
          color: C.texto,
          whiteSpace: 'nowrap',
        }}
      >
        {sub.map((p, i) => {
          const a = p01(t, p.inicio - 0.05, p.inicio + 0.2);
          const resalta = i >= 5;
          return (
            <span key={i} style={{ display: 'inline-block', marginRight: 10, opacity: a, color: resalta ? C.menta : undefined, transform: `translateY(${(1 - a) * 10}px)` }}>
              {p.texto.replace('.', '')}
            </span>
          );
        })}
        <span style={{ display: 'inline-block', color: C.menta, opacity: p01(t, 28.3, 28.5), transform: `scale(${0.5 + 0.5 * p01(t, 28.3, 28.6)})` }}>✓</span>
      </div>
      {/* El árbol de código, ya decorado */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: W,
          height: 1920,
          transformOrigin: '0 0',
          transform: `translate(${300 - ARBOL.cx * escalaArbol}px, ${830 - (ESTRELLA.y - 70) * escalaArbol + (1 - arbol) * 300}px) scale(${escalaArbol})`,
          opacity: Math.min(1, arbol * 1.4),
        }}
      >
        <ArbolCodigo t={t} final />
      </div>
      <Regalo t={t} desde={26.0} x={110} y={1262} w={118} h={96} color={C.morado} cinta={C.oro} etiqueta="</>" />
      <Regalo t={t} desde={26.18} x={250} y={1236} w={100} h={122} color={C.rosa} cinta="#FFF3D6" etiqueta="2027" />
      <Regalo t={t} desde={26.36} x={372} y={1276} w={112} h={82} color={C.azul} cinta={C.rosa} etiqueta="♥" />
      {/* Botón de seguir */}
      {boton > 0 && (
        <div style={{ position: 'absolute', left: 70, top: 1412, width: 470, display: 'flex', justifyContent: 'center', transform: `scale(${boton * pulso})`, transformOrigin: '50% 50%' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              padding: '20px 32px',
              borderRadius: 60,
              background: `linear-gradient(135deg, ${C.morado}, #7B4BD6)`,
              boxShadow: `0 14px 36px rgba(123,75,214,0.55), 0 0 0 3px rgba(255,255,255,0.15) inset`,
              fontFamily: 'Plus Jakarta Sans',
              fontWeight: 800,
              fontSize: 36,
              color: '#fff',
            }}
          >
            <span>Sígueme</span>
            <span style={{ fontFamily: 'JetBrains Mono', fontWeight: 700, fontSize: 30, opacity: 0.92 }}>{marca.handle}</span>
          </div>
        </div>
      )}
      <Sequence from={Math.round((25.4 - 24.0) * fps)} layout="none">
        <CuerpoCompleto cuerpo={marca.personaje.cuerpo} acento={C.morado} enBoton={T_BOTON - 25.4} accesorio={GorroNavidad} />
      </Sequence>
    </AbsoluteFill>
  );
};

// ── Sonido ───────────────────────────────────────────────────────────────────────────────────
const SONIDOS: { t: number; src: string; vol: number }[] = (() => {
  const s: { t: number; src: string; vol: number }[] = [];
  for (let n = 0; n < TOTAL_CODIGO; n += 3) s.push({ t: tiempoCaracter(n), src: 'sfx/tecla.wav', vol: 0.22 });
  for (let n = 0; n < 13; n += 3) s.push({ t: 4.05 + n * 0.03, src: 'sfx/tecla.wav', vol: 0.2 });
  for (let k = 0; k < FILAS_CONSOLA; k++) s.push({ t: T_FILA(k), src: 'sfx/cc0/select_001.wav', vol: 0.18 });
  s.push({ t: 7.45, src: 'sfx/whoosh.wav', vol: 0.28 }, { t: 7.55, src: 'sfx/morph.wav', vol: 0.4 });
  GUIRNALDAS.forEach((g) => s.push({ t: g.inicio, src: 'sfx/brillo.wav', vol: 0.18 }));
  ESFERAS.forEach((e, i) => i % 2 === 0 && s.push({ t: e.inicio, src: 'sfx/pop.wav', vol: 0.2 }));
  s.push({ t: T_ESTRELLA, src: 'sfx/cc0/swish-3.wav', vol: 0.3 });
  s.push({ t: T_ESTRELLA + 0.42, src: 'sfx/exito.wav', vol: 0.42 }, { t: T_ESTRELLA + 0.45, src: 'sfx/brillo.wav', vol: 0.35 });
  s.push({ t: 11.95, src: 'sfx/whoosh.wav', vol: 0.4 });
  s.push({ t: 12.65, src: 'sfx/cc0/swish-6.wav', vol: 0.3 });
  s.push({ t: 13.42, src: 'sfx/pop.wav', vol: 0.42 }, { t: 13.55, src: 'sfx/cc0/bookFlip3.wav', vol: 0.45 });
  s.push({ t: 13.95, src: 'sfx/cc0/swish-4.wav', vol: 0.28 }, { t: 14.75, src: 'sfx/cc0/bookFlip3.wav', vol: 0.3 });
  s.push({ t: 21.1, src: 'sfx/brillo.wav', vol: 0.16 });
  for (let n = 0; n < 30; n += 3) s.push({ t: 22.0 + n * (1.1 / 30), src: 'sfx/tecla.wav', vol: 0.18 });
  s.push({ t: 23.65, src: 'sfx/whoosh.wav', vol: 0.4 });
  FUEGOS.forEach((f, i) => s.push({ t: f.t, src: 'sfx/brillo.wav', vol: i < 3 ? 0.3 : 0.18 }));
  s.push({ t: 24.75, src: 'sfx/cc0/impactSoft_heavy_000.wav', vol: 0.28 });
  [26.0, 26.18, 26.36].forEach((x) => s.push({ t: x, src: 'sfx/pop.wav', vol: 0.22 }));
  s.push({ t: T_BOTON, src: 'sfx/cc0/select_002.wav', vol: 0.3 });
  return s;
})();

const volumenMusica = (t: number) => {
  const enVoz = Math.max(...VENTANAS_VOZ.map(([a, b]) => interpolate(t, [a - 0.35, a, b, b + 0.5], [0, 1, 1, 0], FIJAR)));
  return 0.3 - 0.17 * enVoz;
};

export const Navidad: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const flash1 = interpolate(t, [12.3, 12.6, 13.1], [0, 1, 0], FIJAR);
  const flash2 = interpolate(t, [23.95, 24.15, 24.55], [0, 0.65, 0], FIJAR);
  const entrada = p01(t, 0, 0.6);
  return (
    <AbsoluteFill style={{ background: '#08071C', overflow: 'hidden' }}>
      <Cielo t={t} />
      <Nieve t={t} capa="fondo" />
      {t < 12.7 && <EscenaArbol t={t} />}
      {t >= 12.4 && t < 24.4 && <EscenaCarta t={t} />}
      {t >= 24.0 && (
        <Sequence from={24 * FPS} layout="none">
          <EscenaFinal t={t} />
        </Sequence>
      )}
      <Nieve t={t} capa="frente" />
      {/* Viñeta, destellos de transición y fundido de entrada */}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(0,0,0,0.45) 100%)' }} />
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 26%, #FFF6DA 0%, ${C.oro} 40%, #FFE9C2 100%)`, opacity: flash1 }} />
      <AbsoluteFill style={{ background: '#FFF8EE', opacity: flash2 }} />
      <AbsoluteFill style={{ background: '#000', opacity: 1 - entrada }} />

      <Audio src={staticFile('navidad/musica.wav')} volume={(f) => volumenMusica(f / FPS)} />
      {TRAMOS.map((tr, i) => (
        <Sequence key={i} from={Math.round(tr.en * FPS)} durationInFrames={Math.round((tr.hasta - tr.desde) * FPS) + 3}>
          <Audio src={staticFile('navidad/voz.mp3')} trimBefore={Math.round(tr.desde * FPS)} trimAfter={Math.round(tr.hasta * FPS)} />
        </Sequence>
      ))}
      {SONIDOS.map((s, i) => (
        <Sequence key={`s${i}`} from={Math.round(s.t * FPS)} durationInFrames={FPS * 3}>
          <Audio src={staticFile(s.src)} volume={s.vol} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

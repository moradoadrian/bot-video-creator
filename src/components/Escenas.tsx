/**
 * Escenas animadas para las noticias: objetos que actúan en vez de tarjetas que solo aparecen.
 * Un celular que vibra con notificaciones, una cifra que cuenta con su medidor, el titular de la
 * fuente que se escribe y se subraya, barras que crecen, una alerta del sistema y una terminal.
 *
 * Igual que los diagramas: cada momento ocurre cuando la voz dice su clave (`ms`, en segundos del bloque).
 * El objeto ya está en pantalla desde el inicio y "actúa" en su momento, para que nunca haya un hueco vacío.
 * Se dibujan a 885×900 y se escalan al espacio que les toque (en el gancho es más chico).
 */
import React from 'react';
import { interpolate } from 'remotion';
import { formatoCifra, textoCifra } from '../cifras';
import { BORDE, EDITOR, FONDO, MONO, SIN_LIGADURAS, TENUE, TEXTO, TINTA, TITULO } from '../temaCodigo';
import { NivelAlerta, Visual } from '../types';
import { AnotacionMano } from './AnotacionMano';
import { Dispositivo3D } from './Dispositivo3D';
import { Escala, Tendencia } from './EscenasDatos';
import { DiffCodigo, Timeline } from './EscenasExtra';
import { ChatIA, CitaEditorial, Mapa3D, RepoGitHub } from './EscenasTech';
import { MorphCodigo } from './MorphCodigo';
import { Particulas } from './Movimiento';
import { Ctx, entrada, fijar, panelGlass, sacudida } from './visualComun';

export const ANCHO_ESCENA = 885;
export const ALTO_ESCENA = 900;

type Base = { ms: number[]; c: Ctx; paleta: string[]; acento: string };

const easeOut = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;
/** Cursor de texto que parpadea dos veces por segundo. */
const parpadea = (c: Ctx) => Math.floor(c.t * 2) % 2 === 0;

/** Colores de estado: todos salen de la paleta de la marca. */
const COLOR_NIVEL: Record<NivelAlerta, string> = { peligro: '#FF7A8A', aviso: '#FFB454', info: '#6CC4FF' };
const VERDE = '#7FD1B9';
const ROJO = '#FF7A8A';

/** Escala la escena de 885×900 al espacio disponible, centrada. */
export const Ajuste: React.FC<{ ancho: number; alto: number; children: React.ReactNode }> = ({ ancho, alto, children }) => {
  const k = Math.min(1, ancho / ANCHO_ESCENA, alto / ALTO_ESCENA);
  return (
    <div style={{ position: 'relative', width: ancho, height: alto }}>
      <div
        style={{
          position: 'absolute',
          left: (ancho - ANCHO_ESCENA * k) / 2,
          top: (alto - ALTO_ESCENA * k) / 2,
          width: ANCHO_ESCENA,
          height: ALTO_ESCENA,
          transform: `scale(${k})`,
          transformOrigin: '0 0',
        }}
      >
        {children}
      </div>
    </div>
  );
};

/** Ventana que entra al inicio del bloque inclinada hacia atrás y se endereza. */
const entradaVentana = (c: Ctx): React.CSSProperties => {
  const s = entrada(c, 0.05, 120);
  return {
    opacity: Math.min(1, s * 1.6),
    transform: `perspective(1400px) translateY(${(1 - s) * 80}px) rotateX(${(1 - s) * 22}deg) scale(${0.9 + 0.1 * s})`,
  };
};

const Puntos: React.FC = () => (
  <div style={{ display: 'flex', gap: 12 }}>
    {['#FF7A8A', '#FFB454', '#7FD1B9'].map((c) => (
      <div key={c} style={{ width: 18, height: 18, borderRadius: 9, background: c }} />
    ))}
  </div>
);

// ─────────────────────────────── Celular ───────────────────────────────

/**
 * Un celular que flota girado; la pantalla se enciende justo antes de la primera notificación.
 * Cada notificación cae desde arriba, el teléfono vibra y salen ondas por los lados.
 */
export const Celular: React.FC<Base & { v: Extract<Visual, { tipo: 'celular' }> }> = ({ v, ms, c, acento, paleta }) => {
  const W = 470;
  const H = 880;
  const s = entrada(c, 0.05, 110);
  const tPrende = Math.max(0.15, ms[0] - 0.45);
  const encendido = interpolate(c.t, [tPrende, tPrende + 0.3], [0, 1], fijar);
  const vibra = ms.reduce((a, m) => a + sacudida(c.t, m, 0.4, 7, 95), 0);
  const flota = Math.sin(c.t * 1.3) * 10;
  const giro = -9 + Math.sin(c.t * 0.7) * 2;
  return (
    <div style={{ position: 'relative', width: ANCHO_ESCENA, height: ALTO_ESCENA }}>
      {/* Ondas de vibración a los lados, una tanda por notificación */}
      <svg width={ANCHO_ESCENA} height={ALTO_ESCENA} style={{ position: 'absolute', inset: 0 }}>
        {ms.flatMap((m, i) =>
          [0, 0.12].map((retraso, k) => {
            const p = (c.t - m - retraso) / 0.7;
            if (p < 0 || p > 1) return null;
            const r = 40 + p * 90;
            return [-1, 1].map((lado) => (
              <path
                key={`${i}-${k}-${lado}`}
                d={`M ${442 + lado * (W / 2 + 10)} ${430 - r} A ${r} ${r} 0 0 ${lado > 0 ? 1 : 0} ${442 + lado * (W / 2 + 10)} ${430 + r}`}
                fill="none"
                stroke={acento}
                strokeWidth={8 * (1 - p)}
                strokeLinecap="round"
                opacity={1 - p}
              />
            ));
          }),
        )}
      </svg>
      <div
        style={{
          position: 'absolute',
          left: (ANCHO_ESCENA - W) / 2,
          top: (ALTO_ESCENA - H) / 2,
          width: W,
          height: H,
          opacity: Math.min(1, s * 1.5),
          transform: `perspective(1600px) translate(${vibra}px, ${(1 - s) * 200 + flota}px) rotateY(${giro + (1 - s) * -30}deg) rotateX(${(1 - s) * 25}deg) rotate(${vibra * 0.15}deg)`,
        }}
      >
        {/* Cuerpo */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 72,
            background: '#0B0918',
            border: '3px solid rgba(244,241,255,0.2)',
            boxShadow: `0 50px 90px rgba(0,0,0,0.55), 0 0 ${70 * encendido}px ${acento}44`,
          }}
        />
        {/* Botones laterales */}
        {[180, 260, 340].map((y, i) => (
          <div key={y} style={{ position: 'absolute', [i ? 'left' : 'right']: -7, top: y, width: 7, height: i ? 60 : 110, borderRadius: 4, background: '#2A2545' }} />
        ))}
        {/* Pantalla */}
        <div style={{ position: 'absolute', inset: 14, borderRadius: 58, overflow: 'hidden', background: EDITOR }}>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: `radial-gradient(circle at 20% 15%, ${paleta[0]}55 0%, transparent 55%), radial-gradient(circle at 85% 80%, ${paleta[1 % paleta.length]}44 0%, transparent 55%), ${EDITOR}`,
            }}
          />
          {/* Barra de estado */}
          <div style={{ position: 'absolute', top: 22, left: 40, right: 40, display: 'flex', justifyContent: 'space-between', fontFamily: TEXTO, fontWeight: 800, fontSize: 24, color: TINTA }}>
            <span>10:24</span>
            <span style={{ display: 'flex', gap: 5, alignItems: 'flex-end' }}>
              {[10, 15, 20, 25].map((h) => (
                <span key={h} style={{ width: 6, height: h, borderRadius: 2, background: TINTA }} />
              ))}
              <span style={{ marginLeft: 8, width: 40, height: 20, borderRadius: 6, border: `2px solid ${TINTA}`, padding: 2, boxSizing: 'border-box' }}>
                <span style={{ display: 'block', width: '70%', height: '100%', borderRadius: 2, background: VERDE }} />
              </span>
            </span>
          </div>
          {/* Isla */}
          <div style={{ position: 'absolute', top: 16, left: '50%', width: 130, height: 38, marginLeft: -65, borderRadius: 19, background: '#000' }} />
          {/* Reloj de la pantalla de bloqueo */}
          <div style={{ position: 'absolute', top: 92, left: 0, right: 0, textAlign: 'center', fontFamily: TITULO, fontWeight: 800, fontSize: 112, lineHeight: 1, color: TINTA }}>
            10:24
          </div>
          {/* Notificaciones */}
          <div style={{ position: 'absolute', top: 260, left: 16, right: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
            {v.notificaciones.map((n, i) => {
              const sn = entrada(c, ms[i], 200);
              if (sn <= 0) return null;
              const nueva = interpolate(c.t, [ms[i], ms[i] + 1.2], [1, 0], fijar);
              return (
                <div
                  key={i}
                  style={{
                    background: 'rgba(36,31,68,0.92)',
                    border: `2px solid ${nueva > 0.02 ? acento : 'rgba(244,241,255,0.1)'}`,
                    boxShadow: `0 12px 30px rgba(0,0,0,0.35), 0 0 ${40 * nueva}px ${acento}88`,
                    borderRadius: 30,
                    padding: '18px 20px',
                    opacity: Math.min(1, sn * 1.6),
                    transform: `translateY(${(1 - sn) * -140}px) scale(${0.9 + 0.1 * sn})`,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 11,
                        background: acento,
                        color: FONDO,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontFamily: TITULO,
                        fontWeight: 800,
                        fontSize: 26,
                      }}
                    >
                      {v.app.trim()[0]?.toUpperCase()}
                    </div>
                    <div style={{ flex: 1, fontFamily: MONO, fontWeight: 700, fontSize: 20, letterSpacing: 1.5, color: TENUE, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {v.app}
                    </div>
                    <div style={{ fontFamily: TEXTO, fontWeight: 800, fontSize: 20, color: TENUE }}>ahora</div>
                  </div>
                  <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 30, lineHeight: 1.08, color: TINTA }}>{n.titulo}</div>
                  <div style={{ fontFamily: TEXTO, fontWeight: 800, fontSize: 24, lineHeight: 1.2, color: TENUE, marginTop: 4 }}>{n.texto}</div>
                </div>
              );
            })}
          </div>
          {/* Apagada hasta que llega la primera notificación, con un destello al encender */}
          <div style={{ position: 'absolute', inset: 0, background: '#05040C', opacity: 1 - encendido }} />
          <div style={{ position: 'absolute', inset: 0, background: '#FFFFFF', opacity: Math.sin(Math.PI * encendido) * 0.18 }} />
          {/* Reflejo del vidrio */}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(125deg, rgba(255,255,255,0.09) 0%, transparent 32%, transparent 70%, rgba(255,255,255,0.04) 100%)' }} />
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────── Cifra ───────────────────────────────

export const DUR_CUENTA = 1.6;

/**
 * Un medidor circular con marcas alrededor. Cuando la voz dice la clave, la cifra cuenta desde cero,
 * el arco se llena (hasta la proporción, si hay `maximo`) y al terminar late y suelta chispas.
 */
export const Cifra: React.FC<Base & { v: Extract<Visual, { tipo: 'cifra' }> }> = ({ v, ms, c, acento, paleta }) => {
  const CX = 442;
  const CY = 350;
  const R = 270;
  const t0 = ms[0];
  const s = entrada(c, 0.05, 130);
  const p = easeOut((c.t - t0) / DUR_CUENTA);
  const proporcion = v.maximo ? Math.min(1, v.valor / v.maximo) : 1;
  const arco = p * proporcion;
  const fin = t0 + DUR_CUENTA;
  const latido = c.t >= fin ? Math.exp(-(c.t - fin) * 5) * Math.sin(Math.min(Math.PI, (c.t - fin) * 14)) * 0.08 : 0;
  const decimales = v.decimales ?? 0;
  const numero = `${v.prefijo ?? ''}${formatoCifra(v.valor * p, decimales)}${v.sufijo ?? ''}`;
  const largo = textoCifra(v).length;
  const fs = Math.min(150, 430 / (largo * 0.56));
  const circ = 2 * Math.PI * R;
  return (
    <div style={{ position: 'relative', width: ANCHO_ESCENA, height: ALTO_ESCENA, opacity: Math.min(1, s * 1.6), transform: `scale(${0.85 + 0.15 * s})` }}>
      <svg width={ANCHO_ESCENA} height={720} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        {/* Órbita punteada que gira despacio */}
        <circle cx={CX} cy={CY} r={R + 80} fill="none" stroke={`${acento}55`} strokeWidth={3} strokeDasharray="4 18" transform={`rotate(${c.t * 12} ${CX} ${CY})`} />
        {/* Marcas: se encienden cuando el arco pasa por ellas */}
        {Array.from({ length: 60 }, (_, i) => {
          const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
          const encendida = i / 60 < arco;
          const r1 = R + 30;
          const r2 = R + (i % 5 === 0 ? 58 : 46);
          return (
            <line
              key={i}
              x1={CX + Math.cos(a) * r1}
              y1={CY + Math.sin(a) * r1}
              x2={CX + Math.cos(a) * r2}
              y2={CY + Math.sin(a) * r2}
              stroke={encendida ? acento : 'rgba(244,241,255,0.14)'}
              strokeWidth={i % 5 === 0 ? 6 : 4}
              strokeLinecap="round"
            />
          );
        })}
        <circle cx={CX} cy={CY} r={R} fill={EDITOR} stroke={BORDE} strokeWidth={34} />
        <circle
          cx={CX}
          cy={CY}
          r={R}
          fill="none"
          stroke={acento}
          strokeWidth={34}
          strokeLinecap="round"
          strokeDasharray={`${circ * arco} ${circ}`}
          transform={`rotate(-90 ${CX} ${CY})`}
          style={{ filter: `drop-shadow(0 0 ${14 + 30 * latido * 10}px ${acento})` }}
          opacity={arco > 0.002 ? 1 : 0}
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          left: CX - R + 40,
          width: (R - 40) * 2,
          top: CY - fs * 0.62,
          textAlign: 'center',
          fontFamily: TITULO,
          fontWeight: 800,
          fontSize: fs,
          lineHeight: 1.2,
          color: c.t >= t0 ? TINTA : TENUE,
          fontVariantNumeric: 'tabular-nums',
          whiteSpace: 'nowrap',
          transform: `scale(${1 + latido})`,
        }}
      >
        {numero}
      </div>
      <Particulas desde={fin} x={CX} y={CY} colores={[acento, ...paleta]} semilla={`cifra-${v.texto}`} cantidad={30} fuerza={1.6} />
      <div style={{ position: 'absolute', top: 720, left: 0, right: 0, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 60, lineHeight: 1.0, color: TINTA }}>{v.texto}</div>
        {v.detalle && <div style={{ fontFamily: TEXTO, fontWeight: 800, fontSize: 36, color: TENUE }}>{v.detalle}</div>}
      </div>
    </div>
  );
};

// ─────────────────────────────── Titular ───────────────────────────────

export const LETRAS_POR_SEG = 38;

/** Cuándo empieza a escribirse el titular, cuánto tarda y cuándo pasa el marcador (Infinity si no hay subrayado). */
export const tiemposTitular = (v: Extract<Visual, { tipo: 'titular' }>, ms: number[]) => {
  const tEscribe = ms[0] + 0.2;
  const durEscribe = v.titular.length / LETRAS_POR_SEG;
  return { tEscribe, durEscribe, tMarca: v.subrayar ? Math.max(ms[1] ?? 0, tEscribe + durEscribe) : Infinity };
};

/**
 * El titular de la fuente en una ventana de navegador: se escribe solo cuando la voz nombra el medio,
 * y cuando dice lo subrayado pasa un marcador del color de acento por encima.
 */
export const Titular: React.FC<Base & { v: Extract<Visual, { tipo: 'titular' }> }> = ({ v, ms, c, acento }) => {
  const { tEscribe, durEscribe, tMarca } = tiemposTitular(v, ms);
  const visibles = Math.floor(Math.max(0, c.t - tEscribe) * LETRAS_POR_SEG);
  const escribiendo = c.t >= tEscribe && visibles < v.titular.length;
  const marca = easeOut((c.t - tMarca) / 0.45);
  const iMarca = v.subrayar ? v.titular.indexOf(v.subrayar) : -1;
  const partes =
    iMarca >= 0
      ? [
          { texto: v.titular.slice(0, iMarca), desde: 0, marcada: false },
          { texto: v.subrayar!, desde: iMarca, marcada: true },
          { texto: v.titular.slice(iMarca + v.subrayar!.length), desde: iMarca + v.subrayar!.length, marcada: false },
        ]
      : [{ texto: v.titular, desde: 0, marcada: false }];
  const resumen = interpolate(c.t, [tEscribe + durEscribe, tEscribe + durEscribe + 0.4], [0, 1], fijar);
  return (
    <div style={{ position: 'relative', width: ANCHO_ESCENA, height: ALTO_ESCENA, display: 'flex', alignItems: 'center' }}>
      <div style={{ width: '100%', ...panelGlass(acento, true, 30), overflow: 'hidden', ...entradaVentana(c) }}>
        {/* Barra del navegador */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 22, padding: '20px 26px', borderBottom: `2px solid ${BORDE}`, background: 'rgba(244,241,255,0.03)' }}>
          <Puntos />
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 12, background: 'rgba(244,241,255,0.07)', borderRadius: 999, padding: '10px 22px', fontFamily: MONO, fontWeight: 500, fontSize: 24, color: TENUE }}>
            <svg width={18} height={22} viewBox="0 0 18 22">
              <rect x={1} y={9} width={16} height={12} rx={3} fill={VERDE} />
              <path d="M4.5 9 V6 a4.5 4.5 0 0 1 9 0 V9" fill="none" stroke={VERDE} strokeWidth={2.5} />
            </svg>
            {v.medio}
          </div>
        </div>
        <div style={{ padding: '38px 44px 44px', display: 'flex', flexDirection: 'column', gap: 26 }}>
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 26, letterSpacing: 3, color: acento, textTransform: 'uppercase' }}>{v.medio}</div>
          <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 60, lineHeight: 1.1, color: TINTA, minHeight: 66 * Math.ceil(v.titular.length / 24) }}>
            {partes.map((pt, i) => {
              const n = Math.max(0, Math.min(pt.texto.length, visibles - pt.desde));
              if (!n) return null;
              return (
                <span
                  key={i}
                  style={
                    pt.marcada
                      ? {
                          backgroundImage: `linear-gradient(transparent 52%, ${acento}AA 52%, ${acento}AA 92%, transparent 92%)`,
                          backgroundSize: `${marca * 100}% 100%`,
                          backgroundRepeat: 'no-repeat',
                          boxDecorationBreak: 'clone',
                          WebkitBoxDecorationBreak: 'clone',
                        }
                      : undefined
                  }
                >
                  {pt.texto.slice(0, n)}
                </span>
              );
            })}
            {(escribiendo || (c.t < tEscribe + durEscribe + 1 && parpadea(c))) && (
              <span style={{ display: 'inline-block', width: 6, height: 56, marginLeft: 4, verticalAlign: 'text-bottom', background: acento }} />
            )}
          </div>
          {v.resumen && <div style={{ fontFamily: TEXTO, fontWeight: 800, fontSize: 32, lineHeight: 1.25, color: TENUE, opacity: resumen }}>{v.resumen}</div>}
          {/* Renglones de relleno del artículo, con un brillo que los recorre */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 6 }}>
            {[100, 94, 68].map((w, i) => (
              <div
                key={w}
                style={{
                  width: `${w}%`,
                  height: 18,
                  borderRadius: 9,
                  background: `linear-gradient(90deg, rgba(244,241,255,0.07) ${((c.t * 40 + i * 15) % 140) - 40}%, rgba(244,241,255,0.16) ${((c.t * 40 + i * 15) % 140) - 20}%, rgba(244,241,255,0.07) ${(c.t * 40 + i * 15) % 140}%)`,
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────── Gráfica ───────────────────────────────

/**
 * Barras que brotan cuando la voz nombra cada una, con su valor contando arriba.
 * La destacada brilla en el color de acento y, cuando ya están todas, las demás se apagan un poco.
 */
export const Grafica: React.FC<Base & { v: Extract<Visual, { tipo: 'grafica' }> }> = ({ v, ms, c, acento, paleta }) => {
  const n = v.barras.length;
  const maximo = Math.max(...v.barras.map((b) => b.valor));
  const BASE = 720;
  const ALTO_MAX = 430;
  const X0 = 56;
  const ANCHO = ANCHO_ESCENA - 112;
  const hueco = n <= 4 ? 40 : 26;
  const anchoBarra = Math.min(150, (ANCHO - hueco * (n - 1)) / n);
  const inicioX = X0 + (ANCHO - (anchoBarra * n + hueco * (n - 1))) / 2;
  const tTodas = Math.max(...ms) + 0.5;
  const apagar = v.destacar !== undefined ? interpolate(c.t, [tTodas, tTodas + 0.4], [0, 1], fijar) : 0;
  const decimales = v.barras.some((b) => !Number.isInteger(b.valor)) ? 1 : 0;
  return (
    <div style={{ position: 'relative', width: ANCHO_ESCENA, height: ALTO_ESCENA, ...panelGlass(acento, true, 30), ...entradaVentana(c) }}>
      {(v.titulo || v.unidad) && (
        <div style={{ position: 'absolute', top: 44, left: 56, right: 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20 }}>
          <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 48, lineHeight: 1.05, color: TINTA }}>{v.titulo}</div>
          {v.unidad && (
            <div
              style={{
                fontFamily: MONO,
                fontWeight: 700,
                fontSize: 24,
                color: acento,
                background: `${acento}1A`,
                border: `1px solid ${acento}44`,
                borderRadius: 999,
                padding: '6px 16px',
                whiteSpace: 'nowrap',
              }}
            >
              {v.unidad}
            </div>
          )}
        </div>
      )}
      {/* Líneas guía */}
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <div key={f} style={{ position: 'absolute', left: X0, right: 56, top: BASE - ALTO_MAX * f, borderTop: '1.5px dashed rgba(244,241,255,0.09)' }} />
      ))}
      <div
        style={{
          position: 'absolute',
          left: X0,
          right: 56,
          top: BASE,
          height: 2,
          borderRadius: 2,
          background: 'linear-gradient(90deg, rgba(244,241,255,0.12), rgba(244,241,255,0.34), rgba(244,241,255,0.12))',
        }}
      />
      {v.barras.map((b, i) => {
        const sb = c.t < ms[i] ? 0 : entrada(c, ms[i], 140);
        const cuenta = easeOut((c.t - ms[i]) / 0.9);
        const destacada = v.destacar === i;
        const color = destacada ? acento : paleta[i % paleta.length];
        const h = Math.max(0, (b.valor / maximo) * ALTO_MAX * sb);
        const x = inicioX + i * (anchoBarra + hueco);
        const brillo = destacada ? 0.6 + 0.4 * Math.sin(c.t * 4.5) : 0;
        const tenue = destacada ? 1 : 1 - 0.34 * apagar;
        return (
          <React.Fragment key={i}>
            <div
              style={{
                position: 'absolute',
                left: x,
                width: anchoBarra,
                top: BASE - h,
                height: h,
                borderRadius: '18px 18px 4px 4px',
                background: `linear-gradient(180deg, ${color} 0%, ${color}CC 55%, ${color}66 100%)`,
                border: `1.5px solid ${destacada ? color : `${color}88`}`,
                borderBottom: 'none',
                boxShadow: destacada && sb > 0
                  ? `inset 0 2px 0 rgba(255,255,255,0.5), 0 0 ${24 + 22 * brillo}px ${color}88, 0 12px 28px rgba(0,0,0,0.4)`
                  : `inset 0 1.5px 0 rgba(255,255,255,0.3), 0 10px 24px rgba(0,0,0,0.32)`,
                opacity: tenue,
                boxSizing: 'border-box',
              }}
            />
            {sb > 0 && (
              <div
                style={{
                  position: 'absolute',
                  left: x - 40,
                  width: anchoBarra + 80,
                  top: BASE - h - 64,
                  textAlign: 'center',
                  fontFamily: TITULO,
                  fontWeight: 800,
                  fontSize: anchoBarra > 120 ? 48 : 38,
                  color: destacada ? acento : TINTA,
                  textShadow: destacada ? `0 0 24px ${acento}88` : 'none',
                  fontVariantNumeric: 'tabular-nums',
                  opacity: tenue,
                }}
              >
                {formatoCifra(b.valor * cuenta, decimales)}
              </div>
            )}
            {destacada && sb > 0 && (
              <>
                <AnotacionMano
                  forma="circulo"
                  ancho={146}
                  alto={78}
                  color={acento}
                  progreso={(c.t - (ms[i] + 0.45)) / 0.5}
                  grosor={4}
                  semilla={i + 19}
                  style={{
                    position: 'absolute',
                    left: x + anchoBarra / 2 - 73,
                    top: BASE - h - 77,
                  }}
                />
                <svg
                  width={34}
                  height={24}
                  viewBox="0 0 44 30"
                  style={{
                    position: 'absolute',
                    left: x + anchoBarra / 2 - 17,
                    top: BASE - h - 114 + Math.sin(c.t * 5.5) * 5,
                    filter: `drop-shadow(0 0 10px ${acento})`,
                  }}
                >
                  <path d="M6 6 H38 L22 25 Z" fill={acento} />
                </svg>
              </>
            )}
            <div
              style={{
                position: 'absolute',
                left: x - 28,
                width: anchoBarra + 56,
                top: BASE + 24,
                textAlign: 'center',
                fontFamily: TEXTO,
                fontWeight: 800,
                fontSize: anchoBarra > 120 ? 31 : 25,
                lineHeight: 1.15,
                color: destacada ? TINTA : TENUE,
                opacity: Math.max(0.45, Math.min(1, sb * 2)) * tenue,
              }}
            >
              {b.etiqueta}
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
};

// ─────────────────────────────── Alerta ───────────────────────────────

/** Triángulo de advertencia o círculo de información. */
const IconoAlerta: React.FC<{ nivel: NivelAlerta; color: string; tam: number }> = ({ nivel, color, tam }) =>
  nivel === 'info' ? (
    <svg width={tam} height={tam} viewBox="0 0 100 100">
      <circle cx={50} cy={50} r={46} fill={color} />
      <rect x={44} y={42} width={12} height={36} rx={6} fill={FONDO} />
      <circle cx={50} cy={27} r={7} fill={FONDO} />
    </svg>
  ) : (
    <svg width={tam} height={tam} viewBox="0 0 100 100">
      <path d="M50 6 L96 88 Q98 94 92 94 H8 Q2 94 4 88 Z" fill={color} strokeLinejoin="round" />
      <rect x={44} y={34} width={12} height={34} rx={6} fill={FONDO} />
      <circle cx={50} cy={80} r={7} fill={FONDO} />
    </svg>
  );

/**
 * Antes de la clave, el sistema dice "todo en orden". Cuando la voz dice la clave, salta el aviso:
 * el cuadro de diálogo cae con un golpe, tiembla, laten anillos de alarma detrás y una franja de peligro arriba.
 */
export const Alerta: React.FC<Base & { v: Extract<Visual, { tipo: 'alerta' }> }> = ({ v, ms, c }) => {
  const color = COLOR_NIVEL[v.nivel];
  const t0 = ms[0];
  const sAntes = entrada(c, 0.05, 140);
  const s = c.t < t0 ? 0 : entrada(c, t0, 230);
  const temblor = sacudida(c.t, t0 + 0.08, 0.55, 16, 80);
  const latido = 0.5 + 0.5 * Math.sin((c.t - t0) * 7);
  const conFranja = v.nivel !== 'info';
  return (
    <div style={{ position: 'relative', width: ANCHO_ESCENA, height: ALTO_ESCENA, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {/* Antes: todo en orden */}
      {s < 1 && (
        <div
          style={{
            position: 'absolute',
            display: 'flex',
            alignItems: 'center',
            gap: 22,
            padding: '28px 40px',
            ...panelGlass(VERDE, false, 26),
            fontFamily: MONO,
            fontWeight: 700,
            fontSize: 34,
            color: TENUE,
            opacity: Math.min(1, sAntes * 1.5) * (1 - s),
            transform: `translateY(${Math.sin(c.t * 1.5) * 8}px) scale(${1 - 0.2 * s})`,
          }}
        >
          <svg width={44} height={44} viewBox="0 0 52 52">
            <circle cx="26" cy="26" r="26" fill={`${VERDE}44`} />
            <path d="M15 27 l8 8 l15 -17" fill="none" stroke={VERDE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Sistema: todo en orden
        </div>
      )}
      {/* Anillos de alarma */}
      {s > 0 &&
        [0, 0.4, 0.8].map((k) => {
          const p = ((c.t - t0 + 1.2 - k) % 1.2) / 1.2;
          return (
            <div
              key={k}
              style={{
                position: 'absolute',
                left: 442 - 380,
                top: 450 - 380,
                width: 760,
                height: 760,
                borderRadius: '50%',
                border: `${10 * (1 - p)}px solid ${color}`,
                opacity: (1 - p) * 0.5 * Math.min(1, s),
                transform: `scale(${0.5 + p * 0.8})`,
              }}
            />
          );
        })}
      {s > 0 && (
        <div
          style={{
            position: 'relative',
            width: 780,
            ...panelGlass(color, true, 34),
            border: `2px solid ${color}`,
            boxShadow: `inset 0 1px 0 rgba(244,241,255,0.24), 0 28px 64px rgba(0,0,0,0.62), 0 0 ${42 + 44 * latido}px ${color}55`,
            overflow: 'hidden',
            opacity: Math.min(1, s * 1.8),
            transform: `translateX(${temblor}px) scale(${1.35 - 0.35 * s}) rotate(${(1 - s) * -4 + temblor * 0.08}deg)`,
          }}
        >
          {conFranja && (
            <div
              style={{
                height: 26,
                backgroundImage: `repeating-linear-gradient(-45deg, ${color} 0 26px, ${FONDO} 26px 52px)`,
                backgroundPosition: `${c.t * 60}px 0`,
              }}
            />
          )}
          <div style={{ padding: '40px 44px 44px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24, textAlign: 'center' }}>
            <div style={{ transform: `scale(${1 + 0.08 * latido})` }}>
              <IconoAlerta nivel={v.nivel} color={color} tam={130} />
            </div>
            <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 58, lineHeight: 1.02, color: TINTA }}>{v.titulo}</div>
            <div style={{ fontFamily: TEXTO, fontWeight: 800, fontSize: 34, lineHeight: 1.25, color: TENUE }}>{v.texto}</div>
            {v.boton && (
              <div
                style={{
                  marginTop: 8,
                  fontFamily: MONO,
                  fontWeight: 700,
                  fontSize: 34,
                  color: FONDO,
                  background: color,
                  borderRadius: 999,
                  padding: '16px 46px',
                  transform: `scale(${1 + 0.04 * latido})`,
                }}
              >
                {v.boton}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// ─────────────────────────────── Terminal ───────────────────────────────

const TECLEO_POR_SEG = 22;
const PAUSA_LINEA = 0.28;

/** Cuándo empieza y termina cada línea: los comandos se teclean, las salidas aparecen de golpe. */
export const tiemposTerminal = (lineas: { texto: string; tipo?: string }[], inicio: number) => {
  let t = inicio;
  return lineas.map((l) => {
    const desde = t;
    const dur = (l.tipo ?? 'comando') === 'comando' ? l.texto.length / TECLEO_POR_SEG : 0;
    t = desde + dur + PAUSA_LINEA;
    return { desde, hasta: desde + dur };
  });
};

/** Resalta un comando de terminal: binario, banderas (--flag) y argumentos. */
const ComandoColoreado: React.FC<{ texto: string; acento: string }> = ({ texto, acento }) => {
  let primerToken = true;
  const partes = texto.split(/(\s+)/);
  return (
    <>
      {partes.map((tk, i) => {
        if (!tk || /^\s+$/.test(tk)) return <React.Fragment key={i}>{tk}</React.Fragment>;
        if (primerToken) {
          primerToken = false;
          return (
            <span key={i} style={{ color: '#6CC4FF' }}>
              {tk}
            </span>
          );
        }
        if (tk.startsWith('-')) {
          return (
            <span key={i} style={{ color: '#B79CFF' }}>
              {tk}
            </span>
          );
        }
        if (/^["'`]/.test(tk)) {
          return (
            <span key={i} style={{ color: VERDE }}>
              {tk}
            </span>
          );
        }
        if (tk.includes('/') || tk.includes(':')) {
          return (
            <span key={i} style={{ color: acento }}>
              {tk}
            </span>
          );
        }
        return (
          <span key={i} style={{ color: TINTA }}>
            {tk}
          </span>
        );
      })}
    </>
  );
};

/** Una terminal que, cuando la voz dice la clave, teclea sus comandos y escupe la salida línea por línea. */
export const Terminal: React.FC<Base & { v: Extract<Visual, { tipo: 'terminal' }> }> = ({ v, ms, c, acento, paleta }) => {
  const tiempos = tiemposTerminal(v.lineas, ms[0] + 0.15);
  const actual = tiempos.reduce((a, x, i) => (c.t >= x.desde ? i : a), -1);
  const ultima = v.lineas[v.lineas.length - 1];
  const tFin = tiempos[tiempos.length - 1].hasta;
  return (
    <div style={{ position: 'relative', width: ANCHO_ESCENA, height: ALTO_ESCENA, display: 'flex', alignItems: 'center' }}>
      <div
        style={{
          position: 'relative',
          width: '100%',
          background: 'linear-gradient(170deg, rgba(18, 14, 38, 0.92) 0%, rgba(10, 8, 22, 0.96) 100%)',
          backdropFilter: 'blur(18px)',
          WebkitBackdropFilter: 'blur(18px)',
          borderRadius: 30,
          border: `1.5px solid rgba(244, 241, 255, 0.16)`,
          boxShadow: `inset 0 1px 0 rgba(244, 241, 255, 0.24), 0 28px 64px rgba(0, 0, 0, 0.65), 0 0 38px ${acento}24`,
          overflow: 'hidden',
          ...entradaVentana(c),
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '20px 28px',
            borderBottom: `1.5px solid rgba(244, 241, 255, 0.09)`,
            background: 'rgba(244, 241, 255, 0.03)',
          }}
        >
          <Puntos />
          <div style={{ fontFamily: MONO, fontWeight: 500, fontSize: 22, color: TENUE, letterSpacing: '0.03em' }}>zsh — terminal</div>
          <div style={{ width: 78 }} />
        </div>
        <div style={{ padding: '30px 34px 40px', minHeight: v.lineas.length * 64 + 20, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {v.lineas.map((l, i) => {
            if (i > actual) return null;
            const tipo = l.tipo ?? 'comando';
            const { desde, hasta } = tiempos[i];
            const n = tipo === 'comando' ? Math.min(l.texto.length, Math.floor((c.t - desde) * TECLEO_POR_SEG)) : l.texto.length;
            const sl = tipo === 'comando' ? 1 : easeOut((c.t - desde) / 0.12);
            const prefijo = tipo === 'comando' ? '$ ' : tipo === 'ok' ? '✓ ' : tipo === 'error' ? '✗ ' : '  ';
            const color = tipo === 'comando' ? TINTA : tipo === 'ok' ? VERDE : tipo === 'error' ? ROJO : TENUE;
            const esEstado = tipo === 'ok' || tipo === 'error';
            // El cursor solo aparece al teclear comandos (no sobre líneas de resultado)
            const cursor = tipo === 'comando' && i === actual && (c.t < hasta || parpadea(c));
            return (
              <div
                key={i}
                style={{
                  fontFamily: MONO,
                  fontWeight: tipo === 'comando' || esEstado ? 700 : 500,
                  fontSize: 33,
                  lineHeight: '58px',
                  whiteSpace: 'pre',
                  color,
                  opacity: sl,
                  transform: `translateX(${(1 - sl) * -22}px)`,
                  ...(esEstado
                    ? {
                        marginTop: 6,
                        padding: '2px 16px',
                        borderRadius: 12,
                        background: `${color}1A`,
                        borderLeft: `4px solid ${color}`,
                        boxShadow: `0 0 24px ${color}1F`,
                      }
                    : {}),
                  ...SIN_LIGADURAS,
                }}
              >
                <span style={{ color: tipo === 'comando' ? acento : color }}>{prefijo}</span>
                {tipo === 'comando' ? <ComandoColoreado texto={l.texto.slice(0, n)} acento={acento} /> : l.texto.slice(0, n)}
                {cursor && (
                  <span
                    style={{
                      display: 'inline-block',
                      width: 14,
                      height: 36,
                      marginLeft: 4,
                      verticalAlign: 'middle',
                      borderRadius: 3,
                      background: acento,
                      boxShadow: `0 0 12px ${acento}`,
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>
        {/* Chispas al final de la última línea (barra ~64 px + margen 30; cada carácter mide 0.6 em de 34 px) */}
        {ultima.tipo === 'ok' && (
          <Particulas
            desde={tFin + 0.05}
            x={Math.min(ANCHO_ESCENA - 60, 34 + (ultima.texto.length + 3) * 34 * 0.6)}
            y={64 + 30 + (v.lineas.length - 0.5) * 62}
            colores={[VERDE, ...paleta]}
            semilla={`terminal-${v.clave}`}
            cantidad={24}
            fuerza={0.8}
          />
        )}
      </div>
    </div>
  );
};

/** Tipos de visual que son escenas animadas. */
export const TIPOS_ESCENA = [
  'celular',
  'cifra',
  'titular',
  'grafica',
  'alerta',
  'terminal',
  'tendencia',
  'escala',
  'dispositivo3d',
  'diff',
  'timeline',
  'mapa3d',
  'chat-ia',
  'repo',
  'cita',
  'morph',
] as const;

/** Elige la escena según el tipo. */
export const EscenaVista: React.FC<Base & { v: Visual; ancho: number; alto: number; duracionSeg?: number }> = ({
  v,
  ancho,
  alto,
  duracionSeg,
  ...base
}) => {
  const escena =
    v.tipo === 'celular' ? <Celular v={v} {...base} />
    : v.tipo === 'cifra' ? <Cifra v={v} {...base} />
    : v.tipo === 'titular' ? <Titular v={v} {...base} />
    : v.tipo === 'grafica' ? <Grafica v={v} {...base} />
    : v.tipo === 'alerta' ? <Alerta v={v} {...base} />
    : v.tipo === 'terminal' ? <Terminal v={v} {...base} />
    : v.tipo === 'tendencia' ? <Tendencia v={v} {...base} />
    : v.tipo === 'escala' ? <Escala v={v} {...base} />
    : v.tipo === 'dispositivo3d' ? <Dispositivo3D v={v} acento={base.acento} paleta={base.paleta} />
    : v.tipo === 'diff' ? <DiffCodigo v={v} {...base} />
    : v.tipo === 'timeline' ? <Timeline v={v} {...base} />
    : v.tipo === 'mapa3d' ? <Mapa3D v={v} {...base} />
    : v.tipo === 'chat-ia' ? <ChatIA v={v} {...base} />
    : v.tipo === 'repo' ? <RepoGitHub v={v} {...base} />
    : v.tipo === 'cita' ? <CitaEditorial v={v} {...base} />
    : v.tipo === 'morph' ? <MorphCodigo v={v} {...base} duracionSeg={duracionSeg ?? 10} ancho={ANCHO_ESCENA} alto={ALTO_ESCENA} />
    : null;
  return (
    <Ajuste ancho={ancho} alto={alto}>
      {escena}
    </Ajuste>
  );
};

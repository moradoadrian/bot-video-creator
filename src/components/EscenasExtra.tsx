/**
 * Escenas editoriales extra para código y noticias:
 * - `DiffCodigo`: comparador Antes vs. Después estilo Pull Request de GitHub con Prism y tachado animado.
 * - `Timeline`: línea de tiempo vertical con columna luminosa dibujada en vivo (@remotion/paths) y fechas destacadas con roughjs.
 */
import { evolvePath } from '@remotion/paths';
import React from 'react';
import { FONDO, MONO, SIN_LIGADURAS, TENUE, TEXTO, TINTA, TITULO } from '../temaCodigo';
import { Visual } from '../types';
import { AnotacionMano } from './AnotacionMano';
import { LogoMarca, buscarMarca } from './IconosCodigo';
import { LineaCodigo, SINTAXIS, lenguajeDeArchivo } from './Resaltado';
import { Ctx, entrada, panelGlass, siluetaGlass, ultimo } from './visualComun';

const ANCHO = 885;
const ALTO = 900;
const VERDE = '#7FD1B9';
const ROJO = '#FF7A8A';

type Base = { ms: number[]; c: Ctx; paleta: string[]; acento: string };

const entradaVentana = (c: Ctx): React.CSSProperties => {
  const s = entrada(c, 0.05, 130);
  return {
    opacity: Math.min(1, s * 1.6),
    transform: `perspective(1400px) translateY(${(1 - s) * 64}px) rotateX(${(1 - s) * 16}deg) scale(${0.92 + 0.08 * s})`,
  };
};

// ─────────────────────────────── Diff de código (Antes vs. Después) ───────────────────────────────

export const DiffCodigo: React.FC<Base & { v: Extract<Visual, { tipo: 'diff' }> }> = ({ v, ms, c, acento }) => {
  const lenguaje = lenguajeDeArchivo(v.archivo);
  const logoLenguaje = buscarMarca(lenguaje);
  const tCambio = ms[0] ?? 0.6;
  const quitadas = v.lineas.filter((l) => l.tipo === 'antes').length;
  const agregadas = v.lineas.filter((l) => l.tipo === 'despues').length;
  const maxCols = Math.max(18, ...v.lineas.map((l) => l.texto.length));
  const fs = Math.max(24, Math.min(34, 710 / (maxCols * 0.6)));
  const lh = Math.round(fs * 1.65);

  // Orden de aparición: primero contexto + líneas "antes", luego al decir la clave se tachan y entran las "despues"
  let idxDespues = 0;

  return (
    <div style={{ position: 'relative', width: ANCHO, height: ALTO, display: 'flex', alignItems: 'center' }}>
      <div
        style={{
          width: '100%',
          ...panelGlass(acento, true, 30),
          overflow: 'hidden',
          ...entradaVentana(c),
        }}
      >
        {/* Barra superior estilo GitHub diff */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '20px 26px',
            borderBottom: '1.5px solid rgba(244,241,255,0.1)',
            background: 'rgba(244,241,255,0.03)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {['#FF7A8A', '#FFB454', '#7FD1B9'].map((col) => (
              <div key={col} style={{ width: 16, height: 16, borderRadius: '50%', background: col }} />
            ))}
            <div style={{ marginLeft: 10, display: 'inline-flex', alignItems: 'center', gap: 10, fontFamily: MONO, fontWeight: 600, fontSize: 23, color: TENUE }}>
              {logoLenguaje && <LogoMarca icono={logoLenguaje} color={acento} size={22} />}
              {v.archivo ?? v.titulo ?? 'cambios.diff'}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontFamily: MONO, fontWeight: 700, fontSize: 21 }}>
            {quitadas > 0 && (
              <span style={{ color: ROJO, background: `${ROJO}1F`, border: `1px solid ${ROJO}55`, borderRadius: 999, padding: '4px 12px' }}>
                -{quitadas}
              </span>
            )}
            {agregadas > 0 && (
              <span style={{ color: VERDE, background: `${VERDE}1F`, border: `1px solid ${VERDE}55`, borderRadius: 999, padding: '4px 12px' }}>
                +{agregadas}
              </span>
            )}
          </div>
        </div>

        {/* Cuerpo de líneas diff */}
        <div style={{ padding: '24px 0 30px', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {v.lineas.map((l, i) => {
            const esAntes = l.tipo === 'antes';
            const esDespues = l.tipo === 'despues';
            const ordenDespues = esDespues ? idxDespues++ : 0;
            const sEntrada = esDespues ? entrada(c, tCambio + 0.15 + ordenDespues * 0.16, 200) : entrada(c, 0.12 + i * 0.08, 190);
            const tacha = esAntes ? entrada(c, tCambio, 170) : 0;

            const bg = esAntes
              ? `rgba(255, 122, 138, ${0.12 + 0.06 * tacha})`
              : esDespues
                ? 'rgba(127, 209, 185, 0.16)'
                : 'transparent';
            const barraColor = esAntes ? ROJO : esDespues ? VERDE : 'transparent';
            const signo = esAntes ? '−' : esDespues ? '+' : ' ';
            const colorSigno = esAntes ? ROJO : esDespues ? VERDE : TENUE;

            return (
              <div
                key={i}
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  height: lh,
                  padding: '0 26px 0 18px',
                  background: bg,
                  boxShadow: barraColor !== 'transparent' ? `inset 6px 0 0 ${barraColor}` : 'none',
                  fontFamily: MONO,
                  fontWeight: 500,
                  fontSize: fs,
                  whiteSpace: 'pre',
                  ...SIN_LIGADURAS,
                  opacity: Math.min(1, sEntrada * 1.6) * (esAntes ? 1 - 0.32 * tacha : 1),
                  transform: esDespues ? `translateX(${(1 - sEntrada) * 32}px)` : `translateY(${(1 - sEntrada) * 10}px)`,
                }}
              >
                <span style={{ width: 34, flex: '0 0 34px', fontWeight: 700, color: colorSigno, textAlign: 'center' }}>{signo}</span>
                <span style={{ position: 'relative', display: 'inline-block', color: SINTAXIS.texto }}>
                  <LineaCodigo linea={l.texto} lenguaje={lenguaje} />
                  {/* Tachado animado sobre las líneas eliminadas */}
                  {esAntes && tacha > 0.01 && (
                    <span
                      style={{
                        position: 'absolute',
                        left: 0,
                        top: '52%',
                        height: 3,
                        width: `${Math.min(1, tacha) * 100}%`,
                        background: ROJO,
                        boxShadow: `0 0 10px ${ROJO}`,
                        borderRadius: 2,
                      }}
                    />
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────── Timeline vertical animada ───────────────────────────────

export const Timeline: React.FC<Base & { v: Extract<Visual, { tipo: 'timeline' }> }> = ({ v, ms, c, acento, paleta }) => {
  const n = v.hitos.length;
  const H_TITULO = v.titulo ? 74 : 0;
  const GAP = n >= 5 ? 18 : 24;
  const H_CARD = Math.min(176, (ALTO - H_TITULO - (n - 1) * GAP - 24) / n);
  const totalAlto = H_TITULO + n * H_CARD + (n - 1) * GAP;
  const y0 = Math.max(8, (ALTO - totalAlto) / 2);
  const X_EJE = 166;
  const centroY = (i: number) => y0 + H_TITULO + i * (H_CARD + GAP) + H_CARD / 2;

  const yInicio = centroY(0);
  const yFin = centroY(n - 1);
  const ejeD = `M ${X_EJE} ${yInicio} L ${X_EJE} ${yFin}`;

  // Avance de la columna luminosa sincronizado con los hitos
  let avanceEje = 0;
  if (n > 1) {
    if (c.t >= ms[n - 1]) {
      avanceEje = 1;
    } else if (c.t > ms[0]) {
      for (let i = 0; i < n - 1; i++) {
        if (c.t >= ms[i] && c.t <= ms[i + 1]) {
          const frac = Math.min(1, Math.max(0, (c.t - ms[i]) / Math.max(0.15, ms[i + 1] - ms[i])));
          avanceEje = (i + frac) / (n - 1);
          break;
        }
      }
    }
  }
  const evo = evolvePath(avanceEje, ejeD);
  const activo = ultimo(ms, c.t);
  const idxDest = v.destacar ?? n - 1;

  return (
    <div style={{ position: 'relative', width: ANCHO, height: ALTO }}>
      {v.titulo && (
        <div
          style={{
            position: 'absolute',
            top: y0,
            left: 0,
            right: 0,
            fontFamily: MONO,
            fontWeight: 700,
            fontSize: 26,
            letterSpacing: 2.5,
            color: acento,
            textTransform: 'uppercase',
          }}
        >
          // {v.titulo}
        </div>
      )}

      {/* Columna vertebral SVG */}
      <svg width={ANCHO} height={ALTO} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        {/* Guía tenue de fondo */}
        <path d={ejeD} fill="none" stroke="rgba(244,241,255,0.14)" strokeWidth={4} strokeDasharray="6 10" strokeLinecap="round" />
        {/* Trazo luminoso que avanza */}
        {avanceEje > 0.005 && (
          <>
            <path d={ejeD} fill="none" stroke={acento} strokeWidth={16} strokeLinecap="round" strokeDasharray={evo.strokeDasharray} strokeDashoffset={evo.strokeDashoffset} opacity={0.18} />
            <path d={ejeD} fill="none" stroke={acento} strokeWidth={5} strokeLinecap="round" strokeDasharray={evo.strokeDasharray} strokeDashoffset={evo.strokeDashoffset} />
          </>
        )}
        {/* Nodos */}
        {v.hitos.map((_, i) => {
          const s = entrada(c, ms[i], 210);
          const color = i === idxDest ? acento : paleta[i % paleta.length];
          const cy = centroY(i);
          return (
            <g key={i} transform={`translate(${X_EJE} ${cy})`}>
              <circle r={11} fill={FONDO} stroke="rgba(244,241,255,0.22)" strokeWidth={3} />
              {s > 0 && (
                <g transform={`scale(${s})`}>
                  {i === activo && <circle r={24} fill={color} opacity={0.22} />}
                  <circle r={12} fill={FONDO} stroke={color} strokeWidth={5} />
                  <circle r={4.5} fill={color} />
                </g>
              )}
            </g>
          );
        })}
      </svg>

      {/* Fechas a la izquierda + tarjetas Dark Glass a la derecha */}
      {v.hitos.map((h, i) => {
        const s = entrada(c, ms[i], 190);
        const color = i === idxDest ? acento : paleta[i % paleta.length];
        const top = y0 + H_TITULO + i * (H_CARD + GAP);
        const esActivo = i === activo;
        return (
          <React.Fragment key={i}>
            {/* Fecha */}
            <div
              style={{
                position: 'absolute',
                left: 0,
                width: X_EJE - 30,
                top: centroY(i) - 24,
                height: 48,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                fontFamily: MONO,
                fontWeight: 700,
                fontSize: h.fecha.length > 6 ? 24 : 30,
                color: i === idxDest || esActivo ? color : TINTA,
                opacity: Math.max(0.28, Math.min(1, s * 1.8)),
                transform: `translateX(${(1 - s) * -18}px)`,
              }}
            >
              <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
                {h.fecha}
                {i === idxDest && (
                  <AnotacionMano
                    forma="circulo"
                    ancho={Math.max(118, h.fecha.length * 22 + 38)}
                    alto={64}
                    color={acento}
                    progreso={(c.t - (ms[idxDest] + 0.25)) / 0.5}
                    grosor={3.8}
                    semilla={idxDest + 31}
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: '50%',
                      transform: 'translate(-50%, -50%)',
                    }}
                  />
                )}
              </span>
            </div>

            {/* Tarjeta del hito + silueta */}
            <div style={{ position: 'absolute', left: X_EJE + 34, top, width: ANCHO - (X_EJE + 34), height: H_CARD }}>
              {s < 1 && <div style={{ position: 'absolute', inset: 0, ...siluetaGlass(24), opacity: Math.max(0, 1 - s) }} />}
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  height: '100%',
                  boxSizing: 'border-box',
                  ...panelGlass(color, esActivo || i === idxDest, 24),
                  padding: '16px 26px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  gap: 6,
                  opacity: Math.min(1, s * 1.6),
                  transform: `translateX(${(1 - s) * 34}px) scale(${0.94 + 0.06 * s})`,
                }}
              >
                <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: H_CARD >= 150 ? 40 : 34, lineHeight: 1.06, color: TINTA }}>
                  {h.texto}
                </div>
                {h.detalle && (
                  <div style={{ fontFamily: TEXTO, fontWeight: 600, fontSize: H_CARD >= 150 ? 25 : 22, lineHeight: 1.2, color: TENUE }}>
                    {h.detalle}
                  </div>
                )}
              </div>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
};

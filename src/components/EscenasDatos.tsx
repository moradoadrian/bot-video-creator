/**
 * Escenas de visualización de datos de nivel estudio con d3-shape + d3-scale + @remotion/paths + roughjs:
 * - `Tendencia`: curva suave con área degradada dibujándose en vivo y punto luminoso guía.
 * - `Escala`: esferas proporcionales por área real (scaleSqrt) con indicador de proporción automático.
 */
import { evolvePath, getLength, getPointAtLength } from '@remotion/paths';
import { scaleLinear, scalePoint, scaleSqrt } from 'd3-scale';
import { area as d3Area, curveCatmullRom, line as d3Line } from 'd3-shape';
import React, { useMemo } from 'react';
import { interpolate } from 'remotion';
import { formatoCifra } from '../cifras';
import { FONDO, MONO, TENUE, TEXTO, TINTA, TITULO } from '../temaCodigo';
import { Visual } from '../types';
import { AnotacionMano } from './AnotacionMano';
import { Particulas } from './Movimiento';
import { Ctx, entrada, fijar, panelGlass } from './visualComun';

const ANCHO = 885;
const ALTO = 900;
const easeOut = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;

type Base = { ms: number[]; c: Ctx; paleta: string[]; acento: string };

const entradaVentana = (c: Ctx): React.CSSProperties => {
  const s = entrada(c, 0.05, 130);
  return {
    opacity: Math.min(1, s * 1.6),
    transform: `perspective(1400px) translateY(${(1 - s) * 64}px) rotateX(${(1 - s) * 16}deg) scale(${0.92 + 0.08 * s})`,
  };
};

// ─────────────────────────────── Tendencia (d3-shape + evolvePath) ───────────────────────────────

export const Tendencia: React.FC<Base & { v: Extract<Visual, { tipo: 'tendencia' }> }> = ({ v, ms, c, acento, paleta }) => {
  const PAD = { top: 175, right: 64, bottom: 145, left: 108 };
  const n = v.puntos.length;
  const valores = v.puntos.map((p) => p.valor);
  const maxV = Math.max(...valores, 1);
  const minV = Math.min(0, ...valores);
  const decimales = valores.some((x) => !Number.isInteger(x)) ? 1 : 0;

  const { coords, lineaD, areaD, ticks, largoTotal } = useMemo(() => {
    const xScale = scalePoint<number>()
      .domain(v.puntos.map((_, i) => i))
      .range([PAD.left, ANCHO - PAD.right])
      .padding(0.18);
    const yScale = scaleLinear()
      .domain([minV, maxV * 1.14])
      .range([ALTO - PAD.bottom, PAD.top]);

    const pts = v.puntos.map((p, i) => ({
      x: xScale(i) ?? PAD.left,
      y: yScale(p.valor),
      ...p,
    }));

    const genLinea = d3Line<(typeof pts)[number]>()
      .x((d) => d.x)
      .y((d) => d.y)
      .curve(curveCatmullRom.alpha(0.5));
    const genArea = d3Area<(typeof pts)[number]>()
      .x((d) => d.x)
      .y0(ALTO - PAD.bottom)
      .y1((d) => d.y)
      .curve(curveCatmullRom.alpha(0.5));

    const lD = genLinea(pts) ?? '';
    const aD = genArea(pts) ?? '';
    return {
      coords: pts,
      lineaD: lD,
      areaD: aD,
      ticks: yScale.ticks(4).map((val) => ({ val, y: yScale(val) })),
      largoTotal: lD ? getLength(lD) : 0,
    };
  }, [v.puntos, minV, maxV]);

  // El trazo avanza suavemente sincronizado con las claves de cada punto
  let progreso = 0;
  if (n > 1) {
    if (c.t >= ms[n - 1]) {
      progreso = 1;
    } else if (c.t > ms[0]) {
      for (let i = 0; i < n - 1; i++) {
        if (c.t >= ms[i] && c.t <= ms[i + 1]) {
          const frac = easeOut((c.t - ms[i]) / Math.max(0.15, ms[i + 1] - ms[i]));
          progreso = (i + frac) / (n - 1);
          break;
        }
      }
    }
  } else {
    progreso = easeOut((c.t - ms[0]) / 0.8);
  }

  const evolucion = lineaD ? evolvePath(progreso, lineaD) : { strokeDasharray: '', strokeDashoffset: 0 };
  const punta = lineaD && progreso > 0.01 ? getPointAtLength(lineaD, largoTotal * progreso) : null;
  const idxDestacado = v.destacar ?? n - 1;
  const tDestacado = ms[idxDestacado] ?? ms[ms.length - 1];
  const gradId = `area-${(v.titulo ?? 'tend').replace(/[^a-z0-9]/gi, '')}`;

  return (
    <div style={{ position: 'relative', width: ANCHO, height: ALTO, ...panelGlass(acento, true, 30), ...entradaVentana(c) }}>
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

      <svg width={ANCHO} height={ALTO} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={acento} stopOpacity={0.34} />
            <stop offset="100%" stopColor={acento} stopOpacity={0.0} />
          </linearGradient>
          <clipPath id={`${gradId}-clip`}>
            <rect x={0} y={0} width={punta ? punta.x + 4 : 0} height={ALTO} />
          </clipPath>
        </defs>

        {/* Líneas guía y valores en eje Y */}
        {ticks.map((tk) => (
          <g key={tk.val}>
            <line
              x1={PAD.left - 12}
              y1={tk.y}
              x2={ANCHO - PAD.right}
              y2={tk.y}
              stroke="rgba(244,241,255,0.09)"
              strokeWidth={1.5}
              strokeDasharray="6 8"
            />
            <text
              x={PAD.left - 24}
              y={tk.y + 7}
              textAnchor="end"
              fontFamily={MONO}
              fontWeight={600}
              fontSize={22}
              fill={TENUE}
              opacity={0.78}
            >
              {formatoCifra(tk.val, decimales)}
            </text>
          </g>
        ))}

        {/* Área degradada bajo la curva */}
        {areaD && <path d={areaD} fill={`url(#${gradId})`} clipPath={`url(#${gradId}-clip)`} />}

        {/* Halo suave + línea principal animada */}
        {lineaD && progreso > 0.005 && (
          <>
            <path
              d={lineaD}
              fill="none"
              stroke={acento}
              strokeWidth={18}
              strokeLinecap="round"
              strokeDasharray={evolucion.strokeDasharray}
              strokeDashoffset={evolucion.strokeDashoffset}
              opacity={0.18}
            />
            <path
              d={lineaD}
              fill="none"
              stroke={acento}
              strokeWidth={7}
              strokeLinecap="round"
              strokeDasharray={evolucion.strokeDasharray}
              strokeDashoffset={evolucion.strokeDashoffset}
            />
          </>
        )}

        {/* Punto guía luminoso en la punta de la línea */}
        {punta && progreso < 0.995 && (
          <g>
            <circle cx={punta.x} cy={punta.y} r={22} fill={acento} opacity={0.25} />
            <circle cx={punta.x} cy={punta.y} r={10} fill={TINTA} stroke={acento} strokeWidth={4} />
          </g>
        )}

        {/* Nodos de cada dato */}
        {coords.map((pt, i) => {
          const s = entrada(c, ms[i], 210);
          if (s <= 0) return null;
          const esDest = i === idxDestacado;
          return (
            <g key={i} transform={`translate(${pt.x} ${pt.y}) scale(${s})`}>
              {esDest && <circle r={24} fill={acento} opacity={0.22} />}
              <circle r={esDest ? 13 : 9} fill={FONDO} stroke={esDest ? acento : TINTA} strokeWidth={esDest ? 5 : 4} />
              {esDest && <circle r={5} fill={acento} />}
            </g>
          );
        })}
      </svg>

      {/* Valores sobre los nodos + etiquetas del eje X */}
      {coords.map((pt, i) => {
        const s = entrada(c, ms[i], 210);
        const esDest = i === idxDestacado;
        return (
          <React.Fragment key={i}>
            {s > 0 && (
              <div
                style={{
                  position: 'absolute',
                  left: pt.x - 68,
                  width: 136,
                  top: pt.y - 68,
                  textAlign: 'center',
                  fontFamily: TITULO,
                  fontWeight: 800,
                  fontSize: esDest ? 42 : 34,
                  color: esDest ? acento : TINTA,
                  textShadow: esDest ? `0 0 22px ${acento}88` : 'none',
                  fontVariantNumeric: 'tabular-nums',
                  opacity: Math.min(1, s * 1.6),
                  transform: `translateY(${(1 - s) * 14}px)`,
                }}
              >
                {formatoCifra(pt.valor, decimales)}
              </div>
            )}
            <div
              style={{
                position: 'absolute',
                left: pt.x - 68,
                width: 136,
                top: ALTO - PAD.bottom + 24,
                textAlign: 'center',
                fontFamily: TEXTO,
                fontWeight: esDest ? 700 : 600,
                fontSize: 26,
                color: esDest ? TINTA : TENUE,
                opacity: Math.max(0.45, Math.min(1, s * 2)),
              }}
            >
              {pt.etiqueta}
            </div>
          </React.Fragment>
        );
      })}

      {/* Anotación a mano alzada (roughjs) rodeando el hito destacado */}
      {coords[idxDestacado] && (
        <AnotacionMano
          forma="circulo"
          ancho={156}
          alto={84}
          color={acento}
          progreso={(c.t - (tDestacado + 0.18)) / 0.55}
          grosor={4}
          semilla={idxDestacado + 11}
          style={{
            position: 'absolute',
            left: coords[idxDestacado].x - 78,
            top: coords[idxDestacado].y - 84,
          }}
        />
      )}

      {coords[idxDestacado] && (
        <Particulas
          desde={tDestacado + 0.2}
          x={coords[idxDestacado].x}
          y={coords[idxDestacado].y}
          colores={[acento, ...paleta]}
          semilla={`tend-${v.titulo ?? 'g'}`}
          cantidad={24}
          fuerza={1.0}
        />
      )}
    </div>
  );
};

// ─────────────────────────────── Escala proporcional (d3 scaleSqrt) ───────────────────────────────

export const Escala: React.FC<Base & { v: Extract<Visual, { tipo: 'escala' }> }> = ({ v, ms, c, acento, paleta }) => {
  const n = v.items.length;
  const valores = v.items.map((x) => x.valor);
  const maxV = Math.max(...valores, 1);
  const decimales = valores.some((x) => !Number.isInteger(x)) ? 1 : 0;

  const radioScale = useMemo(
    () =>
      scaleSqrt()
        .domain([0, maxV])
        .range([36, n === 2 ? 205 : 165]),
    [maxV, n],
  );

  const radios = v.items.map((x) => Math.max(42, radioScale(x.valor)));
  const hueco = 38;
  const anchoFila = radios.reduce((a, r) => a + r * 2, 0) + hueco * (n - 1);
  const escalaFila = Math.min(1, (ANCHO - 96) / Math.max(1, anchoFila));
  const rFinal = radios.map((r) => r * escalaFila);
  const anchoReal = rFinal.reduce((a, r) => a + r * 2, 0) + hueco * (n - 1);
  let cursorX = (ANCHO - anchoReal) / 2;
  const centrosX = rFinal.map((r) => {
    const cx = cursorX + r;
    cursorX += r * 2 + hueco;
    return cx;
  });
  const CY = 485;

  // Calcula relación automática (ej. "4.9× menos" o "58× más") si hay destacado
  const idxDest = v.destacar;
  const relacion = (() => {
    if (idxDest === undefined) return null;
    const valDest = v.items[idxDest]?.valor;
    if (!valDest || valDest <= 0) return null;
    const otros = v.items.filter((_, i) => i !== idxDest).map((x) => x.valor);
    const ref = Math.max(...otros);
    if (!ref || ref <= 0) return null;
    const ratio = ref >= valDest ? ref / valDest : valDest / ref;
    if (ratio < 1.25) return null;
    return `${ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1)}× ${ref >= valDest ? 'menos' : 'más'}`;
  })();

  const tUltima = Math.max(...ms);
  const sBadge = entrada(c, tUltima + 0.35, 190);

  return (
    <div style={{ position: 'relative', width: ANCHO, height: ALTO, ...panelGlass(acento, true, 30), ...entradaVentana(c) }}>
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

      {/* Esferas proporcionales por área real */}
      {v.items.map((item, i) => {
        const s = entrada(c, ms[i], 150);
        const cuenta = easeOut((c.t - ms[i]) / 0.85);
        const dest = idxDest === i;
        const color = dest ? acento : paleta[i % paleta.length];
        const r = rFinal[i];
        const cx = centrosX[i];
        const flota = Math.sin(c.t * 1.4 + i * 1.9) * 7;
        const valorDentro = r >= 78;
        return (
          <React.Fragment key={i}>
            <div
              style={{
                position: 'absolute',
                left: cx - r,
                top: CY - r + flota,
                width: r * 2,
                height: r * 2,
                borderRadius: '50%',
                background: `radial-gradient(circle at 32% 28%, ${color}EE 0%, ${color}77 45%, ${color}24 100%)`,
                border: `2px solid ${dest ? color : `${color}88`}`,
                boxShadow: dest
                  ? `inset 0 2px 12px rgba(255,255,255,0.45), 0 0 46px ${color}66, 0 20px 44px rgba(0,0,0,0.45)`
                  : `inset 0 2px 8px rgba(255,255,255,0.28), 0 16px 36px rgba(0,0,0,0.4)`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: Math.min(1, s * 1.6),
                transform: `scale(${s})`,
                boxSizing: 'border-box',
              }}
            >
              {valorDentro && (
                <div
                  style={{
                    fontFamily: TITULO,
                    fontWeight: 800,
                    fontSize: Math.min(72, r * 0.56),
                    lineHeight: 1,
                    color: TINTA,
                    textShadow: '0 4px 18px rgba(10,8,22,0.55)',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {formatoCifra(item.valor * cuenta, decimales)}
                </div>
              )}
            </div>

            {!valorDentro && s > 0 && (
              <div
                style={{
                  position: 'absolute',
                  left: cx - 90,
                  width: 180,
                  top: CY - r - 64 + flota,
                  textAlign: 'center',
                  fontFamily: TITULO,
                  fontWeight: 800,
                  fontSize: 44,
                  color: dest ? acento : TINTA,
                  textShadow: dest ? `0 0 22px ${acento}88` : 'none',
                  fontVariantNumeric: 'tabular-nums',
                  opacity: Math.min(1, s * 1.6),
                }}
              >
                {formatoCifra(item.valor * cuenta, decimales)}
              </div>
            )}

            <div
              style={{
                position: 'absolute',
                left: cx - 120,
                width: 240,
                top: CY + Math.max(...rFinal) + 34,
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
                opacity: Math.min(1, s * 1.8),
              }}
            >
              <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 34, color: dest ? TINTA : TENUE }}>{item.etiqueta}</div>
              {item.detalle && <div style={{ fontFamily: TEXTO, fontWeight: 600, fontSize: 22, color: TENUE }}>{item.detalle}</div>}
            </div>
          </React.Fragment>
        );
      })}

      {/* Flecha dibujada a mano (roughjs) + pill con el múltiplo automático */}
      {relacion && idxDest !== undefined && (
        <>
          <AnotacionMano
            forma="flecha"
            ancho={110}
            alto={92}
            color={acento}
            progreso={(c.t - (tUltima + 0.3)) / 0.45}
            grosor={4.5}
            semilla={23}
            direccion="abajo"
            style={{
              position: 'absolute',
              left: centrosX[idxDest] - 55,
              top: CY - rFinal[idxDest] - (rFinal[idxDest] < 78 ? 166 : 108),
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: 158,
              transform: `translateX(-50%) scale(${0.86 + 0.14 * sBadge})`,
              opacity: Math.min(1, sBadge * 1.8),
              background: `${acento}24`,
              border: `1.5px solid ${acento}88`,
              boxShadow: `0 0 30px ${acento}44`,
              borderRadius: 999,
              padding: '10px 28px',
              fontFamily: MONO,
              fontWeight: 700,
              fontSize: 30,
              color: acento,
              whiteSpace: 'nowrap',
            }}
          >
            {relacion}
          </div>
        </>
      )}
    </div>
  );
};

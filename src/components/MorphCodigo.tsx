import React, { useMemo } from 'react';
import { Sequence, interpolate, spring } from 'remotion';
import { LogoMarca, buscarMarca } from './IconosCodigo';
import { MicroLottie } from './MicroLottie';
import { lenguajeDeArchivo } from './Resaltado';
import { Ctx, entrada, fijar, panelGlass } from './visualComun';
import { PlanMorph, medidasMorph, planearMorph, tiemposMorph } from '../morphCodigo';
import { EDITOR, FONDO, MONO, SIN_LIGADURAS, TENUE, TEXTO, TINTA, TITULO } from '../temaCodigo';
import { Visual } from '../types';

export type MorphVisual = Extract<Visual, { tipo: 'morph' }>;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

const hexARgb = (hex: string): [number, number, number] => {
  const limpio = hex.replace('#', '');
  const n = parseInt(limpio.length === 3 ? limpio.split('').map((c) => c + c).join('') : limpio.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const mezclarHex = (a: string, b: string, p: number): string => {
  if (a === b || p <= 0) return a;
  if (p >= 1) return b;
  const [r1, g1, b1] = hexARgb(a);
  const [r2, g2, b2] = hexARgb(b);
  const r = Math.round(r1 + (r2 - r1) * p);
  const g = Math.round(g1 + (g2 - g1) * p);
  const bl = Math.round(b1 + (b2 - b1) * p);
  return `rgb(${r}, ${g}, ${bl})`;
};

/**
 * Escena `morph`: transformación de código token-por-token estilo Magic Move,
 * 100% determinista con spring() de Remotion y coordenadas exactas en `ch` (JetBrains Mono).
 */
export const MorphCodigo: React.FC<{
  v: MorphVisual;
  ms: number[];
  c: Ctx;
  paleta: string[];
  acento: string;
  duracionSeg: number;
  ancho?: number;
  alto?: number;
}> = ({ v, ms, c, acento, duracionSeg, ancho = 900, alto = 760 }) => {
  const lenguaje = v.lenguaje ?? lenguajeDeArchivo(v.archivo, 'javascript');
  const marca = buscarMarca([v.archivo, v.lenguaje, lenguaje].filter(Boolean).join(' '));

  const planes = useMemo<PlanMorph[]>(
    () => v.pasos.slice(0, -1).map((p, i) => planearMorph(p.codigo, v.pasos[i + 1].codigo, lenguaje)),
    [v.pasos, lenguaje],
  );

  const ts = useMemo(() => tiemposMorph(v.pasos, ms, duracionSeg), [v.pasos, ms, duracionSeg]);

  // Determinar qué transición (0..planes.length-1) está activa en el frame actual
  let idxPlan = 0;
  for (let k = 0; k < ts.length; k++) {
    if (c.t >= ts[k]) idxPlan = k;
  }

  const tInicio = ts[idxPlan] ?? duracionSeg;
  const pMorph =
    c.t < tInicio
      ? 0
      : clamp01(
          spring({
            frame: Math.max(0, (c.t - tInicio) * c.fps),
            fps: c.fps,
            config: { damping: 17, stiffness: 115, mass: 0.92 },
            durationInFrames: Math.round(0.9 * c.fps),
          }),
        );

  const plan = planes[idxPlan];
  const pasoActivo = pMorph >= 0.45 ? idxPlan + 1 : idxPlan;
  const sVentana = entrada(c, 0, 200);

  const altoHeader = 66;
  const altoTabs = v.pasos.some((p) => p.titulo) ? 54 : 0;
  const altoSalida = v.salida ? 76 : 0;
  const altoDisponibleCodigo = Math.max(240, alto - altoHeader - altoTabs - altoSalida - 74);

  const { tamFuente, altoLinea, maxLineas } = useMemo(
    () => medidasMorph(v.pasos, ancho - 24, altoDisponibleCodigo),
    [v.pasos, ancho, altoDisponibleCodigo],
  );

  const lineasVisibles = plan.lineasA + (plan.lineasB - plan.lineasA) * pMorph;
  const altoAreaCodigo = Math.round(lineasVisibles * altoLinea + 28);
  const resaltarActual = v.pasos[pasoActivo]?.resaltar;
  const lineasDestacadas = useMemo(() => {
    if (resaltarActual?.length) return new Set(resaltarActual);
    if (pMorph > 0.35 && plan.lineasCambiadas.length) return new Set(plan.lineasCambiadas);
    return new Set<number>();
  }, [resaltarActual, pMorph, plan.lineasCambiadas]);

  const tSalida = (ts[ts.length - 1] ?? 1) + 0.55;
  const sSalida = v.salida ? entrada(c, tSalida, 220) : 0;
  const brilloPulso = Math.sin(pMorph * Math.PI);

  return (
    <div
      style={{
        width: ancho,
        height: alto,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        position: 'relative',
      }}
    >
      {/* Resplandor dinámico de estudio que pulsa suavemente durante cada morph */}
      <div
        style={{
          position: 'absolute',
          inset: '14% 6%',
          borderRadius: 48,
          background: `radial-gradient(ellipse at 50% 45%, ${acento}${brilloPulso > 0.05 ? '36' : '1E'} 0%, transparent 72%)`,
          filter: 'blur(26px)',
          opacity: 0.7 + brilloPulso * 0.3,
          pointerEvents: 'none',
        }}
      />

      {/* Ventana IDE glassmórfica */}
      <div
        style={{
          position: 'relative',
          width: ancho - 16,
          ...panelGlass(acento, true),
          background: `linear-gradient(180deg, rgba(22, 18, 46, 0.94) 0%, ${EDITOR}F2 100%)`,
          borderRadius: 28,
          overflow: 'hidden',
          opacity: Math.min(1, sVentana * 1.4),
          transform: `translateY(${(1 - sVentana) * 28}px) scale(${0.95 + sVentana * 0.05})`,
          boxShadow: `inset 0 1px 0 rgba(244,241,255,0.22), 0 28px 68px rgba(0,0,0,0.62), 0 0 ${34 + brilloPulso * 36}px ${acento}33`,
        }}
      >
        {/* Barra superior estilo macOS + archivo + badge de lenguaje */}
        <div
          style={{
            height: altoHeader,
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid rgba(244,241,255,0.1)',
            background: 'rgba(10, 8, 24, 0.55)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {['#FF5F56', '#FFBD2E', '#27C93F'].map((col) => (
              <div key={col} style={{ width: 13, height: 13, borderRadius: 99, background: col, opacity: 0.92 }} />
            ))}
            <div
              style={{
                marginLeft: 14,
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                fontFamily: MONO,
                fontWeight: 700,
                fontSize: 23,
                color: TINTA,
                letterSpacing: '-0.01em',
              }}
            >
              {marca && <LogoMarca icono={marca} color={acento} size={22} />}
              <span>{v.archivo ?? `ejemplo.${lenguaje === 'python' ? 'py' : lenguaje === 'typescript' ? 'ts' : 'js'}`}</span>
            </div>
          </div>

          {/* Indicador de paso actual (1/3, 2/3, 3/3) */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '6px 14px',
              borderRadius: 999,
              background: `${acento}1F`,
              border: `1.5px solid ${acento}66`,
              fontFamily: MONO,
              fontWeight: 700,
              fontSize: 20,
              color: acento,
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: 99,
                background: acento,
                boxShadow: `0 0 10px ${acento}`,
              }}
            />
            {`Paso ${pasoActivo + 1}/${v.pasos.length}`}
          </div>
        </div>

        {/* Pestañas de pasos (Antes → Refactor → Limpio) si el guion define títulos */}
        {altoTabs > 0 && (
          <div
            style={{
              height: altoTabs,
              padding: '0 22px',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              borderBottom: '1px solid rgba(244,241,255,0.08)',
              background: 'rgba(14, 11, 32, 0.45)',
            }}
          >
            {v.pasos.map((p, k) => {
              const activo = k === pasoActivo;
              const yaPaso = k < pasoActivo;
              return (
                <div
                  key={k}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '6px 16px',
                    borderRadius: 999,
                    background: activo ? `${acento}28` : 'rgba(244,241,255,0.04)',
                    border: `1.5px solid ${activo ? acento : yaPaso ? 'rgba(127,209,185,0.35)' : 'rgba(244,241,255,0.08)'}`,
                    fontFamily: TEXTO,
                    fontWeight: 700,
                    fontSize: 21,
                    color: activo ? TINTA : yaPaso ? '#7FD1B9' : TENUE,
                    transform: `scale(${activo ? 1.03 : 0.96})`,
                  }}
                >
                  <span style={{ fontFamily: MONO, fontSize: 18, opacity: 0.8 }}>{k + 1}.</span>
                  <span>{p.titulo ?? `Paso ${k + 1}`}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Área del código con morphing token-por-token */}
        <div
          style={{
            position: 'relative',
            height: altoAreaCodigo,
            padding: '16px 24px 12px 18px',
            boxSizing: 'border-box',
            overflow: 'hidden',
          }}
        >
          {/* Franjas luminosas de líneas destacadas / modificadas */}
          {Array.from({ length: maxLineas }, (_, r) => {
            const num = r + 1;
            const visible = clamp01(lineasVisibles - r);
            if (visible <= 0.02) return null;
            const destacada = lineasDestacadas.has(num);
            const opDest = destacada ? interpolate(pMorph, [0.2, 0.65], [resaltarActual?.length ? 1 : 0, 1], fijar) : 0;
            return (
              <div
                key={`bg-${r}`}
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: 16 + r * altoLinea - 2,
                  height: altoLinea,
                  opacity: visible,
                  background: opDest > 0.01 ? `linear-gradient(90deg, ${acento}24 0%, ${acento}0D 75%, transparent 100%)` : 'transparent',
                  borderLeft: opDest > 0.01 ? `4px solid ${acento}` : '4px solid transparent',
                  pointerEvents: 'none',
                }}
              />
            );
          })}

          {/* Números de línea en canal izquierdo */}
          <div
            style={{
              position: 'absolute',
              left: 18,
              top: 16,
              width: 44,
              fontFamily: MONO,
              fontWeight: 500,
              fontSize: Math.max(18, tamFuente - 5),
              lineHeight: `${altoLinea}px`,
              textAlign: 'right',
              color: 'rgba(156, 149, 191, 0.45)',
              userSelect: 'none',
            }}
          >
            {Array.from({ length: maxLineas }, (_, r) => {
              const visible = clamp01(lineasVisibles - r);
              if (visible <= 0.02) return null;
              const destacada = lineasDestacadas.has(r + 1);
              return (
                <div
                  key={r}
                  style={{
                    height: altoLinea,
                    opacity: visible,
                    color: destacada ? acento : undefined,
                    fontWeight: destacada ? 700 : 500,
                  }}
                >
                  {r + 1}
                </div>
              );
            })}
          </div>

          {/* Capa de tokens volando en coordenadas exactas `calc(col * 1ch)` */}
          <div
            style={{
              position: 'absolute',
              left: 78,
              right: 22,
              top: 16,
              bottom: 12,
              fontFamily: MONO,
              fontWeight: 600,
              fontSize: tamFuente,
              lineHeight: `${altoLinea}px`,
              ...SIN_LIGADURAS,
              whiteSpace: 'pre',
            }}
          >
            {plan.transiciones.map((tr) => {
              if (tr.tipo === 'mover') {
                const col = tr.desde.col + (tr.hasta.col - tr.desde.col) * pMorph;
                const linea = tr.desde.linea + (tr.hasta.linea - tr.desde.linea) * pMorph;
                const cambioLinea = tr.desde.linea !== tr.hasta.linea;
                const seMovio = cambioLinea || tr.desde.col !== tr.hasta.col;
                const arcoY = cambioLinea ? -Math.sin(pMorph * Math.PI) * 10 : 0;
                const escala = seMovio ? 1 + Math.sin(pMorph * Math.PI) * 0.07 : 1;
                const color = mezclarHex(tr.desde.color, tr.hasta.color, pMorph);
                const cursiva = pMorph >= 0.5 ? tr.hasta.cursiva : tr.desde.cursiva;
                const halo = seMovio && brilloPulso > 0.08 ? `0 0 ${Math.round(14 * brilloPulso)}px ${color}88` : undefined;
                return (
                  <span
                    key={tr.key}
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      color,
                      fontStyle: cursiva ? 'italic' : 'normal',
                      textShadow: halo,
                      transformOrigin: 'left center',
                      transform: `translate3d(calc(${col.toFixed(4)} * 1ch), ${(linea * altoLinea + arcoY).toFixed(2)}px, 0) scale(${escala.toFixed(3)})`,
                    }}
                  >
                    {tr.texto}
                  </span>
                );
              }

              if (tr.tipo === 'salir') {
                const q = clamp01(pMorph / 0.48);
                if (q >= 1) return null;
                const color = mezclarHex(tr.desde.color, '#FF7A8A', Math.min(1, q * 1.4));
                return (
                  <span
                    key={tr.key}
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      color,
                      fontStyle: tr.desde.cursiva ? 'italic' : 'normal',
                      opacity: 1 - q,
                      filter: q > 0.08 ? `blur(${(q * 3.2).toFixed(2)}px)` : undefined,
                      transformOrigin: 'left center',
                      transform: `translate3d(calc(${tr.desde.col} * 1ch), ${(tr.desde.linea * altoLinea - q * 10).toFixed(2)}px, 0) scale(${(1 - q * 0.14).toFixed(3)})`,
                    }}
                  >
                    {tr.texto}
                  </span>
                );
              }

              // tr.tipo === 'entrar'
              const q = clamp01((pMorph - 0.34) / 0.66);
              if (q <= 0) return null;
              const brilloEntrada = 1 - q;
              const color = mezclarHex('#7FD1B9', tr.hasta.color, Math.min(1, q * 1.15));
              return (
                <span
                  key={tr.key}
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    color,
                    fontStyle: tr.hasta.cursiva ? 'italic' : 'normal',
                    opacity: Math.min(1, q * 1.25),
                    textShadow: brilloEntrada > 0.05 ? `0 0 ${Math.round(18 * brilloEntrada)}px #7FD1B9` : undefined,
                    transformOrigin: 'left center',
                    transform: `translate3d(calc(${tr.hasta.col} * 1ch), ${(tr.hasta.linea * altoLinea + (1 - q) * 12).toFixed(2)}px, 0) scale(${(0.86 + q * 0.14).toFixed(3)})`,
                  }}
                >
                  {tr.texto}
                </span>
              );
            })}
          </div>
        </div>

        {/* Barra de salida opcional (se despliega suavemente al terminar el último paso) */}
        {v.salida && sSalida > 0.01 && (
          <div
            style={{
              height: Math.round(altoSalida * sSalida),
              padding: '0 24px',
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              overflow: 'hidden',
              borderTop: '1px solid rgba(127, 209, 185, 0.24)',
              background: 'rgba(10, 26, 28, 0.72)',
              opacity: Math.min(1, sSalida * 1.4),
            }}
          >
            <div
              style={{
                width: 38,
                height: 38,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Sequence from={Math.max(0, Math.round(tSalida * c.fps))} layout="none">
                <MicroLottie tipo="check" size={38} />
              </Sequence>
            </div>
            <div
              style={{
                fontFamily: MONO,
                fontWeight: 700,
                fontSize: 25,
                color: '#7FD1B9',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {v.salida}
            </div>
          </div>
        )}

        {/* Riel inferior de progreso de transformación */}
        <div style={{ height: 5, background: 'rgba(244,241,255,0.08)', position: 'relative' }}>
          <div
            style={{
              height: '100%',
              width: `${(((idxPlan + pMorph) / Math.max(1, planes.length)) * 100).toFixed(2)}%`,
              background: `linear-gradient(90deg, ${acento}, #7FD1B9)`,
              boxShadow: `0 0 12px ${acento}`,
            }}
          />
        </div>
      </div>
    </div>
  );
};

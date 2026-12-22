import React from 'react';
import { interpolate } from 'remotion';
import { FONDO, MONO, TABULAR, TENUE, TEXTO, TINTA, TITULO } from '../../temaCodigo';
import { ItemVisual } from '../../types';
import { IconoCirculo } from '../IconosCodigo';
import { Ctx, entrada, panelGlass, siluetaGlass, ultimo } from '../visualComun';
import { CON_FRENO, CON_FRENO_EXPO } from '../../curvas';

const fijar = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/**
 * Lista editorial de 2 o 3 puntos (noticias): números grandes unidos por una línea que se dibuja,
 * cada punto entra cuando la voz lo nombra, el que se está explicando queda iluminado y los anteriores
 * se atenúan. Ocupa todo el alto disponible en lugar de dejar tarjetas sueltas flotando.
 */
export const ListaEditorial: React.FC<{
  items: ItemVisual[];
  ms: number[];
  c: Ctx;
  paleta: string[];
  acento: string;
  ancho: number;
  alto: number;
}> = ({ items, ms, c, paleta, acento, ancho, alto }) => {
  const n = items.length;
  const HUECO = 26;
  const altoFila = Math.min(250, Math.floor((alto - HUECO * (n - 1)) / n));
  const altoTotal = altoFila * n + HUECO * (n - 1);
  const arriba = Math.max(0, (alto - altoTotal) / 2);
  const activa = ultimo(ms, c.t);
  const xNumero = 46;
  // interpolate pide un rango estrictamente creciente: dos claves pueden caer en el mismo segundo
  const rango = ms.slice(0, n).reduce<number[]>((acc, m) => [...acc, Math.max(m + 0.15, (acc[acc.length - 1] ?? -Infinity) + 0.01)], []);
  return (
    <div style={{ position: 'relative', width: ancho, height: alto }}>
      {/* Línea que une los números y crece hasta el último punto que ya apareció */}
      <div
        style={{
          position: 'absolute',
          left: xNumero - 1.5,
          top: arriba + altoFila / 2,
          width: 3,
          height: (altoFila + HUECO) * (n - 1),
          background: 'rgba(244,241,255,0.08)',
          borderRadius: 2,
        }}
      >
        <div
          style={{
            width: '100%',
            height: `${n > 1 ? interpolate(c.t, rango, rango.map((_, i) => (i / (n - 1)) * 100), fijar) : 0}%`,
            background: `linear-gradient(180deg, ${acento}, ${acento}55)`,
            borderRadius: 2,
          }}
        />
      </div>
      {items.map((item, i) => {
        const color = i === 0 ? acento : paleta[(i - 1) % paleta.length];
        const s = entrada(c, ms[i], 190);
        const esActiva = i === activa;
        const pasada = activa > i;
        const atenua = pasada ? interpolate(c.t, [ms[activa], ms[activa] + 0.35], [0, 1], CON_FRENO) : 0;
        const top = arriba + i * (altoFila + HUECO);
        const revela = interpolate(c.t, [ms[i] + 0.05, ms[i] + 0.5], [0, 100], CON_FRENO_EXPO);
        return (
          <React.Fragment key={i}>
            {/* Número del punto, sobre la línea */}
            <div
              style={{
                position: 'absolute',
                left: 0,
                top: top + altoFila / 2 - 46,
                width: 92,
                height: 92,
                borderRadius: 46,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: s > 0 ? (esActiva ? color : FONDO) : FONDO,
                border: `3px solid ${s > 0 ? color : 'rgba(244,241,255,0.12)'}`,
                boxShadow: esActiva ? `0 0 30px ${color}66` : 'none',
                fontFamily: MONO,
                fontWeight: 700,
                fontSize: 34,
                color: esActiva ? FONDO : s > 0 ? color : 'rgba(244,241,255,0.3)',
                ...TABULAR,
                transform: `scale(${(0.85 + 0.15 * Math.min(1, s)).toFixed(3)})`,
              }}
            >
              {String(i + 1).padStart(2, '0')}
            </div>
            {/* Tarjeta del punto: silueta mientras espera, luego entra desde la izquierda */}
            <div style={{ position: 'absolute', left: 124, right: 0, top, height: altoFila }}>
              {s < 1 && <div style={{ position: 'absolute', inset: 0, ...siluetaGlass(28), opacity: 1 - s }} />}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  boxSizing: 'border-box',
                  ...panelGlass(color, esActiva, 28),
                  display: 'flex',
                  alignItems: 'center',
                  gap: 28,
                  padding: '0 34px 0 30px',
                  overflow: 'hidden',
                  opacity: Math.min(1, s * 1.6) * (1 - 0.45 * atenua),
                  transform: `translateX(${((1 - s) * -70).toFixed(1)}px) scale(${(1 - 0.03 * atenua).toFixed(4)})`,
                  transformOrigin: 'left center',
                }}
              >
                {/* Barra de acento a la izquierda del punto activo */}
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: 7,
                    background: color,
                    opacity: esActiva ? 1 : 0.35,
                    boxShadow: esActiva ? `0 0 18px ${color}` : 'none',
                  }}
                />
                <IconoCirculo tipo={item.icono} fondo={color} tinta={FONDO} size={Math.min(112, altoFila * 0.5)} contexto={`${item.texto} ${item.detalle ?? ''}`} />
                <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8, clipPath: `inset(0 ${100 - revela}% 0 0)` }}>
                  <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: altoFila >= 200 ? 56 : 48, lineHeight: 1.0, letterSpacing: '-0.028em', color: TINTA, textWrap: 'balance' }}>
                    {item.texto}
                  </div>
                  {item.detalle && (
                    <div style={{ fontFamily: TEXTO, fontWeight: 600, fontSize: altoFila >= 200 ? 33 : 29, lineHeight: 1.22, color: TENUE }}>{item.detalle}</div>
                  )}
                </div>
              </div>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
};

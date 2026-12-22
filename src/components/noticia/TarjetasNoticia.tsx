import React from 'react';
import { interpolate } from 'remotion';
import { FONDO, MONO, TABULAR, TENUE, TEXTO, TINTA, TITULO } from '../../temaCodigo';
import { ItemVisual } from '../../types';
import { IconoCirculo } from '../IconosCodigo';
import { Ctx, entrada, panelGlass, siluetaGlass, ultimo } from '../visualComun';
import { CON_FRENO, CON_FRENO_EXPO } from '../../curvas';

const fijar = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

type Props = { items: ItemVisual[]; ms: number[]; c: Ctx; paleta: string[]; acento: string; ancho: number; alto: number };

const colorDe = (i: number, acento: string, paleta: string[]) => (i === 0 ? acento : paleta[(i - 1) % paleta.length] ?? acento);

/**
 * Mazo de tarjetas (2 o 3 puntos): cada punto es una tarjeta grande que llega volando y se pone
 * encima de la anterior cuando la voz lo nombra; las ya explicadas quedan detrás, asomando como
 * un mazo. Una sola idea a la vez, en grande, con su número de avance.
 */
export const MazoTarjetas: React.FC<Props> = ({ items, ms, c, paleta, acento, ancho, alto }) => {
  const n = items.length;
  const activa = Math.max(0, ultimo(ms, c.t));
  const ASOMA = 46;
  const altoCarta = Math.min(600, alto - ASOMA * (n - 1) - 40);
  const anchoCarta = ancho - 40;
  const baseTop = Math.max(ASOMA * (n - 1), (alto - altoCarta) / 2 + (ASOMA * (n - 1)) / 2);
  return (
    <div style={{ position: 'relative', width: ancho, height: alto, perspective: 2000 }}>
      {items.map((item, i) => {
        const color = colorDe(i, acento, paleta);
        const s = entrada(c, ms[i], 150);
        if (s <= 0 && i > 0) return null;
        // Cuántas tarjetas tiene encima (0 = al frente); se anima al llegar la siguiente
        const encima = items.reduce((acc, _, k) => (k > i ? acc + entrada(c, ms[k], 150) : acc), 0);
        const esFrente = i === activa;
        const vuelo = 1 - s;
        const top = baseTop - encima * ASOMA;
        const escala = 1 - encima * 0.06;
        const luz = 1 - Math.min(1, encima) * 0.45;
        const revela = interpolate(c.t, [ms[i] + 0.15, ms[i] + 0.6], [0, 100], CON_FRENO_EXPO);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: 20,
              top,
              width: anchoCarta,
              height: altoCarta,
              zIndex: i,
              transformOrigin: '50% 0%',
              transform: `translate(${(vuelo * 260).toFixed(1)}px, ${(vuelo * 520).toFixed(1)}px) rotate(${(vuelo * 14).toFixed(2)}deg) rotateX(${(vuelo * -24).toFixed(2)}deg) scale(${escala.toFixed(4)})`,
              opacity: Math.min(1, s * 2),
              filter: `brightness(${luz.toFixed(3)})`,
            }}
          >
            <div
              style={{
                position: 'absolute',
                inset: 0,
                boxSizing: 'border-box',
                ...panelGlass(color, esFrente, 38),
                // Opaca: en un mazo la tarjeta de atrás no debe verse a través de la de enfrente
                background: 'linear-gradient(168deg, #1d1937 0%, #0d0b1c 100%)',
                backdropFilter: 'none',
                WebkitBackdropFilter: 'none',
                boxShadow: `0 40px 80px rgba(0,0,0,0.55), 0 0 ${esFrente ? 50 : 0}px ${color}33`,
                padding: '44px 48px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                overflow: 'hidden',
              }}
            >
              {/* Número de avance y ícono */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <IconoCirculo tipo={item.icono} fondo={color} tinta={FONDO} size={124} contexto={`${item.texto} ${item.detalle ?? ''}`} />
                <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 34, color, ...TABULAR }}>
                  {String(i + 1).padStart(2, '0')}
                  <span style={{ color: 'rgba(244,241,255,0.35)' }}> / {String(n).padStart(2, '0')}</span>
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16, clipPath: `inset(0 ${100 - revela}% 0 0)` }}>
                <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 74, lineHeight: 0.98, letterSpacing: '-0.03em', color: TINTA, textWrap: 'balance' }}>{item.texto}</div>
                {item.detalle && <div style={{ fontFamily: TEXTO, fontWeight: 600, fontSize: 38, lineHeight: 1.2, color: TENUE }}>{item.detalle}</div>}
              </div>
              {/* Barra de avance de la tarjeta al pie */}
              <div style={{ display: 'flex', gap: 10 }}>
                {items.map((_, k) => (
                  <div key={k} style={{ flex: 1, height: 6, borderRadius: 3, background: k <= i ? color : 'rgba(244,241,255,0.12)' }} />
                ))}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

/**
 * Mosaico (4 a 6 puntos): cuadrícula de dos columnas donde cada pieza se voltea al aparecer; la que
 * se está explicando se ilumina y crece un poco, y las demás bajan la luz para que el ojo sepa dónde mirar.
 */
export const MosaicoTarjetas: React.FC<Props> = ({ items, ms, c, paleta, acento, ancho, alto }) => {
  const n = items.length;
  const activa = ultimo(ms, c.t);
  const todas = c.t > ms[n - 1] + 1.2;
  const filas = Math.ceil(n / 2);
  const HUECO = 22;
  const altoFila = Math.min(300, Math.floor((alto - HUECO * (filas - 1)) / filas));
  const altoTotal = altoFila * filas + HUECO * (filas - 1);
  const arriba = Math.max(0, (alto - altoTotal) / 2);
  const anchoCelda = (ancho - HUECO) / 2;
  return (
    <div style={{ position: 'relative', width: ancho, height: alto, perspective: 1800 }}>
      {items.map((item, i) => {
        const color = colorDe(i, acento, paleta);
        const s = entrada(c, ms[i], 170);
        const fila = Math.floor(i / 2);
        const ancha = n % 2 === 1 && i === n - 1;
        const left = ancha ? 0 : (i % 2) * (anchoCelda + HUECO);
        const w = ancha ? ancho : anchoCelda;
        const top = arriba + fila * (altoFila + HUECO);
        const esActiva = i === activa && !todas;
        const foco = interpolate(c.t, [ms[i], ms[i] + 0.3], [0, 1], CON_FRENO) * (esActiva ? 1 : 0);
        const apagada = activa > i && !todas ? 1 : 0;
        return (
          <div key={i} style={{ position: 'absolute', left, top, width: w, height: altoFila }}>
            {s < 1 && <div style={{ position: 'absolute', inset: 0, ...siluetaGlass(30), opacity: 1 - s }} />}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                boxSizing: 'border-box',
                ...panelGlass(color, esActiva, 30),
                padding: ancha ? '0 36px' : '30px 28px',
                display: 'flex',
                flexDirection: ancha ? 'row' : 'column',
                alignItems: ancha ? 'center' : 'flex-start',
                justifyContent: ancha ? 'flex-start' : 'space-between',
                gap: ancha ? 28 : 14,
                overflow: 'hidden',
                opacity: Math.min(1, s * 1.8) * (1 - 0.4 * apagada),
                transformOrigin: '50% 100%',
                transform: `rotateX(${((1 - s) * 80).toFixed(2)}deg) scale(${(1 + 0.035 * foco).toFixed(4)})`,
                zIndex: esActiva ? 2 : 1,
              }}
            >
              {/* Número grande de fondo, como marca de agua */}
              <div
                style={{
                  position: 'absolute',
                  right: 16,
                  bottom: -26,
                  fontFamily: TITULO,
                  fontWeight: 800,
                  fontSize: 170,
                  lineHeight: 1,
                  color,
                  opacity: 0.1 + 0.1 * foco,
                  ...TABULAR,
                }}
              >
                {i + 1}
              </div>
              <IconoCirculo tipo={item.icono} fondo={color} tinta={FONDO} size={ancha ? 104 : 92} contexto={`${item.texto} ${item.detalle ?? ''}`} />
              <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: ancha ? 52 : 44, lineHeight: 1.0, letterSpacing: '-0.025em', color: TINTA, textWrap: 'balance' }}>{item.texto}</div>
                {item.detalle && <div style={{ fontFamily: TEXTO, fontWeight: 600, fontSize: ancha ? 30 : 27, lineHeight: 1.2, color: TENUE }}>{item.detalle}</div>}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

/** Qué formato usar para las tarjetas de una noticia. Sin etiquetas: 2–3 puntos alternan lista y mazo según la escena; 4–6, mosaico. */
export type FormatoTarjetas = 'lista' | 'mazo' | 'mosaico' | null;
export const formatoTarjetas = (n: number, conEtiquetas: boolean, numeroEscena: number): FormatoTarjetas => {
  if (conEtiquetas) return null;
  if (n >= 2 && n <= 3) return numeroEscena % 2 === 0 ? 'mazo' : 'lista';
  if (n >= 4 && n <= 6) return 'mosaico';
  return null;
};

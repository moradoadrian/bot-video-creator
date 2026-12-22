/**
 * Capa de la voz en las noticias: subtítulos y presentador (DevMorado).
 * Vive fuera de las transiciones de escena: no sale volando en cada corte y siempre está en el mismo lugar.
 */
import React from 'react';
import { interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { SUBTITULOS } from '../../composicion';
import { agruparParaLeer, esClave, esPalabraFuerte, indiceActual } from '../../subtitulos';
import { TEXTO, TINTA } from '../../temaCodigo';
import { ConfigPersonaje, Palabra } from '../../types';
import { Personaje } from '../Personaje';
import { CON_ARRANQUE, CON_FRENO } from '../../curvas';

const fijar = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const CENTRO_BANDA = (SUBTITULOS.arriba + SUBTITULOS.abajo) / 2;

type Dicha = { texto: string; inicio: number };

/** Sin tiempos reales de la voz: cada palabra recibe un inicio proporcional a su largo. */
const estimarPalabras = (texto: string, duracion: number): Dicha[] => {
  const ws = texto.split(/\s+/).filter(Boolean);
  const total = ws.reduce((a, w) => a + w.length + 1, 0);
  let acc = 0;
  return ws.map((w) => {
    const d = { texto: w, inicio: (acc / total) * duracion };
    acc += w.length + 1;
    return d;
  });
};

/** Columna de texto de los subtítulos: deja libre el lugar del presentador a la izquierda. */
export const COLUMNA_CON_PRESENTADOR = { left: 262, right: 145 } as const;
export const COLUMNA_CENTRADA = { left: 70, right: 145 } as const;
/** Cierre con DevMorado de cuerpo completo a la derecha: los subtítulos ocupan la columna izquierda. */
export const COLUMNA_CIERRE_CUERPO = { left: 70, right: 470 } as const;

/**
 * Subtítulos de noticia: frases cortas que se leen de un vistazo (cortadas en la puntuación y sin dejar
 * artículos colgando), la palabra que se dice resaltada y las palabras clave en color. Cada frase entra
 * con un ascenso corto que se enfoca, sin rebotes que distraigan.
 */
export const SubtituloNoticia: React.FC<{
  texto: string;
  duracionSeg: number;
  acento: string;
  claves: Set<string>;
  palabras?: Palabra[];
  ocultar?: number;
  columna: { left: number; right: number };
}> = ({ texto, duracionSeg, acento, claves, palabras, ocultar = 0, columna }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const grupos = React.useMemo(() => {
    const base: Dicha[] = palabras?.length ? palabras.map((p) => ({ texto: p.texto, inicio: p.inicio })) : estimarPalabras(texto, duracionSeg);
    return agruparParaLeer(base, 4, 18);
  }, [palabras, texto, duracionSeg]);
  if (!grupos.length) return null;
  const g = indiceActual(grupos, (x) => x[0].inicio, t);
  const grupo = grupos[g];
  const activa = indiceActual(grupo, (p) => p.inicio, t);
  const e = interpolate(t - grupo[0].inicio, [0, 5 / fps], [0, 1], CON_FRENO);
  const colorFuerte = acento === '#FF7A8A' ? '#FFB454' : '#FF7A8A';
  const sombra = '0 4px 18px rgba(0, 0, 0, 0.94), 0 1px 4px rgba(0, 0, 0, 0.98)';
  return (
    <>
      {/* Degradado en la base para que el texto se lea sobre cualquier foto */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 640,
          pointerEvents: 'none',
          background: 'linear-gradient(180deg, transparent 0%, rgba(7, 6, 18, 0.42) 40%, rgba(7, 6, 18, 0.78) 100%)',
          opacity: 1 - ocultar,
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: SUBTITULOS.arriba,
          height: SUBTITULOS.abajo - SUBTITULOS.arriba,
          left: columna.left,
          right: columna.right,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            alignItems: 'center',
            columnGap: 4,
            rowGap: 6,
            fontFamily: TEXTO,
            fontWeight: 800,
            fontSize: 56,
            lineHeight: 1.14,
            letterSpacing: '-0.02em',
            textAlign: 'center',
            opacity: (1 - ocultar) * e,
            transform: `translateY(${((1 - e) * 12).toFixed(1)}px)`,
            filter: e < 0.98 ? `blur(${((1 - e) * 5).toFixed(2)}px)` : undefined,
          }}
        >
          {grupo.map((p, i) => {
            const esActiva = i === activa && t >= p.inicio;
            const yaDicha = i < activa;
            const clave = esClave(p.texto, claves);
            const fuerte = esPalabraFuerte(p.texto);
            const colorDest = clave ? acento : fuerte ? colorFuerte : acento;
            const solida = esActiva && (clave || fuerte);
            const s = esActiva ? interpolate(t - p.inicio, [0, 0.12], [0, 1], CON_FRENO) : 1;
            // Mismo padding en todas: la píldora se mueve sin empujar a las demás palabras
            return (
              <span
                key={`${g}-${i}`}
                style={{
                  display: 'inline-block',
                  padding: '4px 12px',
                  margin: '0 -3px',
                  borderRadius: 14,
                  background: esActiva ? (solida ? colorDest : `${acento}30`) : 'transparent',
                  border: esActiva && !solida ? `1px solid ${acento}77` : '1px solid transparent',
                  boxShadow: esActiva ? (solida ? `0 8px 26px ${colorDest}55, 0 2px 10px rgba(0,0,0,0.55)` : '0 4px 14px rgba(0,0,0,0.6)') : 'none',
                  color: esActiva ? (solida ? '#0E0C1E' : '#FFFFFF') : yaDicha ? (clave || fuerte ? colorDest : TINTA) : 'rgba(244, 241, 255, 0.55)',
                  textShadow: solida ? 'none' : sombra,
                  transform: esActiva ? `translateY(${(-2 * s).toFixed(1)}px) scale(${(0.98 + 0.05 * s).toFixed(3)})` : 'none',
                }}
              >
                {p.texto}
              </span>
            );
          })}
        </div>
      </div>
    </>
  );
};

/** Forma de una reacción: sube rápido y se apaga en ~0.5 s. */
const reaccion = (dt: number) => (dt < 0 || dt > 0.5 ? 0 : Math.sin(Math.PI * Math.min(1, dt / 0.5)) * (1 - dt / 0.5) ** 0.3);

/**
 * DevMorado como presentador: entra al empezar el video, se queda junto a los subtítulos mientras habla
 * (el anillo sigue su voz) y reacciona cuando aparece algo importante en la escena. Se aparta cuando
 * cae el golpe de texto y se despide antes del cierre, donde su retrato completo toma el lugar.
 */
export const Presentador: React.FC<{
  config?: ConfigPersonaje;
  audio?: string;
  acento: string;
  /** Tamaño al empezar el bloque y tamaño en que se asienta. */
  tamDesde: number;
  tam: number;
  entra: boolean;
  sale: boolean;
  /** Segundos del bloque en que reacciona (aparece un elemento clave). */
  reacciones: number[];
  ocultar?: number;
}> = ({ config, audio, acento, tamDesde, tam, entra, sale, reacciones, ocultar = 0 }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  if (!config) return null;
  const t = frame / fps;
  const tamActual = interpolate(frame, [0, 12], [tamDesde, tam], { ...fijar, easing: (x) => 1 - (1 - x) ** 3 });
  const pEntrada = entra ? interpolate(frame, [0, 14], [0, 1], { ...fijar, easing: (x) => 1 - (1 - x) ** 3 }) : 1;
  const pSalida = sale ? interpolate(frame, [durationInFrames - 10, durationInFrames - 1], [0, 1], CON_ARRANQUE) : 0;
  const r = reacciones.reduce((m, t0) => Math.max(m, reaccion(t - t0)), 0);
  const anillo = reacciones.map((t0) => t - t0).find((dt) => dt >= 0 && dt < 0.6);
  const visible = pEntrada * (1 - pSalida) * (1 - ocultar);
  if (visible <= 0.01) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: 64 + (176 - tamActual) / 2,
        top: CENTRO_BANDA - tamActual / 2,
        width: tamActual,
        height: tamActual,
        opacity: Math.min(1, visible * 1.4),
        transform: [
          `translateX(${((1 - pEntrada) * -60).toFixed(1)}px)`,
          `translateY(${(pSalida * 30).toFixed(1)}px)`,
          `scale(${(0.7 + 0.3 * pEntrada - 0.25 * pSalida - 0.2 * ocultar + 0.08 * r).toFixed(4)})`,
          `rotate(${((1 - pEntrada) * -10 - 5 * r).toFixed(2)}deg)`,
        ].join(' '),
      }}
    >
      {anillo !== undefined && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            border: `4px solid ${acento}`,
            opacity: (1 - anillo / 0.6) * 0.8,
            transform: `scale(${1 + (anillo / 0.6) * 0.55})`,
          }}
        />
      )}
      <Personaje config={config} audio={audio} tam={tamActual} acento={acento} sinEntrada />
    </div>
  );
};

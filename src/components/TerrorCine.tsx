/**
 * Capas cinematográficas para las historias de terror fotorrealistas:
 * - TomasCine: multi-toma sincronizada con las palabras de la voz, movimientos de cámara,
 *   rack focus, transiciones (corte, fundido, apagón) y aberración cromática en golpes.
 * - AtmosferaCine: polvo flotante con profundidad, bruma sutil, lluvia + gotas en lente y relámpagos en exteriores.
 * - TensionTunel: visión de túnel reactiva al latido durante apariciones y clímax.
 * - SombraProyectada: silueta humana alargada proyectada sobre la escena (en lugar de un óvalo negro).
 * - CapaGrading (debajo de textos) + CapaHudEstetica (encima): separa el tinte IR/grading de los subtítulos
 *   para que el rojo carmesí conserve su contraste en CCTV y VHS.
 * - TransicionBloqueTerror: transiciones temáticas entre escenas (`cine` film burn, `vhs` tracking tear, `cctv` pérdida de señal).
 * Todo se deriva deterministamente del cuadro actual (mismo guion y voz → mismo video).
 */
import { noise2D } from '@remotion/noise';
import React from 'react';
import { AbsoluteFill, Img, interpolate, random, staticFile, useCurrentFrame } from 'remotion';
import { FPS } from '../bloques';
import { momentosClave } from '../momentos';
import { CamaraTerror, EscenarioTerror, EstiloTerror, EstiloVisualTerror, LuzTerror, Palabra, TipoEventoTerror, TomaTerror } from '../types';

const MONO = '"JetBrains Mono", monospace';
const fijar = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const c01 = (x: number) => Math.min(1, Math.max(0, x));
const easeOut = (x: number) => 1 - (1 - c01(x)) ** 3;

export type TomaProgramada = {
  toma: TomaTerror & { imagen: string };
  desde: number;
  hasta: number;
  indice: number;
};

/**
 * Calcula en qué segundo entra cada toma con imagen generada dentro de un bloque.
 * Se adelanta 0.12 s sobre la palabra clave para que la revelación visual coincida con la voz.
 */
export const tiemposTomas = (
  tomas: TomaTerror[] | undefined,
  narracion: string,
  duracion: number,
  palabras?: Palabra[],
): TomaProgramada[] => {
  if (!tomas?.length) return [];
  const claves = tomas.slice(1).map((t) => t.clave ?? '');
  const ms = claves.length ? momentosClave(claves, narracion, duracion, palabras) : [];
  const inicios = tomas.map((_, i) => (i === 0 ? 0 : Math.max(0.2, (ms[i - 1]?.t ?? (duracion * i) / tomas.length) - 0.12)));
  const validas: { toma: TomaTerror & { imagen: string }; desde: number; indice: number }[] = [];
  tomas.forEach((toma, i) => {
    if (toma.imagen) validas.push({ toma: toma as TomaTerror & { imagen: string }, desde: inicios[i], indice: i });
  });
  return validas.map((item, k) => ({
    ...item,
    desde: k === 0 ? 0 : item.desde,
    hasta: k < validas.length - 1 ? validas[k + 1].desde : duracion,
  }));
};

/**
 * Volumen dinámico del audio ambiente: cae casi a silencio 0.42 s antes de cada `golpe`
 * para maximizar el impacto del susto y vuelve despacio después.
 */
export const volumenAmbienteTerror = (tGlobal: number, golpesGlobales: number[], base: number): number => {
  let factor = 1;
  for (const tg of golpesGlobales) {
    const d = tGlobal - tg;
    if (d >= -0.45 && d < 0) {
      factor = Math.min(factor, interpolate(d, [-0.45, -0.15, 0], [1, 0.12, 0.08], fijar));
    } else if (d >= 0 && d < 0.95) {
      factor = Math.min(factor, interpolate(d, [0, 0.25, 0.95], [0.08, 0.25, 1], fijar));
    }
  }
  return base * factor;
};

/** Filtro base de color grading según la estética elegida para la historia. */
export const filtroEstetica = (estetica: EstiloTerror): string => {
  if (estetica === 'vhs') return 'contrast(1.16) saturate(0.72) brightness(0.93) sepia(0.08) hue-rotate(-6deg)';
  if (estetica === 'cctv') return 'saturate(0.14) contrast(1.28) brightness(0.95)';
  return 'contrast(1.11) saturate(0.8) brightness(0.94)';
};

/**
 * Intensidad de relámpago distante (0–1) con doble destello natural cada ~9–12 s.
 * Determinista por bloque para que el mismo video siempre genere el mismo destello.
 */
export const relampagoEn = (t: number, semilla: number): number => {
  const periodo = 10.5 + (semilla % 3) * 1.4;
  const fase = (t + 4.2 + semilla * 2.3) % periodo;
  // Doble pulso rápido: pico principal (0.04s) + réplica más tenue (0.19s)
  if (fase < 0.08) return interpolate(fase, [0, 0.025, 0.08], [0, 0.9, 0.12], fijar);
  if (fase < 0.26) return interpolate(fase, [0.08, 0.14, 0.18, 0.26], [0.12, 0.58, 0.22, 0], fijar);
  return 0;
};

/** Pulso doble de latido cardiaco (lub-dub) en rango 0–1. */
export const pulsoLatido = (t: number, bpm = 68): number => {
  const ciclo = 60 / bpm;
  const p = (t % ciclo) / ciclo;
  const lub = Math.exp(-(((p - 0.12) / 0.045) ** 2));
  const dub = 0.62 * Math.exp(-(((p - 0.27) / 0.055) ** 2));
  return Math.min(1, lub + dub);
};

const transformCamara = (
  camara: CamaraTerror,
  p: number,
  tLocal: number,
  estetica: EstiloTerror,
  semilla: number,
  empujeTension: number,
): { x: number; y: number; esc: number; giro: number } => {
  const ampMano = estetica === 'vhs' ? 1.5 : estetica === 'cctv' ? 0.08 : 0.7;
  const rx = noise2D(`t-cx-${semilla}`, tLocal * (estetica === 'vhs' ? 0.55 : 0.18), 0) * 14 * ampMano;
  const ry = noise2D(`t-cy-${semilla}`, 0, tLocal * (estetica === 'vhs' ? 0.5 : 0.16)) * 11 * ampMano;
  const giro = noise2D(`t-cr-${semilla}`, tLocal * 0.16, semilla) * (estetica === 'vhs' ? 0.95 : estetica === 'cctv' ? 0.04 : 0.4);

  let esc = 1.06;
  let tx = 0;
  let ty = 0;

  if (camara === 'acercar') {
    esc = 1.04 + 0.13 * p;
    ty = -14 * p;
  } else if (camara === 'alejar') {
    esc = 1.17 - 0.12 * p;
    ty = 12 * (1 - p);
  } else if (camara === 'paneo-izq') {
    esc = 1.12 + 0.03 * p;
    tx = 44 - 88 * p;
  } else if (camara === 'paneo-der') {
    esc = 1.12 + 0.03 * p;
    tx = -44 + 88 * p;
  } else {
    // fija: respiración casi imperceptible para generar incomodidad
    esc = 1.03 + 0.025 * p;
  }

  return { x: tx + rx, y: ty + ry, esc: esc + empujeTension, giro };
};

export const TomasCine: React.FC<{
  programadas: TomaProgramada[];
  t: number;
  estetica: EstiloTerror;
  eventos: { tipo: TipoEventoTerror; t: number }[];
  esCierre?: boolean;
  semillaBloque: number;
}> = ({ programadas, t, estetica, eventos, esCierre, semillaBloque }) => {
  const frame = useCurrentFrame();

  // Intensidad de aberración cromática, empuje de zoom y pico de contraste por golpe o falla VHS
  let aberracion = estetica === 'vhs' ? 1.8 : 0;
  let empujeTension = 0;
  let picoContraste = 0;
  eventos.forEach((e) => {
    const d = t - e.t;
    if (d < 0) return;
    if (e.tipo === 'golpe' && d < 0.42) {
      aberracion = Math.max(aberracion, interpolate(d, [0, 0.04, 0.38], [18, 13, 0], fijar));
      empujeTension = Math.max(empujeTension, interpolate(d, [0, 0.05, 0.42], [0.02, 0.07, 0], fijar));
      picoContraste = Math.max(picoContraste, interpolate(d, [0, 0.04, 0.22], [0.35, 0.25, 0], fijar));
    } else if (e.tipo === 'parpadeo' && d < 1.2) {
      aberracion = Math.max(aberracion, random(`ab-${Math.floor(frame / 2)}`) > 0.65 ? 6 : 0);
    } else if ((e.tipo === 'figura' || e.tipo === 'ojos' || e.tipo === 'puerta' || e.tipo === 'mano') && d < 1.6) {
      empujeTension = Math.max(empujeTension, interpolate(d, [0, 0.45, 1.6], [0, 0.028, 0.015], fijar));
    }
  });

  // Oscurecimiento breve cuando la siguiente toma entra con transición "apagon"
  let dipApagon = 0;
  for (let k = 1; k < programadas.length; k++) {
    const tp = programadas[k];
    if (tp.toma.transicion !== 'apagon') continue;
    const d = t - tp.desde;
    if (d >= -0.18 && d <= 0.32) {
      dipApagon = Math.max(dipApagon, d < 0 ? interpolate(d, [-0.18, 0], [0, 1], fijar) : interpolate(d, [0, 0.08, 0.32], [1, 1, 0], fijar));
    }
  }

  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      {programadas.map((item, k) => {
        const trans = item.toma.transicion ?? (k === 0 ? 'corte' : 'corte');
        const durFundido = trans === 'fundido' ? 0.55 : 0;
        const visibleDesde = item.desde - (trans === 'fundido' ? 0.05 : 0);
        const visibleHasta = k < programadas.length - 1 ? programadas[k + 1].desde + 0.6 : Infinity;
        if (t < visibleDesde || t > visibleHasta) return null;

        const durToma = Math.max(0.8, item.hasta - item.desde);
        const tLocal = Math.max(0, t - item.desde);
        const p = c01(tLocal / durToma);
        const opacidad = k === 0 || durFundido === 0 ? 1 : easeOut(tLocal / durFundido);

        // Micro golpe de enfoque óptico al entrar una nueva toma (excepto si es edición del mismo cuadro)
        const blurEntrada =
          k > 0 && !item.toma.editarAnterior && trans !== 'fundido'
            ? interpolate(tLocal, [0, 0.24], [3.5, 0], fijar)
            : 0;
        const punchCorte = k > 0 && trans === 'corte' ? interpolate(tLocal, [0, 0.14], [0.022, 0], fijar) : 0;

        const camaraDefecto: CamaraTerror = esCierre
          ? 'alejar'
          : estetica === 'cctv'
            ? 'fija'
            : (['acercar', 'paneo-der', 'alejar', 'paneo-izq'] as const)[(semillaBloque + k) % 4];
        const cam = transformCamara(item.toma.camara ?? camaraDefecto, p, tLocal, estetica, semillaBloque * 10 + k, empujeTension + punchCorte);
        const src = staticFile(item.toma.imagen);
        const filtroBase = `${filtroEstetica(estetica)}${picoContraste > 0.02 ? ` contrast(${(1 + picoContraste).toFixed(2)})` : ''}${blurEntrada > 0.1 ? ` blur(${blurEntrada.toFixed(1)}px)` : ''}`;
        const estiloImg: React.CSSProperties = {
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `translate(${cam.x.toFixed(1)}px, ${cam.y.toFixed(1)}px) scale(${cam.esc.toFixed(4)}) rotate(${cam.giro.toFixed(2)}deg)`,
          filter: filtroBase,
        };

        return (
          <AbsoluteFill key={k} style={{ opacity: opacidad }}>
            <Img src={src} style={estiloImg} />
            {aberracion > 0.8 && (
              <>
                <Img
                  src={src}
                  style={{
                    ...estiloImg,
                    transform: `translate(${(cam.x + aberracion).toFixed(1)}px, ${cam.y.toFixed(1)}px) scale(${cam.esc.toFixed(4)}) rotate(${cam.giro.toFixed(2)}deg)`,
                    mixBlendMode: 'screen',
                    opacity: Math.min(0.42, aberracion * 0.032),
                    filter: 'contrast(1.2) saturate(2.2) sepia(1) hue-rotate(-50deg)',
                  }}
                />
                <Img
                  src={src}
                  style={{
                    ...estiloImg,
                    transform: `translate(${(cam.x - aberracion).toFixed(1)}px, ${cam.y.toFixed(1)}px) scale(${cam.esc.toFixed(4)}) rotate(${cam.giro.toFixed(2)}deg)`,
                    mixBlendMode: 'screen',
                    opacity: Math.min(0.35, aberracion * 0.026),
                    filter: 'contrast(1.2) saturate(2.2) sepia(1) hue-rotate(155deg)',
                  }}
                />
              </>
            )}
          </AbsoluteFill>
        );
      })}
      {dipApagon > 0.01 && <AbsoluteFill style={{ background: '#000', opacity: dipApagon }} />}
    </AbsoluteFill>
  );
};

const EXTERIORES: ReadonlySet<EscenarioTerror> = new Set(['bosque', 'carretera', 'cementerio', 'casa']);
const EXTERIORES_TORMENTA: ReadonlySet<EscenarioTerror> = new Set(['bosque', 'carretera', 'cementerio']);

/** Partículas de polvo en suspensión, bruma orgánica, lluvia + gotas en lente y relámpagos en exteriores. */
export const AtmosferaCine: React.FC<{
  t: number;
  escenario: EscenarioTerror;
  luz: LuzTerror;
  estetica: EstiloTerror;
  semilla?: number;
}> = ({ t, escenario, luz, estetica, semilla = 0 }) => {
  const llueve = EXTERIORES.has(escenario) && estetica !== 'cctv';
  const tormenta = EXTERIORES_TORMENTA.has(escenario) && estetica !== 'cctv' && luz !== 'vela';
  const rayo = tormenta ? relampagoEn(t, semilla) : 0;
  const colorPolvo = estetica === 'cctv' ? 'rgba(185,235,195,0.65)' : luz === 'vela' ? 'rgba(255,212,155,0.65)' : 'rgba(215,228,242,0.55)';
  const opBruma = EXTERIORES.has(escenario) ? 0.2 : 0.11;

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
      {/* Destello frío de relámpago lejano en exteriores */}
      {rayo > 0.02 && (
        <AbsoluteFill
          style={{
            mixBlendMode: 'screen',
            background: `radial-gradient(ellipse 115% 65% at ${30 + (semilla % 3) * 20}% 8%, rgba(196,222,255,${(rayo * 0.42).toFixed(3)}) 0%, rgba(145,180,225,${(rayo * 0.15).toFixed(3)}) 48%, transparent 82%)`,
          }}
        />
      )}

      {/* Bruma baja muy sutil, integrada con screen */}
      <AbsoluteFill style={{ mixBlendMode: 'screen', opacity: opBruma }}>
        {Array.from({ length: 5 }, (_, i) => {
          const r = (k: string) => random(`bruma-${i}-${k}`);
          const w = 900 + r('w') * 700;
          const x = ((r('x') * 2400 + t * (10 + r('v') * 18)) % 2400) - 900;
          const y = 1040 + r('y') * 520 + Math.sin(t * 0.25 + i) * 24;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: x,
                top: y - 190,
                width: w,
                height: 380,
                borderRadius: '50%',
                background:
                  estetica === 'cctv'
                    ? 'radial-gradient(ellipse, rgba(130,175,145,0.45) 0%, rgba(130,175,145,0.12) 45%, transparent 72%)'
                    : 'radial-gradient(ellipse, rgba(145,165,185,0.42) 0%, rgba(145,165,185,0.1) 48%, transparent 72%)',
                opacity: 0.65 + 0.35 * Math.sin(t * 0.35 + i * 1.9),
              }}
            />
          );
        })}
      </AbsoluteFill>

      {/* Motas de polvo / esporas flotando a tres profundidades */}
      <AbsoluteFill style={{ mixBlendMode: 'screen' }}>
        {Array.from({ length: 22 }, (_, i) => {
          const r = (k: string) => random(`mota-${i}-${k}`);
          const capa = i % 3;
          const tam = [3, 5.5, 11][capa] * (0.7 + r('s') * 0.6);
          const vel = [9, 17, 30][capa] * (0.7 + r('v') * 0.6);
          const x = (r('x') * 1160 - 40 + Math.sin(t * (0.35 + capa * 0.15) + i * 2.1) * (18 + capa * 16) + 1200) % 1200 - 60;
          const y = 1980 - ((r('y') * 2040 + t * vel) % 2040);
          const brillo = (0.35 + 0.65 * Math.sin(t * (0.9 + r('p') * 1.8) + i)) * [0.42, 0.28, 0.14][capa];
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: x,
                top: y,
                width: tam,
                height: tam,
                borderRadius: '50%',
                background: colorPolvo,
                filter: capa === 2 ? 'blur(2.5px)' : capa === 1 ? 'blur(0.8px)' : undefined,
                opacity: brillo,
              }}
            />
          );
        })}
      </AbsoluteFill>

      {/* Lluvia nocturna sutil + condensación desenfocada en bordes del lente */}
      {llueve && (
        <>
          <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0, opacity: 0.22 + rayo * 0.2 }}>
            {Array.from({ length: 42 }, (_, i) => {
              const r = (k: string) => random(`lluvia-${i}-${k}`);
              const vel = 1450 + r('v') * 950;
              const largo = 55 + r('l') * 75;
              const y = ((r('y') * 2200 + t * vel) % 2200) - 200;
              const x = ((r('x') * 1260 - y * 0.14 + 1400) % 1260) - 90;
              return (
                <line
                  key={i}
                  x1={x}
                  y1={y}
                  x2={x - largo * 0.14}
                  y2={y + largo}
                  stroke="#b8cbe0"
                  strokeWidth={0.9 + r('w') * 0.9}
                  strokeOpacity={0.28 + r('o') * 0.45}
                />
              );
            })}
          </svg>
          {/* Gotas bokeh desenfocadas cerca de las esquinas del lente */}
          <AbsoluteFill style={{ mixBlendMode: 'screen' }}>
            {Array.from({ length: 7 }, (_, i) => {
              const r = (k: string) => random(`gota-${semilla}-${i}-${k}`);
              const lado = i % 2 === 0 ? 40 + r('x') * 180 : 860 + r('x') * 170;
              const top = 260 + r('y') * 1200 + t * (4 + r('v') * 6);
              const tam = 14 + r('t') * 22;
              return (
                <div
                  key={i}
                  style={{
                    position: 'absolute',
                    left: lado,
                    top: top % 1800,
                    width: tam,
                    height: tam * 1.15,
                    borderRadius: '50%',
                    background: 'radial-gradient(circle at 35% 30%, rgba(220,235,255,0.45) 0%, rgba(160,188,220,0.14) 55%, transparent 75%)',
                    filter: 'blur(3.5px)',
                    opacity: 0.16 + rayo * 0.25,
                  }}
                />
              );
            })}
          </AbsoluteFill>
        </>
      )}
    </AbsoluteFill>
  );
};

/**
 * Silueta humana proyectada que cruza el encuadre como si alguien pasara frente a una fuente de luz.
 * Reemplaza el óvalo negro borroso con una forma corporal reconocible y perspectiva alargada.
 */
export const SombraProyectada: React.FC<{ progreso: number; conFoto: boolean }> = ({ progreso, conFoto }) => {
  if (progreso < 0 || progreso > 1) return null;
  const x = interpolate(progreso, [0, 1], [-820, 1340]);
  const inclinacion = interpolate(progreso, [0, 0.5, 1], [-10, -2, 8]);
  const op = Math.sin(Math.PI * progreso) * (conFoto ? 0.84 : 0.92);

  return (
    <div
      style={{
        position: 'absolute',
        top: 140,
        left: x,
        width: 680,
        height: 1780,
        pointerEvents: 'none',
        mixBlendMode: 'multiply',
        opacity: op,
        transform: `skewX(${inclinacion.toFixed(1)}deg)`,
        filter: conFoto ? 'blur(26px)' : 'blur(20px)',
      }}
    >
      <svg width={680} height={1780} viewBox="0 0 680 1780" style={{ width: '100%', height: '100%' }}>
        <path
          d="M340 90 C408 90 452 152 446 226 C442 276 418 320 392 346 C474 378 564 432 590 564 L636 1050 C642 1110 582 1126 558 1068 L516 740 L534 1780 L146 1780 L166 740 L122 1068 C98 1126 38 1110 44 1050 L90 564 C116 432 206 378 288 346 C262 320 238 276 234 226 C228 152 272 90 340 90 Z"
          fill="#020306"
        />
      </svg>
    </div>
  );
};

/**
 * Visión de túnel reactiva al latido durante apariciones (`figura`, `ojos`, `golpe`) o clímax.
 * Cierra ligeramente la periferia con un tinte carmesí oscuro sin ensuciar el centro de la foto.
 */
export const TensionTunel: React.FC<{
  t: number;
  eventos: { tipo: TipoEventoTerror; t: number }[];
  esClimax: boolean;
  energiaVoz?: number;
}> = ({ t, eventos, esClimax, energiaVoz = 0 }) => {
  let intensidad = esClimax ? 0.34 : 0;
  for (const e of eventos) {
    const d = t - e.t;
    if (d < 0) continue;
    if ((e.tipo === 'figura' || e.tipo === 'ojos') && d < 4.5) {
      intensidad = Math.max(intensidad, interpolate(d, [0, 0.35, 3.2, 4.5], [0, 0.72, 0.55, 0], fijar));
    } else if (e.tipo === 'golpe' && d < 2.2) {
      intensidad = Math.max(intensidad, interpolate(d, [0, 0.08, 2.2], [0, 0.9, 0], fijar));
    }
  }
  if (intensidad <= 0.02) return null;

  const latido = pulsoLatido(t, esClimax ? 76 : 64);
  const fuerza = Math.min(1, intensidad * (0.62 + 0.38 * latido) + energiaVoz * 0.08);
  const radioInterior = 42 - fuerza * 11;

  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        background: `radial-gradient(ellipse ${radioInterior + 24}% ${radioInterior + 14}% at 50% 45%, transparent ${radioInterior}%, rgba(90, 10, 18, ${(fuerza * 0.34).toFixed(3)}) 78%, rgba(8, 2, 4, ${(fuerza * 0.72).toFixed(3)}) 100%)`,
      }}
    />
  );
};

/**
 * Transiciones temáticas entre bloques (reemplazan el fade a negro genérico):
 * - `cctv`: pérdida de señal breve con estática y `NO SIGNAL · RECONNECTING`.
 * - `vhs`: salto de cinta analógica con bandas horizontales de tracking.
 * - `cine`: obturador 35mm con sutil *film burn* ámbar-carmesí en el borde.
 */
export const TransicionBloqueTerror: React.FC<{
  frame: number;
  frames: number;
  estetica: EstiloTerror;
  esPrimero: boolean;
  esUltimo: boolean;
  etiquetaCamara?: string;
}> = ({ frame, frames, estetica, esPrimero, esUltimo, etiquetaCamara }) => {
  const durEnt = esPrimero ? 0 : estetica === 'cine' ? 9 : 7;
  const durSal = esUltimo ? 12 : estetica === 'cine' ? 9 : 6;
  const pEnt = durEnt > 0 && frame < durEnt ? 1 - frame / durEnt : 0;
  const pSal = frame >= frames - durSal ? (frame - (frames - durSal)) / Math.max(1, durSal - 1) : 0;
  const p = Math.max(pEnt, c01(pSal));
  if (p <= 0.005) return null;

  const idxGrano = Math.abs(frame) % 4;

  if (estetica === 'cctv') {
    const enCorte = p > 0.38;
    return (
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <AbsoluteFill style={{ background: '#030805', opacity: Math.min(1, p * 1.15) }} />
        <AbsoluteFill
          style={{
            opacity: p * 0.65,
            backgroundImage: `url(${staticFile(`grain/grain-${idxGrano}.png`)})`,
            backgroundRepeat: 'repeat',
            backgroundSize: '220px 220px',
            backgroundPosition: `${(frame * 71) % 220}px ${(frame * 113) % 220}px`,
            mixBlendMode: 'screen',
          }}
        />
        {/* Desgarro horizontal de sincronía */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: `${25 + ((frame * 37) % 52)}%`,
            height: 22 + p * 46,
            background: 'linear-gradient(180deg, transparent, rgba(140,245,175,0.28) 50%, transparent)',
            opacity: p * 0.85,
          }}
        />
        {enCorte && !esUltimo && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                padding: '12px 26px',
                border: '1.5px solid rgba(126,242,154,0.45)',
                background: 'rgba(2,10,5,0.86)',
                fontFamily: MONO,
                fontWeight: 600,
                fontSize: 26,
                letterSpacing: '0.16em',
                color: 'rgba(180,248,198,0.88)',
                textShadow: '0 0 12px rgba(126,242,154,0.6)',
              }}
            >
              {pEnt > pSal ? `SIGNAL LOCK · ${etiquetaCamara || 'CAM-01'}` : 'NO SIGNAL · RECONNECTING'}
            </div>
          </div>
        )}
      </AbsoluteFill>
    );
  }

  if (estetica === 'vhs') {
    const bandas = [0.22, 0.54, 0.78];
    return (
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <AbsoluteFill style={{ background: '#050408', opacity: Math.min(1, p * 1.1) }} />
        <AbsoluteFill
          style={{
            opacity: p * 0.52,
            backgroundImage: `url(${staticFile(`grain/grain-${idxGrano}.png`)})`,
            backgroundRepeat: 'repeat',
            backgroundSize: '256px 256px',
            backgroundPosition: `${(frame * 89) % 256}px ${(frame * 41) % 256}px`,
            mixBlendMode: 'screen',
          }}
        />
        {bandas.map((b, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: `${((b * 100 + frame * (11 + i * 5)) % 88) + 6}%`,
              height: 16 + p * 34,
              background:
                i === 1
                  ? 'linear-gradient(180deg, transparent, rgba(255,80,95,0.38) 40%, rgba(110,210,255,0.34) 65%, transparent)'
                  : 'linear-gradient(180deg, transparent, rgba(245,240,232,0.35) 50%, transparent)',
              opacity: p * 0.9,
            }}
          />
        ))}
      </AbsoluteFill>
    );
  }

  // cine 35mm: dip a negro aterciopelado + sutil film burn rojizo-ámbar en el borde
  const burn = Math.sin(Math.PI * p) * (esUltimo ? 0.18 : 0.48);
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <AbsoluteFill style={{ background: '#030205', opacity: Math.pow(p, 0.85) }} />
      {burn > 0.02 && (
        <AbsoluteFill
          style={{
            mixBlendMode: 'screen',
            background: `radial-gradient(ellipse 65% 55% at ${pEnt > pSal ? '16% 28%' : '84% 72%'}, rgba(215, 62, 38, ${(burn * 0.55).toFixed(3)}) 0%, rgba(165, 32, 24, ${(burn * 0.25).toFixed(3)}) 45%, transparent 78%)`,
          }}
        />
      )}
    </AbsoluteFill>
  );
};

const pad2 = (n: number) => String(Math.floor(n)).padStart(2, '0');

/**
 * Capa de color grading y óptica (DEBAJO de títulos y subtítulos):
 * tiñe la imagen en CCTV/VHS/Cine sin alterar ni apagar el rojo de los subtítulos.
 */
export const CapaGrading: React.FC<{
  estetica: EstiloTerror;
  frameGlobal: number;
  glitch?: number;
}> = ({ estetica, frameGlobal, glitch = 0 }) => {
  const bandaGlitchY = random(`vhs-y-${Math.floor(frameGlobal / 3)}`) * 1500 + 180;
  const mostrarGlitch = estetica === 'vhs' && (glitch > 0.25 || random(`vhs-on-${Math.floor(frameGlobal / 4)}`) > 0.955);

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
      {estetica === 'cine' && (
        <>
          <AbsoluteFill
            style={{
              background: 'linear-gradient(180deg, rgba(14,32,48,0.18) 0%, transparent 45%, rgba(30,14,12,0.22) 100%)',
              mixBlendMode: 'soft-light',
            }}
          />
          {/* Halation rojizo 35mm sutil en bordes superiores */}
          <AbsoluteFill
            style={{
              background: 'radial-gradient(ellipse 90% 42% at 50% 10%, rgba(194,38,46,0.11) 0%, transparent 72%)',
              mixBlendMode: 'screen',
            }}
          />
        </>
      )}

      {estetica === 'cctv' && (
        <>
          <AbsoluteFill style={{ background: 'rgba(28, 84, 52, 0.28)', mixBlendMode: 'color' }} />
          <AbsoluteFill style={{ background: 'rgba(20, 60, 36, 0.18)', mixBlendMode: 'soft-light' }} />
          {/* Caída típica de LED infrarrojo: centro expuesto, esquinas muy cerradas */}
          <AbsoluteFill
            style={{
              background: 'radial-gradient(ellipse 68% 58% at 50% 45%, transparent 32%, rgba(0,10,4,0.48) 72%, rgba(0,4,2,0.88) 100%)',
            }}
          />
        </>
      )}

      {/* Scanlines finas para VHS y CCTV */}
      {(estetica === 'vhs' || estetica === 'cctv') && (
        <AbsoluteFill
          style={{
            backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0px, rgba(0,0,0,0.22) 1px, transparent 1px, transparent 4px)',
            opacity: estetica === 'cctv' ? 0.42 : 0.32,
          }}
        />
      )}

      {/* Banda horizontal de tracking VHS ocasional o durante golpes */}
      {mostrarGlitch && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: bandaGlitchY,
            height: 14 + glitch * 28,
            background: 'linear-gradient(180deg, transparent, rgba(220,235,255,0.24) 45%, rgba(0,0,0,0.5) 55%, transparent)',
            opacity: Math.max(0.4, glitch),
          }}
        />
      )}
    </AbsoluteFill>
  );
};

/**
 * Capa global de textura (grano PNG) y HUD de cámara (VHS / CCTV), encima de los bloques.
 * No aplica `mixBlendMode: 'color'`, así que respeta 100% los colores de subtítulos y títulos.
 */
export const CapaHudEstetica: React.FC<{
  estilo?: EstiloVisualTerror;
  frameGlobal: number;
  glitch?: number;
}> = ({ estilo, frameGlobal, glitch = 0 }) => {
  const estetica: EstiloTerror = estilo?.estetica ?? 'cine';
  const pasoGrano = Math.floor(frameGlobal / 2);
  const idxGrano = pasoGrano % 4;
  const ox = (pasoGrano * 53) % 256;
  const oy = (pasoGrano * 97) % 256;

  const segTotal = 3 * 3600 + 14 * 60 + 18 + frameGlobal / FPS; // 03:14:18 AM
  const hh = pad2((segTotal / 3600) % 24);
  const mm = pad2((segTotal % 3600) / 60);
  const ss = pad2(segTotal % 60);
  const ff = pad2(frameGlobal % FPS);
  const parpadeoRec = Math.floor(frameGlobal / (FPS * 0.6)) % 2 === 0;

  const opGrano = (estetica === 'cctv' ? 0.16 : estetica === 'vhs' ? 0.14 : 0.095) + glitch * 0.08;

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
      {/* Grano fílmico / sensor ISO alto */}
      <AbsoluteFill
        style={{
          opacity: opGrano,
          mixBlendMode: 'overlay',
          backgroundImage: `url(${staticFile(`grain/grain-${idxGrano}.png`)})`,
          backgroundRepeat: 'repeat',
          backgroundSize: '256px 256px',
          backgroundPosition: `${ox}px ${oy}px`,
        }}
      />

      {/* HUD discreto de VHS */}
      {estetica === 'vhs' && (
        <div
          style={{
            position: 'absolute',
            top: 138,
            left: 80,
            right: 80,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontFamily: MONO,
            fontWeight: 600,
            fontSize: 22,
            letterSpacing: '0.1em',
            color: 'rgba(240,238,230,0.78)',
            textShadow: '0 2px 8px rgba(0,0,0,0.95)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 12,
                height: 12,
                borderRadius: '50%',
                background: '#e53935',
                boxShadow: '0 0 10px rgba(229,57,53,0.85)',
                opacity: parpadeoRec ? 1 : 0.2,
              }}
            />
            <span>{estilo?.camaraEtiqueta || 'REC · PLAY'}</span>
          </div>
          <span>{`SP · ${hh}:${mm}:${ss}:${ff}`}</span>
        </div>
      )}

      {/* HUD de cámara de seguridad CCTV */}
      {estetica === 'cctv' && (
        <>
          <div
            style={{
              position: 'absolute',
              top: 138,
              left: 80,
              right: 80,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontFamily: MONO,
              fontWeight: 600,
              fontSize: 22,
              letterSpacing: '0.09em',
              color: 'rgba(195,245,205,0.82)',
              textShadow: '0 2px 8px rgba(0,0,0,0.95)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  background: '#7ef29a',
                  boxShadow: '0 0 10px #7ef29a',
                  opacity: parpadeoRec ? 1 : 0.25,
                }}
              />
              <span>{estilo?.camaraEtiqueta || 'CAM-01 · IR NIGHT'}</span>
            </div>
            <span>{`${hh}:${mm}:${ss}`}</span>
          </div>
          {/* Esquinas finas de visor CCTV */}
          {[
            { top: 182, left: 60, borderTop: '2px solid rgba(180,240,195,0.3)', borderLeft: '2px solid rgba(180,240,195,0.3)' },
            { top: 182, right: 60, borderTop: '2px solid rgba(180,240,195,0.3)', borderRight: '2px solid rgba(180,240,195,0.3)' },
            { bottom: 200, left: 60, borderBottom: '2px solid rgba(180,240,195,0.3)', borderLeft: '2px solid rgba(180,240,195,0.3)' },
            { bottom: 200, right: 60, borderBottom: '2px solid rgba(180,240,195,0.3)', borderRight: '2px solid rgba(180,240,195,0.3)' },
          ].map((st, idx) => (
            <div key={idx} style={{ position: 'absolute', width: 34, height: 34, ...st }} />
          ))}
        </>
      )}
    </AbsoluteFill>
  );
};

/** Compatibilidad: aplica grading + grano/HUD juntos. */
export const CapaEstetica: React.FC<{
  estilo?: EstiloVisualTerror;
  frameGlobal: number;
  glitch?: number;
}> = ({ estilo, frameGlobal, glitch = 0 }) => (
  <>
    <CapaGrading estetica={estilo?.estetica ?? 'cine'} frameGlobal={frameGlobal} glitch={glitch} />
    <CapaHudEstetica estilo={estilo} frameGlobal={frameGlobal} glitch={glitch} />
  </>
);

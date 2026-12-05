/**
 * Plantilla del canal de terror.
 * - Con `tomas` generadas (`npm run visuales:terror`): planos fotorrealistas multi-toma sincronizados con la voz,
 *   movimientos de cámara, atmósfera (polvo, bruma, lluvia) y estética cine 35mm / VHS / CCTV.
 * - Sin `tomas`: respaldo en escenarios SVG (bosque, casa, pasillo, cuarto, carretera, cementerio).
 * Como todo lo demás del repo, cada cuadro sale del número de cuadro: mismo guion y voz, mismo video.
 */
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/700.css';
import '@fontsource/jetbrains-mono/600.css';
import '@fontsource/nunito/800.css';
import { noise2D } from '@remotion/noise';
import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, random, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { FPS, framesPorBloque } from './bloques';
import { ANCLAS, Escenario, Figura } from './components/EscenariosTerror';
import { PostProceso } from './components/Produccion';
import { AtmosferaCine, CapaEstetica, TomasCine, tiemposTomas, volumenAmbienteTerror } from './components/TerrorCine';
import { momentosClave, normalizar, tiemposFrase, ventanaImpacto } from './momentos';
import { agruparPalabras, indiceActual } from './subtitulos';
import { EscenarioTerror, EstiloVisualTerror, EventoTerror, Impacto, LuzTerror, Palabra, TerrorProps, TipoEventoTerror, TomaTerror } from './types';

const SERIF = '"Cormorant Garamond", Georgia, serif';
const TEXTO = 'Nunito, system-ui, sans-serif';
const HUESO = '#E8D9B5';
const fijar = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const c01 = (x: number) => Math.min(1, Math.max(0, x));
const easeOut = (x: number) => 1 - (1 - c01(x)) ** 3;

type BloqueT = {
  tipo: 'gancho' | 'escena' | 'cierre';
  titulo: string;
  narracion: string;
  escenario: EscenarioTerror;
  luz: LuzTerror;
  eventos: EventoTerror[];
  tomas?: TomaTerror[];
  impacto?: Impacto;
  numero?: number;
};

const bloquesDe = (g: TerrorProps['guion']): BloqueT[] => {
  const ultima = g.escenas[g.escenas.length - 1];
  const ultimaToma = [...(ultima.tomas ?? [])].reverse().find((t) => !!t.imagen);
  return [
    { tipo: 'gancho', ...g.gancho, luz: g.gancho.luz ?? 'luna', eventos: g.gancho.eventos ?? [] },
    ...g.escenas.map((e, i) => ({ tipo: 'escena' as const, ...e, luz: e.luz ?? 'luna', eventos: e.eventos ?? [], numero: i + 1 })),
    // El cierre se queda en la última toma (o escenario) de la historia, más oscuro y alejándose
    {
      tipo: 'cierre',
      ...g.cierre,
      escenario: ultima.escenario,
      luz: ultima.luz ?? 'luna',
      eventos: [],
      tomas: ultimaToma ? [{ ...ultimaToma, camara: 'alejar' }] : undefined,
    },
  ];
};

const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

/**
 * Sonido de cada susto. `eleven` = el efecto de ElevenLabs que lo reemplaza si ya se generó (npm run efectos:terror);
 * si no existe, suena `archivo`, el sintetizado por npm run sonidos.
 */
const SFX: Record<TipoEventoTerror, { archivo: string; volumen: number; eleven: string }> = {
  figura: { archivo: 'terror-latido.wav', volumen: 0.55, eleven: 'latido' },
  ojos: { archivo: 'terror-latido.wav', volumen: 0.5, eleven: 'latido' },
  apagon: { archivo: 'terror-zumbido.wav', volumen: 0.5, eleven: 'zumbido' },
  parpadeo: { archivo: 'terror-zumbido.wav', volumen: 0.4, eleven: 'zumbido' },
  golpe: { archivo: 'terror-golpe.wav', volumen: 0.85, eleven: 'golpe' },
  sombra: { archivo: 'terror-susurro.wav', volumen: 0.45, eleven: 'susurro' },
  // Puerta de madera real (Kenney RPG Audio, CC0), más lenta y grave; ver scripts/sonidos.ts
  puerta: { archivo: 'terror-puerta.wav', volumen: 0.85, eleven: 'puerta' },
  mano: { archivo: 'terror-golpe.wav', volumen: 0.35, eleven: 'vidrio' },
};

/** Primer momento de un tipo de evento, o null. */
const primero = (ev: { tipo: TipoEventoTerror; t: number }[], tipo: TipoEventoTerror) => ev.find((e) => e.tipo === tipo)?.t ?? null;

/** Nivel de luz 0–1: el parpadeo falla a saltos, el apagón va a negro y vuelve despacio. */
const nivelLuz = (ev: { tipo: TipoEventoTerror; t: number }[], t: number, luz: LuzTerror) => {
  let n = 1;
  ev.forEach((e, i) => {
    const d = t - e.t;
    if (e.tipo === 'parpadeo' && d >= 0 && d < 1.3) n = Math.min(n, random(`parpadeo-${i}-${Math.floor(d * 14)}`) > 0.5 ? 1 : 0.1);
    if (e.tipo === 'apagon' && d >= 0) n = Math.min(n, interpolate(d, [0, 0.95, 1.6], [0, 0, 1], fijar));
  });
  if (luz === 'vela') n *= 0.9 + 0.1 * noise2D('vela', t * 2.5, 0);
  return n;
};

/** Niebla: manchas grandes y tenues que se arrastran a distinta velocidad. */
const Niebla: React.FC<{ t: number; densa: boolean }> = ({ t, densa }) => (
  <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: 'screen' }}>
    {Array.from({ length: 7 }, (_, i) => {
      const r = (k: string) => random(`niebla-${i}-${k}`);
      const ancho = 700 + r('w') * 700;
      const x = ((r('x') * 2200 + t * (14 + r('v') * 26)) % 2200) - 700;
      const y = 900 + r('y') * 520 + Math.sin(t * 0.3 + i) * 20;
      return (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: x,
            top: y - 140,
            width: ancho,
            height: 280,
            borderRadius: '50%',
            background: 'radial-gradient(ellipse, rgba(150,168,188,0.55) 0%, rgba(150,168,188,0.18) 45%, transparent 70%)',
            opacity: (densa ? 0.5 : 0.32) * (0.7 + 0.3 * Math.sin(t * 0.4 + i * 2)),
          }}
        />
      );
    })}
  </AbsoluteFill>
);

const Ojos: React.FC<{ x: number; y: number; tam: number; abiertos: number }> = ({ x, y, tam, abiertos }) => {
  if (abiertos <= 0.01) return null;
  const sep = 46 * tam;
  const ojo = (dx: number) => (
    <div
      style={{
        position: 'absolute',
        left: x + dx - 15 * tam,
        top: y - 8 * tam,
        width: 30 * tam,
        height: 16 * tam,
        borderRadius: '50%',
        background: 'radial-gradient(ellipse, #fff4d6 0%, #ffcf7a 35%, #c2262e 75%, transparent 100%)',
        boxShadow: `0 0 ${26 * tam}px ${10 * tam}px rgba(194,38,46,0.45)`,
        transform: `scaleY(${abiertos})`,
      }}
    />
  );
  return (
    <>
      {ojo(-sep / 2)}
      {ojo(sep / 2)}
    </>
  );
};

/** Puerta que se entreabre: el panel gira sobre su bisagra izquierda y deja salir luz. */
const Puerta: React.FC<{ p: { x: number; y: number; ancho: number; alto: number }; abre: number }> = ({ p, abre }) => (
  <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
    <defs>
      <linearGradient id="luz-puerta" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffd9a0" />
        <stop offset="1" stopColor="#d98a3c" />
      </linearGradient>
    </defs>
    <rect x={p.x} y={p.y} width={p.ancho} height={p.alto} fill="url(#luz-puerta)" opacity={abre * 0.75} />
    {/* Haz de luz que cae al piso */}
    <path
      d={`M${p.x + p.ancho * (1 - abre * 0.6)} ${p.y + p.alto} L${p.x + p.ancho} ${p.y + p.alto} L${p.x + p.ancho + p.ancho * 1.2} ${p.y + p.alto * 1.5} L${p.x - p.ancho * 0.2} ${p.y + p.alto * 1.5} Z`}
      fill="#ffcf8a"
      opacity={abre * 0.12}
    />
    <rect x={p.x} y={p.y} width={p.ancho * (1 - abre * 0.62)} height={p.alto} fill="#07090b" stroke="#000" strokeWidth={3} />
  </svg>
);

/** Huella de una mano en el vidrio: palma y cinco dedos, con un escurrido. */
const Mano: React.FC<{ x: number; y: number; tam: number; aparece: number }> = ({ x, y, tam, aparece }) => {
  if (aparece <= 0) return null;
  // [x, y, giro, largo] de cada dedo: índice a meñique y el pulgar abierto hacia un lado
  const dedos = [
    [-30, -96, -10, 42],
    [-8, -108, -2, 47],
    [15, -104, 6, 44],
    [36, -88, 14, 36],
    [-56, -14, -48, 34],
  ];
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0, opacity: aparece * 0.42, filter: 'blur(2.5px)', mixBlendMode: 'screen' }}>
      <g transform={`translate(${x} ${y}) scale(${tam}) rotate(-6)`} fill="#d7e1ea">
        <path d="M-40 -40 Q-46 10 -30 40 Q0 60 30 40 Q46 10 42 -46 Q0 -62 -40 -40 Z" />
        {dedos.map(([dx, dy, rot, largo], i) => (
          <rect key={i} x={dx - 9} y={dy - largo} width={18} height={largo * 2} rx={9} transform={`rotate(${rot} ${dx} ${dy + largo})`} />
        ))}
        <rect x="-6" y="52" width="5" height={30 + aparece * 70} rx="2.5" />
        <rect x="22" y="44" width="4" height={20 + aparece * 50} rx="2" />
      </g>
    </svg>
  );
};

/** Subtítulo: frases cortas en blanco, la palabra que se dice en rojo. Sin tiempos reales, se reparte por longitud. */
const Subtitulo: React.FC<{ narracion: string; duracion: number; palabras?: Palabra[]; ocultar: number; acento: string }> = ({ narracion, duracion, palabras, ocultar, acento }) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const dichas = React.useMemo(() => {
    if (palabras?.length) return palabras;
    const ws = narracion.split(/\s+/).filter(Boolean);
    const total = ws.reduce((a, w) => a + w.length + 1, 0);
    let acc = 0;
    return ws.map((w) => {
      const p = { texto: w, inicio: (acc / total) * duracion, fin: ((acc + w.length) / total) * duracion };
      acc += w.length + 1;
      return p;
    });
  }, [palabras, narracion, duracion]);
  const grupos = agruparPalabras(dichas, 4);
  const grupo = grupos[indiceActual(grupos, (g) => g[0].inicio, t)];
  const activa = indiceActual(grupo, (p) => p.inicio, t);
  const entra = easeOut((t - grupo[0].inicio) / 0.25);
  return (
    <div
      style={{
        position: 'absolute',
        top: 1330,
        left: 70,
        right: 170,
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        columnGap: 16,
        rowGap: 4,
        fontFamily: TEXTO,
        fontWeight: 800,
        fontSize: 58,
        lineHeight: 1.15,
        textAlign: 'center',
        opacity: (1 - ocultar) * entra,
        transform: `translateY(${(1 - entra) * 10}px)`,
      }}
    >
      {grupo.map((p, i) => {
        const on = i === activa && t >= p.inicio;
        return (
          <span
            key={i}
            style={{
              color: on ? acento : i < activa ? '#F4EFE6' : 'rgba(244,239,230,0.6)',
              textShadow: on ? `0 0 22px ${acento}AA, 0 4px 0 #000, 0 0 18px #000` : '0 4px 0 #000, 0 0 18px #000, 0 0 36px #000',
            }}
          >
            {p.texto}
          </span>
        );
      })}
    </div>
  );
};

/** La frase más fuerte cae en grande, palabra por palabra, y tiembla. */
const ImpactoTerror: React.FC<{ frase: string; tiempos: number[]; desde: number; hasta: number; resaltar?: string; acento: string }> = ({ frase, tiempos, desde, hasta, resaltar, acento }) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  if (t < desde || t > hasta) return null;
  const peso = Math.min(interpolate(t, [desde, desde + 0.2], [0, 1], fijar), interpolate(t, [hasta - 0.25, hasta], [1, 0], fijar));
  const palabras = frase.split(/\s+/).filter(Boolean);
  const clave = resaltar ? normalizar(resaltar) : null;
  const larga = Math.max(...palabras.map((p) => p.length));
  // Las mayúsculas de Cormorant miden ~0.72 em de ancho: así la palabra más larga cabe en 880 px
  const fs = Math.round(Math.min(160, 860 / (larga * 0.72), (860 * 3) / (palabras.join(' ').length * 0.72)));
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <AbsoluteFill style={{ background: `rgba(0,0,0,${0.62 * peso})` }} />
      <div
        style={{
          position: 'absolute',
          left: 80,
          width: 880,
          top: 460,
          height: 700,
          display: 'flex',
          flexWrap: 'wrap',
          alignContent: 'center',
          justifyContent: 'center',
          columnGap: fs * 0.25,
          opacity: peso,
        }}
      >
        {palabras.map((p, i) => {
          const d = t - (tiempos[i] - 0.04);
          const s = easeOut(d / 0.22);
          const destacada = clave !== null && normalizar(p) === clave;
          // Temblor nervioso: unos píxeles al azar cada dos cuadros
          const jx = (random(`imp-${i}-${Math.floor(frame / 2)}`) - 0.5) * (destacada ? 10 : 4);
          const jy = (random(`imp-y-${i}-${Math.floor(frame / 2)}`) - 0.5) * (destacada ? 8 : 3);
          return (
            <span
              key={i}
              style={{
                fontFamily: SERIF,
                fontWeight: 700,
                fontSize: fs,
                lineHeight: 1,
                textTransform: 'uppercase',
                color: destacada ? acento : HUESO,
                textShadow: destacada ? `0 0 40px ${acento}, 0 6px 0 #000` : '0 6px 0 #000, 0 0 30px #000',
                opacity: d < 0 ? 0 : s,
                visibility: d < 0 ? 'hidden' : 'visible',
                transform: `translate(${jx}px, ${jy}px) scale(${1.5 - 0.5 * s})`,
                filter: s < 0.9 ? `blur(${(1 - s) * 12}px)` : undefined,
              }}
            >
              {p}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/** Ruta del sonido: el de ElevenLabs si existe, si no el sintetizado. */
const sonido = (efectos: Record<string, string> | undefined, eleven: string, archivo: string) => staticFile(efectos?.[eleven] ?? `sfx/${archivo}`);

/**
 * Los efectos de ElevenLabs con mucho silencio o muy suaves quedan más bajos que el sintetizado al que reemplazan,
 * aunque su pico esté normalizado (medido: ambiente 8 dB y zumbido 11 dB por debajo). Esto los empareja.
 */
const GANANCIA_ELEVEN: Record<string, number> = { ambiente: 2.5, zumbido: 2.5 };
const volumen = (efectos: Record<string, string> | undefined, eleven: string, base: number) =>
  Math.min(1, base * (efectos?.[eleven] ? (GANANCIA_ELEVEN[eleven] ?? 1) : 1));

const Efectos: React.FC<{ eventos: { tipo: TipoEventoTerror; t: number }[]; efectos?: Record<string, string> }> = ({ eventos, efectos }) => (
  <>
    {eventos.map((e, i) => (
      <Sequence key={i} from={Math.max(0, Math.round(e.t * FPS))} durationInFrames={FPS * 3} layout="none">
        <Audio src={sonido(efectos, SFX[e.tipo].eleven, SFX[e.tipo].archivo)} volume={volumen(efectos, SFX[e.tipo].eleven, SFX[e.tipo].volumen)} />
      </Sequence>
    ))}
  </>
);

const BloqueTerror: React.FC<{
  b: BloqueT;
  indice: number;
  duracion: number;
  frames: number;
  palabras?: Palabra[];
  acento: string;
  etiqueta: string;
  ctaSecundario: string;
  sonidos: boolean;
  efectos?: Record<string, string>;
  estiloVisual?: EstiloVisualTerror;
  esPrimero: boolean;
}> = ({ b, indice, duracion, frames, palabras, acento, etiqueta, ctaSecundario, sonidos, efectos, estiloVisual, esPrimero }) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const anclas = ANCLAS[b.escenario];
  const estetica = estiloVisual?.estetica ?? 'cine';

  const ev = React.useMemo(() => {
    const ms = momentosClave(b.eventos.map((e) => e.clave), b.narracion, duracion, palabras);
    return b.eventos.map((e, i) => ({ tipo: e.tipo, t: ms[i].t }));
  }, [b.eventos, b.narracion, duracion, palabras]);

  const programadas = React.useMemo(
    () => tiemposTomas(b.tomas, b.narracion, duracion, palabras),
    [b.tomas, b.narracion, duracion, palabras],
  );
  const conFoto = programadas.length > 0;

  const luz = nivelLuz(ev, t, b.luz) * (b.tipo === 'cierre' ? (conFoto ? 0.48 : 0.55) : 1);

  // Sacudida de cámara en golpes (seca e inmediata, aplica tanto a foto como a SVG)
  let sx = 0;
  let sy = 0;
  ev.forEach((e, i) => {
    const d = t - e.t;
    if (e.tipo !== 'golpe' || d < 0 || d > 0.6) return;
    const amp = 42 * Math.exp(-d * 8.5);
    sx += noise2D(`gx${i}`, d * 38, 0) * amp;
    sy += noise2D(`gy${i}`, 0, d * 38) * amp;
  });
  const zoom = 1.06 + 0.08 * c01(t / Math.max(1, duracion));
  const cx = noise2D('cam-x', t * 0.12, 0) * 22 + sx;
  const cy = noise2D('cam-y', 0, t * 0.12) * 16 + sy;
  const giro = noise2D('cam-r', t * 0.1, 5) * 0.6;

  // Figura, ojos, puerta y mano SVG (solo para el respaldo cuando no hay tomas fotorrealistas)
  const tFig = primero(ev, 'figura');
  let figura: { op: number; esc: number } | null = null;
  if (!conFoto && tFig !== null && t >= tFig) {
    const tParp = ev.find((e) => e.tipo === 'parpadeo' && e.t > tFig)?.t;
    const tApag = ev.find((e) => e.tipo === 'apagon' && e.t > tFig)?.t;
    const cerca = tApag !== undefined && t >= tApag + 0.95;
    const borrada = tParp !== undefined && t >= tParp + 0.5 && !cerca;
    figura = borrada ? null : { op: cerca ? 1 : interpolate(t, [tFig, tFig + 1], [0, 0.95], fijar), esc: cerca ? 2.1 : 1 };
  }
  const fig = figura && {
    x: anclas.figura.x,
    y: anclas.figura.y + (figura.esc > 1 ? (1920 - anclas.figura.y) * 0.3 : 0),
    alto: anclas.figura.alto * figura.esc,
  };

  const tOjos = primero(ev, 'ojos');
  const abiertos =
    conFoto || tOjos === null || t < tOjos
      ? 0
      : Math.min(easeOut((t - tOjos) / 0.18), 1 - c01((t - tOjos - 3.4) / 0.2)) * (Math.abs(t - tOjos - 1.7) < 0.07 ? 0.1 : 1);

  const tPuerta = primero(ev, 'puerta');
  const abre = conFoto || tPuerta === null ? 0 : easeOut((t - tPuerta) / 1.7);
  const tMano = primero(ev, 'mano');
  const mano = conFoto || tMano === null ? 0 : c01((t - tMano) / 0.7);

  // Linterna: busca sola y, cuando algo aparece, lo apunta
  let lx = 540 + noise2D('lin-x', t * 0.3, 0) * (conFoto ? 220 : 280);
  let ly = 860 + noise2D('lin-y', 0, t * 0.27) * (conFoto ? 200 : 260);
  const objetivo = ev
    .filter((e) => e.t <= t && (e.tipo === 'figura' || e.tipo === 'ojos' || e.tipo === 'puerta' || e.tipo === 'mano'))
    .pop();
  if (objetivo) {
    const w = easeOut((t - objetivo.t) / 0.5) * (conFoto ? 0.65 : 0.9);
    const destino = conFoto
      ? { x: 540, y: 780 }
      : objetivo.tipo === 'figura' && fig
        ? { x: fig.x, y: fig.y - fig.alto * 0.6 }
        : objetivo.tipo === 'ojos'
          ? anclas.ojos
          : objetivo.tipo === 'puerta' && anclas.puerta
            ? { x: anclas.puerta.x + anclas.puerta.ancho / 2, y: anclas.puerta.y + anclas.puerta.alto / 2 }
            : anclas.mano;
    lx += (destino.x - lx) * w;
    ly += (destino.y - ly) * w;
  }

  const tSombra = primero(ev, 'sombra');
  const pSombra = tSombra === null ? -1 : (t - tSombra) / 0.75;
  const tGolpe = ev.filter((e) => e.tipo === 'golpe' && e.t <= t).pop()?.t;
  const flash = tGolpe === undefined ? 0 : interpolate(t - tGolpe, [0, 0.03, 0.2], [0, conFoto ? 0.34 : 0.4, 0], fijar);

  const imp = React.useMemo(() => {
    if (!b.impacto) return null;
    const ts = tiemposFrase(b.impacto.frase, b.narracion, duracion, palabras);
    return ts && { ts, ...ventanaImpacto(ts, palabras) };
  }, [b.impacto, b.narracion, duracion, palabras]);
  const pesoImp = imp ? Math.min(interpolate(t, [imp.desde, imp.desde + 0.2], [0, 1], fijar), interpolate(t, [imp.hasta - 0.25, imp.hasta], [1, 0], fijar)) : 0;

  // Entrada y salida a negro; el gancho arranca ya iluminado para no perder el primer segundo
  const negro = Math.max(esPrimero ? 0 : interpolate(frame, [0, 8], [1, 0], fijar), interpolate(frame, [frames - 8, frames - 1], [0, 1], fijar));
  const titulo = b.tipo === 'escena' ? Math.min(easeOut((t - 0.15) / 0.5), 1 - c01((t - 2.8) / 0.6)) : 1;
  const topTitulo = conFoto && (estetica === 'vhs' || estetica === 'cctv') ? 245 : b.tipo === 'gancho' ? 210 : 200;

  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      {conFoto ? (
        <AbsoluteFill style={{ transform: sx || sy ? `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) scale(1.03)` : undefined }}>
          <TomasCine
            programadas={programadas}
            t={t}
            estetica={estetica}
            eventos={ev}
            esCierre={b.tipo === 'cierre'}
            semillaBloque={indice}
          />
          <AtmosferaCine t={t} escenario={b.escenario} luz={b.luz} estetica={estetica} />
          {/* Luz física sutil sobre la fotografía: no tapa la foto, la moldea */}
          {b.luz === 'linterna' && estetica !== 'cctv' && (
            <>
              <AbsoluteFill
                style={{
                  background: `radial-gradient(circle 460px at ${lx}px ${ly}px, rgba(0,0,0,0) 0%, rgba(0,0,0,0.18) 55%, rgba(0,0,0,0.82) 100%)`,
                }}
              />
              <AbsoluteFill
                style={{
                  mixBlendMode: 'soft-light',
                  background: `radial-gradient(circle 360px at ${lx}px ${ly}px, rgba(255,240,205,${0.28 * luz}) 0%, rgba(255,240,205,0) 75%)`,
                }}
              />
            </>
          )}
          {b.luz === 'vela' && estetica !== 'cctv' && (
            <AbsoluteFill
              style={{
                mixBlendMode: 'soft-light',
                background: `radial-gradient(ellipse 880px 1080px at 32% 84%, rgba(255,155,65,${0.22 * luz}) 0%, rgba(0,0,0,0.12) 55%, rgba(0,0,0,0.5) 100%)`,
              }}
            />
          )}
          <AbsoluteFill style={{ background: '#000', opacity: 1 - luz }} />
        </AbsoluteFill>
      ) : (
        <AbsoluteFill style={{ transform: `translate(${cx}px, ${cy}px) scale(${zoom}) rotate(${giro}deg)` }}>
          <Escenario tipo={b.escenario} t={t} luz={b.luz} />
          {anclas.puerta && b.eventos.some((e) => e.tipo === 'puerta') && <Puerta p={anclas.puerta} abre={abre} />}
          <Niebla t={t} densa={b.escenario === 'bosque' || b.escenario === 'cementerio' || b.escenario === 'carretera'} />
          {fig && figura && <Figura x={fig.x} y={fig.y} alto={fig.alto} opacidad={figura.op} balanceo={Math.sin(t * 0.9) * 1.2} />}
          {/* Oscuridad: la linterna abre un círculo; la vela ilumina desde abajo; la luna deja todo en penumbra */}
          {b.luz === 'linterna' && (
            <>
              <AbsoluteFill style={{ background: `radial-gradient(circle 400px at ${lx}px ${ly}px, rgba(0,0,0,0) 0%, rgba(0,0,0,0.1) 50%, rgba(0,0,0,0.93) 100%)` }} />
              {/* El haz aclara lo que toca, con un tono cálido de foco viejo */}
              <AbsoluteFill style={{ mixBlendMode: 'screen', background: `radial-gradient(circle 300px at ${lx}px ${ly}px, rgba(255,236,190,${0.2 * luz}) 0%, rgba(255,236,190,${0.08 * luz}) 55%, rgba(255,236,190,0) 100%)` }} />
            </>
          )}
          {b.luz === 'vela' && (
            <AbsoluteFill style={{ background: 'radial-gradient(ellipse 900px 1100px at 30% 85%, rgba(255,150,60,0.12) 0%, rgba(0,0,0,0.12) 50%, rgba(0,0,0,0.6) 100%)' }} />
          )}
          <AbsoluteFill style={{ background: '#000', opacity: 1 - luz }} />
          {/* Los ojos brillan aunque la luz se vaya */}
          <Ojos x={anclas.ojos.x} y={anclas.ojos.y} tam={anclas.ojos.tam} abiertos={abiertos} />
          <Mano x={anclas.mano.x} y={anclas.mano.y} tam={anclas.mano.tam} aparece={mano} />
        </AbsoluteFill>
      )}

      {pSombra >= 0 && pSombra <= 1 && (
        <div
          style={{
            position: 'absolute',
            top: 80,
            left: interpolate(pSombra, [0, 1], [-900, 1300]),
            width: 760,
            height: 1840,
            borderRadius: '45%',
            background: '#000',
            filter: conFoto ? 'blur(68px)' : 'blur(50px)',
            opacity: Math.sin(Math.PI * pSombra) * (conFoto ? 0.88 : 0.95),
          }}
        />
      )}
      <AbsoluteFill style={{ background: '#fff', opacity: flash, mixBlendMode: 'overlay' }} />
      <AbsoluteFill style={{ pointerEvents: 'none', background: 'radial-gradient(ellipse 75% 62% at 50% 46%, transparent 45%, rgba(0,0,0,0.52) 80%, rgba(0,0,0,0.88) 100%)' }} />
      {/* Degradado inferior para legibilidad de subtítulos sobre cualquier fotografía */}
      {conFoto && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            background: 'linear-gradient(180deg, rgba(0,0,0,0.42) 0%, transparent 24%, transparent 58%, rgba(0,0,0,0.72) 86%, rgba(0,0,0,0.92) 100%)',
          }}
        />
      )}

      {/* Títulos */}
      {b.tipo === 'gancho' && (
        <div style={{ position: 'absolute', top: topTitulo, left: 80, right: 170, textAlign: 'center' }}>
          <div style={{ fontFamily: TEXTO, fontWeight: 800, fontSize: 30, letterSpacing: '0.3em', color: acento, textTransform: 'uppercase', textShadow: '0 2px 10px #000' }}>{etiqueta}</div>
          <div
            style={{
              marginTop: 18,
              fontFamily: SERIF,
              fontWeight: 700,
              fontSize: 104,
              lineHeight: 0.98,
              color: HUESO,
              textWrap: 'balance',
              textShadow: '0 6px 0 #000, 0 0 40px #000',
              opacity: 0.82 + 0.18 * (random(`titulo-${Math.floor(frame / 3)}`) > 0.08 ? 1 : 0),
            }}
          >
            {b.titulo}
          </div>
        </div>
      )}
      {b.tipo === 'escena' && (
        <div style={{ position: 'absolute', top: topTitulo, left: 80, right: 170, textAlign: 'center', opacity: titulo }}>
          <div style={{ fontFamily: SERIF, fontWeight: 600, fontSize: 44, color: acento, letterSpacing: '0.2em', textShadow: '0 2px 12px #000' }}>{ROMANOS[(b.numero ?? 1) - 1]}</div>
          <div
            style={{
              fontFamily: SERIF,
              fontWeight: 700,
              fontSize: 76,
              lineHeight: 1,
              color: HUESO,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              textShadow: '0 5px 0 #000, 0 0 34px #000',
              filter: titulo < 0.95 ? `blur(${(1 - titulo) * 8}px)` : undefined,
            }}
          >
            {b.titulo}
          </div>
        </div>
      )}
      {b.tipo === 'cierre' && (
        <div style={{ position: 'absolute', top: 420, left: 80, right: 170, textAlign: 'center' }}>
          <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 96, lineHeight: 1, color: HUESO, textWrap: 'balance', textShadow: '0 6px 0 #000, 0 0 40px #000' }}>{b.titulo}</div>
          <div style={{ marginTop: 60, fontFamily: TEXTO, fontWeight: 800, fontSize: 46, color: '#F4EFE6', textShadow: '0 3px 0 #000' }}>
            {/* Sin nombre de cuenta: las historias no mencionan ningún @ */}
            Sigue este canal
          </div>
          {ctaSecundario && <div style={{ marginTop: 12, fontFamily: SERIF, fontWeight: 600, fontSize: 44, fontStyle: 'italic', color: 'rgba(232,217,181,0.8)' }}>{ctaSecundario}</div>}
        </div>
      )}

      {imp && b.impacto && <ImpactoTerror frase={b.impacto.frase} tiempos={imp.ts} desde={imp.desde} hasta={imp.hasta} resaltar={b.impacto.resaltar} acento={acento} />}
      <Subtitulo narracion={b.narracion} duracion={duracion} palabras={palabras} ocultar={pesoImp} acento={acento} />
      <AbsoluteFill style={{ background: '#000', opacity: negro }} />
      {sonidos && <Efectos eventos={ev} efectos={efectos} />}
    </AbsoluteFill>
  );
};

const BarraProgreso: React.FC<{ color: string }> = ({ color }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  return (
    <div style={{ position: 'absolute', top: 110, left: 80, right: 80, height: 6, borderRadius: 3, background: 'rgba(232,217,181,0.12)' }}>
      <div style={{ width: `${(frame / Math.max(1, durationInFrames - 1)) * 100}%`, height: '100%', borderRadius: 3, background: color, boxShadow: `0 0 12px ${color}` }} />
    </div>
  );
};

export const TerrorVideo: React.FC<TerrorProps> = ({ guion, timing, marca }) => {
  const frameGlobal = useCurrentFrame();
  const bloques = React.useMemo(() => bloquesDe(guion), [guion]);
  const frames = React.useMemo(() => framesPorBloque(timing.duraciones), [timing.duraciones]);
  const acento = marca.colores[0] ?? '#C2262E';
  // El rojo de marca es oscuro para texto sobre negro: el subtítulo usa una versión más clara
  const acentoTexto = '#FF4D55';
  const tieneFotos = React.useMemo(() => bloques.some((b) => b.tomas?.some((t) => !!t.imagen)), [bloques]);

  // Momentos globales (en segundos) de cada golpe, para crear silencio previo en el ambiente y glitch en VHS
  const golpesGlobales = React.useMemo(() => {
    const out: number[] = [];
    let accFrames = 0;
    bloques.forEach((b, i) => {
      const ms = momentosClave(b.eventos.map((e) => e.clave), b.narracion, timing.duraciones[i], timing.palabras?.[i]);
      b.eventos.forEach((e, k) => {
        if (e.tipo === 'golpe') out.push(accFrames / FPS + ms[k].t);
      });
      accFrames += frames[i];
    });
    return out;
  }, [bloques, frames, timing]);

  const tGlobal = frameGlobal / FPS;
  const glitchActual = golpesGlobales.reduce((max, tg) => {
    const d = tGlobal - tg;
    if (d < 0 || d > 0.4) return max;
    return Math.max(max, interpolate(d, [0, 0.05, 0.4], [1, 0.8, 0], fijar));
  }, 0);
  const volAmbienteBase = volumen(marca.efectos, 'ambiente', 0.16);

  let inicio = 0;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {bloques.map((b, i) => {
        const desde = inicio;
        inicio += frames[i];
        return (
          <Sequence key={i} from={desde} durationInFrames={frames[i]} name={`${i}-${b.tipo}-${b.escenario}`}>
            <BloqueTerror
              b={b}
              indice={i}
              duracion={timing.duraciones[i]}
              frames={frames[i]}
              palabras={timing.palabras?.[i]}
              acento={acentoTexto}
              etiqueta={guion.etiqueta ?? 'Historia de terror'}
              ctaSecundario={marca.ctaSecundario}
              sonidos={!!marca.sonidos}
              efectos={marca.efectos}
              estiloVisual={guion.estiloVisual}
              esPrimero={i === 0}
            />
            {timing.conAudio && <Audio src={staticFile(`audio/${guion.slug}/bloque-${i}.mp3`)} />}
            {/* Corte entre escenas: el susurro apenas se insinúa bajo la voz (antes 0.25 y se oía de más) */}
            {marca.sonidos && i > 0 && <Audio src={sonido(marca.efectos, 'susurro', 'terror-susurro.wav')} volume={0.06} />}
          </Sequence>
        );
      })}
      {marca.sonidos && (
        <Audio
          src={sonido(marca.efectos, 'ambiente', 'terror-ambiente.wav')}
          loop
          volume={(f) => volumenAmbienteTerror(f / FPS, golpesGlobales, volAmbienteBase)}
        />
      )}
      {tieneFotos || guion.estiloVisual ? (
        <CapaEstetica estilo={guion.estiloVisual} frameGlobal={frameGlobal} glitch={glitchActual} />
      ) : (
        <PostProceso />
      )}
      <BarraProgreso color={acento} />
    </AbsoluteFill>
  );
};

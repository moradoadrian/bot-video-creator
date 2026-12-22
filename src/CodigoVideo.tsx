import '@fontsource/bricolage-grotesque/700.css';
import '@fontsource/bricolage-grotesque/800.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/700.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import { noise2D } from '@remotion/noise';
import { TransitionSeries, linearTiming } from '@remotion/transitions';
import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Sequence,
  interpolate,
  random,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { framesPorBloque, trozos } from './FiestaVideo';
import { EditorDepurador } from './components/EditorDepurador';
import { Personaje, RetratoHero } from './components/Personaje';
import { LineaCodigo, SINTAXIS, lenguajeDeArchivo } from './components/Resaltado';
import { LogoMarca, buscarMarca } from './components/IconosCodigo';
import { ALTO_ANIMACION, ANCHO_ANIMACION, MAX_SALIDA_VISIBLE, SEPARACION_FILA, medidasEditor } from './medidas';
import { RitmoSalida, tiemposEditor } from './editor';
import { planAnimacion, ritmoConAnimacion, tieneAnimacion } from './animaciones/plan';
import { AnimacionVista } from './components/animaciones';
import { FondoCercano, PrimerPlano, VistaEscenario, Ventana, columnaEscenario, panel3D } from './components/Escenario';
import { pasoEn } from './animaciones/pasos';
import { camaraEscenario, pesoFoco } from './escenario';
import { planoDeEscena } from './plano';
import { Logo3D } from './components/Logo3D';
import { PersonajeAnimado } from './components/PersonajeAnimado';
import { Gesto, limpiarGestos } from './personaje';
import { inicioDePasos } from './depurador';
import { Transicion } from './components/Transicion';
import { LightLeakCine, presentacionCorte } from './components/TransicionesCine';
import { MicroLottie } from './components/MicroLottie';
import { Particulas, squash } from './components/Movimiento';
import { ANTES, DESPUES, DESPUES_CIERRE, botonSeguir, insignia, insigniaNoticia, piezaLlegada, piezaSalida, rayaGancho } from './transiciones';
import { MITAD_TRANS, TRANS_CINE_FRAMES, duracionSecuenciaTransicion, planDeCortes } from './transicionesCine';
import { presentacionDeTipo } from './components/TransicionesCine';
import { PERFILES, PerfilTematica, acentosDeBloques, detectarTematica, paletaDeBloque } from './tematica';
import { FIN_CONTENIDO, disposicionEscena, lineasTitulo, maquetaDe } from './composicion';
import { EncabezadoNoticia } from './components/noticia/Encabezado';
import { COLUMNA_CENTRADA,
  COLUMNA_CIERRE_CUERPO, COLUMNA_CON_PRESENTADOR, Presentador, SubtituloNoticia } from './components/noticia/Voz';
import { ListaEditorial } from './components/noticia/ListaEditorial';
import { MazoTarjetas, MosaicoTarjetas, formatoTarjetas } from './components/noticia/TarjetasNoticia';
import { FondoFoto, FotoProtagonista, fondoDeFotos, usaFotoProtagonista } from './components/noticia/FotoProtagonista';
import { CierreNoticia, T_BOTON_CIERRE } from './components/noticia/Cierre';
import { CuerpoCompleto } from './components/noticia/CuerpoCompleto';
import { Reflejo } from './components/visualComun';
import { FPS as FPS_VIDEO } from './bloques';
import { CON_FRENO, RESORTE, easeIn, easeOut } from './curvas';

const fijar01 = (x: number) => Math.min(1, Math.max(0, x));
import { agruparPalabras, esClave, esPalabraFuerte, indiceActual, palabrasClave } from './subtitulos';
import { VisualVista } from './components/Visual';
import { TituloPorPalabras } from './components/Titulares';
import { Gala } from './components/Gala';
import { conRelleno, golpesDeCamara, reencuadre, zoomCamara } from './camara';
import { BarridoLuz, Polvo, PostProceso } from './components/Produccion';
import { BANCO, sonidosDeImpacto, sonidosDeVisual, tramosDeVoz, volumenAmbienteSidechain } from './sonidosNoticia';
import { duracionTecleo, iniciosDeLinea, lineaDelCursor, momentosDeTecla, visiblesPorLinea } from './tecleo';
import { tiemposDeVisual, ventanaDeImpacto } from './momentos';
import { TextoCinetico, pesoImpacto } from './components/TextoCinetico';
import { ATMOSFERAS, ClimaFondo, EDITORIAL, FONDO, MONO, SIN_LIGADURAS, TABULAR, TENUE, TEXTO, TINTA, TITULO, segAFrames } from './temaCodigo';
import { CodigoProps, ConfigPersonaje, EscenaCodigo, Palabra, Visual } from './types';

type Bloque =
  | { tipo: 'gancho'; titulo: string; narracion: string; codigo?: string; archivo?: string; visual?: Visual; etiqueta?: string }
  | { tipo: 'cierre'; titulo: string; narracion: string }
  | ({ tipo: 'escena'; numero: number } & EscenaCodigo);

/** Etiquetas de código discretas para las teclas/nodos flotantes del fondo lejano. */
const FICHAS_DEV: { texto: string; x: number; y: number; vel: number; escala: number }[] = [
  { texto: '</>', x: 84, y: 240, vel: 14, escala: 1.05 },
  { texto: '=>', x: 890, y: 310, vel: 18, escala: 0.95 },
  { texto: '{ }', x: 920, y: 760, vel: 15, escala: 1.0 },
  { texto: 'fn()', x: 64, y: 840, vel: 16, escala: 0.92 },
  { texto: '[ ]', x: 880, y: 1240, vel: 13, escala: 0.96 },
  { texto: '>_', x: 96, y: 1480, vel: 17, escala: 1.0 },
  { texto: '&&', x: 860, y: 1660, vel: 14, escala: 0.9 },
];

/** Elige el clima cromático sutil del fondo según el contenido del video, conservando la identidad @devmorado. */
const climaDeEscenas = (escenas: EscenaCodigo[]): ClimaFondo => {
  const esAlerta = escenas.some(
    (e) =>
      (e.visual?.tipo === 'alerta' && e.visual.nivel === 'peligro') ||
      (e.visual?.tipo === 'red' && !!e.visual.falla) ||
      e.visual?.tipo === 'cascada',
  );
  if (esAlerta) return 'crimson';
  const esOpenData = escenas.some(
    (e) => e.visual?.tipo === 'repo' || e.visual?.tipo === 'terminal' || e.visual?.tipo === 'escala' || e.visual?.tipo === 'diff',
  );
  if (esOpenData) return 'emerald';
  const esTechEspacial = escenas.some(
    (e) => e.visual?.tipo === 'mapa3d' || e.visual?.tipo === 'chat-ia' || e.visual?.tipo === 'dispositivo3d' || e.visual?.tipo === 'tendencia',
  );
  if (esTechEspacial) return 'obsidian';
  return 'indigo';
};

/**
 * Fondo de estudio vivo pero sobrio: lavado cenital volumétrico, manchas suaves de color,
 * cuadrícula de puntos con foco radial (spotlight) y símbolos muy tenues en profundidad.
 */
const Fondo: React.FC<{ colores: string[]; clima: ClimaFondo; glifos?: string[] }> = ({ colores, clima, glifos }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const atm = ATMOSFERAS[clima];
  const manchas = [0, 1, 2].map((i) => ({
    color: i === 0 ? atm.halo : colores[i % colores.length],
    x: width * (0.2 + 0.6 * ((i * 0.37) % 1)) + noise2D(`mancha-x-${i}`, t * 0.09, i * 1.7) * 260,
    y: height * (0.15 + 0.35 * i) + noise2D(`mancha-y-${i}`, i * 2.3, t * 0.08) * 210,
  }));
  const mascaraPuntos = 'radial-gradient(ellipse 74% 56% at 50% 42%, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.36) 56%, transparent 92%)';
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse 98% 46% at 50% -4%, ${atm.cenit} 0%, ${atm.base} 58%, #070612 100%)`,
        overflow: 'hidden',
      }}
    >
      {/* Haz cenital de estudio muy sutil para dar profundidad de escenario */}
      <div
        style={{
          position: 'absolute',
          left: '14%',
          top: -120,
          width: '72%',
          height: 620,
          background: `radial-gradient(ellipse at 50% 0%, ${atm.halo}24 0%, transparent 72%)`,
          filter: 'blur(24px)',
          pointerEvents: 'none',
        }}
      />
      {manchas.map((m, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: m.x - 540,
            top: m.y - 540,
            width: 1080,
            height: 1080,
            background: `radial-gradient(circle, ${m.color}1E 0%, ${m.color}08 42%, transparent 68%)`,
          }}
        />
      ))}
      <AbsoluteFill
        style={{
          backgroundImage: 'radial-gradient(rgba(244,241,255,0.075) 1.6px, transparent 1.6px)',
          backgroundSize: '44px 44px',
          backgroundPosition: `${(t * 10) % 44}px ${(t * -14) % 44}px`,
          maskImage: mascaraPuntos,
          WebkitMaskImage: mascaraPuntos,
        }}
      />
      {/* Motivos de programación sutiles al fondo: ramas git con commits, teclas de sintaxis y mini bloques */}
      <svg
        width={width}
        height={height}
        viewBox="0 0 1080 1920"
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      >
        {/* Rama Git sutil en el borde derecho */}
        <g opacity={0.14}>
          <path d="M982 140 V1780" stroke={TINTA} strokeWidth={1.3} strokeOpacity={0.35} strokeDasharray="6 10" />
          <path
            d="M982 340 C982 405, 924 410, 924 475 V790 C924 855, 982 860, 982 925"
            fill="none"
            stroke={colores[0] ?? TINTA}
            strokeWidth={1.6}
            strokeOpacity={0.75}
          />
          <path
            d="M982 1080 C982 1140, 932 1145, 932 1205 V1420 C932 1480, 982 1485, 982 1545"
            fill="none"
            stroke={colores[1] ?? TINTA}
            strokeWidth={1.5}
            strokeOpacity={0.65}
          />
          {[340, 620, 925, 1080, 1545].map((cy, idx) => (
            <circle key={idx} cx={982} cy={cy} r={4.5} fill={atm.base} stroke={TINTA} strokeWidth={1.5} strokeOpacity={0.7} />
          ))}
          {[475, 650, 790].map((cy, idx) => (
            <circle key={idx} cx={924} cy={cy} r={4.5} fill={atm.base} stroke={colores[0] ?? TINTA} strokeWidth={1.7} />
          ))}
          {[1205, 1340].map((cy, idx) => (
            <circle key={idx} cx={932} cy={cy} r={4} fill={atm.base} stroke={colores[1] ?? TINTA} strokeWidth={1.6} />
          ))}
          {/* Pulso viajando por la rama principal */}
          <circle cx={982} cy={140 + ((t * 52) % 1640)} r={3.6} fill={colores[0] ?? TINTA} opacity={0.85} />
        </g>

        {/* Rama Git complementaria en el borde izquierdo */}
        <g opacity={0.11}>
          <path d="M58 260 V1680" stroke={TINTA} strokeWidth={1.2} strokeOpacity={0.32} strokeDasharray="5 12" />
          <path
            d="M58 520 C58 580, 108 585, 108 645 V880 C108 940, 58 945, 58 1005"
            fill="none"
            stroke={colores[2] ?? TINTA}
            strokeWidth={1.5}
            strokeOpacity={0.7}
          />
          {[520, 1005, 1380].map((cy, idx) => (
            <circle key={idx} cx={58} cy={cy} r={4} fill={atm.base} stroke={TINTA} strokeWidth={1.4} strokeOpacity={0.65} />
          ))}
          {[645, 810].map((cy, idx) => (
            <circle key={idx} cx={108} cy={cy} r={4} fill={atm.base} stroke={colores[2] ?? TINTA} strokeWidth={1.6} />
          ))}
        </g>

        {/* Fichas/teclas minimalistas de sintaxis flotando hacia arriba con profundidad */}
        {FICHAS_DEV.map((f0, i) => {
          // En noticias los símbolos van con el tema (IA, ciberseguridad, videojuegos…)
          const f = glifos?.length ? { ...f0, texto: glifos[i % glifos.length] } : f0;
          const y = height + 110 - ((f.y + t * f.vel) % (height + 220));
          const x = f.x + Math.sin(t * 0.42 + i * 1.5) * 16;
          const rot = Math.sin(t * 0.35 + i * 1.9) * 5 + (i % 2 === 0 ? -4 : 4);
          const col = colores[i % colores.length];
          const w = 84 * f.escala;
          const h = 50 * f.escala;
          return (
            <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(2)})`} opacity={0.14}>
              <rect
                x={-w / 2}
                y={-h / 2}
                width={w}
                height={h}
                rx={13}
                fill={col}
                fillOpacity={0.07}
                stroke={col}
                strokeOpacity={0.55}
                strokeWidth={1.2}
              />
              <text
                x={0}
                y={1}
                textAnchor="middle"
                dominantBaseline="central"
                fill={TINTA}
                fillOpacity={0.85}
                fontFamily={MONO}
                fontWeight={700}
                fontSize={Math.round((f.texto.length > 3 ? 18 : 21) * f.escala)}
              >
                {f.texto}
              </text>
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

type Dicha = { texto: string; inicio: number };

/**
 * Frase que toca mostrar sin tiempos reales: se reparte por longitud, y cada palabra
 * recibe un inicio estimado para poder resaltarla igual que con la voz real.
 */
const porLongitud = (texto: string, duracionSeg: number, t: number) => {
  const partes = trozos(texto, 4);
  const total = partes.reduce((a, p) => a + p.length, 0);
  let acc = 0;
  const frases = partes.map((p) => {
    const dur = (p.length / total) * duracionSeg;
    const inicio = acc;
    acc += dur;
    let dentro = 0;
    const palabras = p.split(' ').map((w) => {
      const d = { texto: w, inicio: inicio + (dentro / p.length) * dur };
      dentro += w.length + 1;
      return d;
    });
    return { inicio, palabras };
  });
  return frases[indiceActual(frases, (f) => f.inicio, t)];
};

/** Frase actual según los tiempos reales de la voz (bloques cortos de hasta 4 palabras). */
const porPalabras = (palabras: Palabra[], t: number) => {
  const grupos = agruparPalabras(palabras, 4);
  const grupo = grupos[indiceActual(grupos, (g) => g[0].inicio, t)];
  return { inicio: grupo[0].inicio, palabras: grupo.map((p): Dicha => ({ texto: p.texto, inicio: p.inicio })) };
};

const Subtitulo: React.FC<{
  texto: string;
  duracionSeg: number;
  acento: string;
  claves: Set<string>;
  audio?: string;
  palabras?: Palabra[];
  personaje?: ConfigPersonaje;
  tamPersonaje: number;
  /** Poses del personaje animado en este bloque. */
  gestos: Gesto[];
  semilla: string;
  /** 0–1: mientras el golpe de texto está en pantalla, el subtítulo se oculta para no repetir la frase. */
  ocultar?: number;
  /** Oculta el avatar circular cuando ya hay retrato protagonista en pantalla (p. ej. cierre). */
  ocultarAvatar?: boolean;
  /** Cierre con DevMorado de cuerpo completo a la derecha: el subtítulo va en la columna izquierda. */
  columnaIzquierda?: boolean;
}> = ({ texto, duracionSeg, acento, claves, audio, palabras, personaje, tamPersonaje, gestos, semilla, ocultar = 0, ocultarAvatar = false, columnaIzquierda = false }) => {
  const centrado = ocultarAvatar && !columnaIzquierda;
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const frase = palabras?.length ? porPalabras(palabras, t) : porLongitud(texto, duracionSeg, t);
  const activa = indiceActual(frase.palabras, (p) => p.inicio, t);
  const pop = spring({ frame: Math.max(0, t - frase.inicio) * fps, fps, config: { damping: 19, stiffness: 260, mass: 0.85 } });
  const sombraTexto = '0 4px 18px rgba(0, 0, 0, 0.94), 0 1px 4px rgba(0, 0, 0, 0.98)';

  return (
    <>
      {/* Degradado ambiental muy suave en la base para máxima legibilidad sin caja rígida */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 620,
          pointerEvents: 'none',
          background: 'linear-gradient(180deg, transparent 0%, rgba(7, 6, 18, 0.36) 44%, rgba(7, 6, 18, 0.72) 100%)',
          opacity: 1 - ocultar,
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: 1335,
          left: ocultarAvatar ? 76 : 60,
          right: columnaIzquierda ? 470 : 150,
          height: 220,
          display: 'flex',
          alignItems: 'center',
          justifyContent: centrado ? 'center' : 'flex-start',
          gap: 34,
        }}
      >
        {!ocultarAvatar &&
          (personaje?.animado === true ? (
            <PersonajeAnimado audio={audio} tam={tamPersonaje} acento={acento} gestos={limpiarGestos(gestos, duracionSeg)} semilla={semilla} />
          ) : (
            <Personaje config={personaje} audio={audio} tam={tamPersonaje} acento={acento} />
          ))}
        <div
          style={{
            position: 'relative',
            flex: centrado ? '0 1 820px' : '1 1 auto',
            minWidth: 0,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: centrado ? 'center' : 'flex-start',
            columnGap: 6,
            rowGap: 8,
            fontFamily: TEXTO,
            fontWeight: 800,
            fontSize: 50,
            lineHeight: 1.16,
            letterSpacing: '-0.02em',
            transform: `translateY(${(1 - pop) * 14}px)`,
            opacity: (1 - ocultar) * Math.min(1, pop * 2.2),
          }}
        >
          {frase.palabras.map((p, i) => {
            const esActiva = i === activa && t >= p.inicio;
            const yaDicha = i < activa;
            const s = esActiva ? spring({ frame: Math.max(0, (t - p.inicio) * fps), fps, config: { damping: 16, stiffness: 300, mass: 0.75 } }) : 1;
            const clave = esClave(p.texto, claves);
            const fuerte = esPalabraFuerte(p.texto);
            const colorFuerte = acento === '#FF7A8A' ? '#FFB454' : '#FF7A8A';
            const colorDest = clave ? acento : fuerte ? colorFuerte : acento;
            const resaltaSolida = esActiva && (clave || fuerte);
            // Padding constante en todas las palabras: cero saltos horizontales al moverse la píldora
            return (
              <span
                key={i}
                style={{
                  display: 'inline-block',
                  padding: '4px 12px',
                  margin: '0 -3px',
                  borderRadius: 14,
                  background: esActiva ? (resaltaSolida ? colorDest : `${acento}2E`) : 'transparent',
                  border: esActiva && !resaltaSolida ? `1px solid ${acento}77` : '1px solid transparent',
                  boxShadow: esActiva
                    ? resaltaSolida
                      ? `0 8px 26px ${colorDest}66, 0 2px 10px rgba(0, 0, 0, 0.55)`
                      : `0 6px 20px ${acento}33, 0 4px 14px rgba(0, 0, 0, 0.65)`
                    : 'none',
                  color: esActiva
                    ? resaltaSolida
                      ? '#0E0C1E'
                      : '#FFFFFF'
                    : yaDicha
                      ? clave || fuerte
                        ? colorDest
                        : TINTA
                      : 'rgba(244, 241, 255, 0.52)',
                  textShadow: resaltaSolida ? 'none' : sombraTexto,
                  transform: esActiva
                    ? `translateY(${(-2 * s).toFixed(1)}px) scale(${(resaltaSolida ? 0.98 + 0.08 * s : 0.99 + 0.04 * s).toFixed(3)})`
                    : 'none',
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

/** Momentos en que aparece cada elemento de un diagrama (igual que en VisualVista). */
const tiemposVisual = tiemposDeVisual;

/**
 * Zoom lento, golpes en los momentos clave y una deriva suave para que la toma nunca esté quieta.
 * En noticias (`dinamico`), además cada golpe salta a otro encuadre, como un corte de edición.
 */
const movimientoCamara = (frame: number, fps: number, duracionSeg: number, golpes: number[], dinamico = false) => {
  const t = frame / fps;
  const r = dinamico ? reencuadre(t, golpes) : { x: 0, y: 0, giro: 0, zoom: 0, desenfoque: 0 };
  return {
    escala: zoomCamara(t, duracionSeg, golpes) + r.zoom,
    // Deriva orgánica con ruido Simplex determinista (gimbal cinematográfico en vez de seno mecánico)
    x: noise2D('cam-x', t * 0.22, 0.5) * 7 + r.x,
    y: noise2D('cam-y', 0.5, t * 0.19) * 6 + r.y,
    giro: r.giro + noise2D('cam-rot', t * 0.15, 2.1) * 0.18,
    desenfoque: r.desenfoque,
  };
};

/**
 * El visual "respira" cuando ya llegó: flota y se ladea apenas en 3D con ruido suave, para que la
 * pantalla nunca se quede congelada. Arranca después de la entrada para no estorbarla.
 */
const Respira: React.FC<{ intensidad: number; children: React.ReactNode }> = ({ intensidad, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const k = intensidad * easeOut((t - 0.5) / 1.4);
  if (k <= 0) return <>{children}</>;
  const x = noise2D('respira-x', 2.7, t * 0.3) * 6 * k;
  const y = noise2D('respira-y', t * 0.35, 1.3) * 10 * k;
  const rx = noise2D('respira-rx', t * 0.25, 4.1) * 2.2 * k;
  const ry = noise2D('respira-ry', 5.3, t * 0.22) * 3 * k;
  const escala = 1 + Math.sin(t * 0.8) * 0.007 * k;
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        transform: `perspective(1600px) translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg) scale(${escala.toFixed(4)})`,
      }}
    >
      {children}
    </div>
  );
};

const Camara: React.FC<{ duracionSeg: number; golpes: number[]; dinamico?: boolean; velo?: number; children: React.ReactNode }> = ({
  duracionSeg,
  golpes,
  dinamico,
  velo = 0,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { escala, x, y, giro, desenfoque } = movimientoCamara(frame, fps, duracionSeg, golpes, dinamico);
  // Con el golpe de texto encima, lo de atrás se desenfoca y se aleja un poco
  const blur = desenfoque + 9 * velo;
  return (
    <AbsoluteFill
      style={{
        transform: `translate(${x}px, ${y}px) scale(${escala - 0.04 * velo}) rotate(${giro}deg)`,
        // En noticias el contenido va de x=50 a x=935: centrar el zoom ahí evita que se coma el borde izquierdo
        transformOrigin: dinamico ? '46% 42%' : '50% 42%',
        filter: blur > 0.1 ? `blur(${blur}px)` : undefined,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

/** Etiqueta de categoría: se escribe al entrar con un micro-glitch solo en el arranque y luego queda nítida. */
const EtiquetaGlitch: React.FC<{ texto: string; color: string }> = ({ texto, color }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const entra = spring({ frame: frame + 4, fps, config: { damping: 18, stiffness: 220 } });
  const visibles = Math.min(texto.length, Math.floor((frame + 5) * 1.6));
  const enGlitch = frame < 8;
  const dx = enGlitch ? (random(`glitch-${frame}`) - 0.5) * 8 : 0;
  const pulso = 0.6 + 0.4 * Math.sin(frame / 10);
  return (
    <div
      style={{
        alignSelf: 'flex-start',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 14,
        background: 'rgba(14, 12, 30, 0.72)',
        border: `1.5px solid ${color}55`,
        borderRadius: 999,
        padding: '10px 24px 10px 18px',
        boxShadow: `inset 0 1px 0 rgba(244, 241, 255, 0.18), 0 0 24px ${color}22`,
        opacity: Math.min(1, entra * 1.8),
        transform: `translateX(${dx * 0.35}px) translateY(${(1 - entra) * 10}px)`,
      }}
    >
      <span
        style={{
          width: 12,
          height: 12,
          borderRadius: '50%',
          background: color,
          boxShadow: `0 0 ${8 + pulso * 10}px ${color}`,
          flex: '0 0 auto',
        }}
      />
      <span
        style={{
          fontFamily: MONO,
          fontWeight: 700,
          fontSize: 32,
          letterSpacing: '0.02em',
          color,
          whiteSpace: 'pre',
          textShadow: dx ? `${dx}px 0 #FF7A8A, ${-dx}px 0 #6CC4FF` : 'none',
        }}
      >
        {texto.slice(0, visibles)}
      </span>
    </div>
  );
};

/** Reproduce un efecto de sonido en cada uno de los segundos dados. */
const Efectos: React.FC<{ en: number[]; archivo: string; volumen: number; frames?: number }> = ({ en, archivo, volumen, frames = 10 }) => {
  const { fps } = useVideoConfig();
  return (
    <>
      {en.filter((t) => Number.isFinite(t) && t >= 0).map((t, k) => (
        <Sequence key={`${archivo}-${k}`} from={segAFrames(t, fps)} durationInFrames={frames} layout="none">
          <Audio src={staticFile(`sfx/${archivo}`)} volume={volumen} />
        </Sequence>
      ))}
    </>
  );
};

/** Una línea de código con solo sus primeros n caracteres. Monoespaciada: recortar en "ch" no rompe el resaltado. */
const LineaParcial: React.FC<{ linea: string; n: number; cursor: boolean; acento: string; alto: number; lenguaje?: string }> = ({
  linea,
  n,
  cursor,
  acento,
  alto,
  lenguaje,
}) => (
  <span style={{ display: 'inline-flex', alignItems: 'center' }}>
    <span style={{ display: 'inline-block', width: `${n}ch`, overflow: 'hidden', whiteSpace: 'pre' }}>
      <LineaCodigo linea={linea} lenguaje={lenguaje} />
    </span>
    {cursor && <span style={{ display: 'inline-block', width: 4, height: alto, background: acento, marginLeft: 3 }} />}
  </span>
);

/** Lo que dura el tecleo del código del gancho. */
const tiemposTecleo = (codigo: string, duracionSeg: number) => {
  const lineas = codigo.split('\n').slice(0, 4);
  const inicio = 0.45;
  const dur = duracionTecleo(lineas.reduce((a, l) => a + l.length, 0), Math.min(1.8, duracionSeg * 0.45));
  return { lineas, inicio, fin: inicio + dur, dur };
};

/** Código del gancho escrito carácter por carácter. Cada línea ocupa su lugar desde el inicio: nada salta. */
const CodigoTecleado: React.FC<{ codigo: string; duracionSeg: number; acento: string; sonidos?: boolean; lenguaje?: string }> = ({
  codigo,
  duracionSeg,
  acento,
  sonidos,
  lenguaje,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const { lineas, inicio, fin, dur } = tiemposTecleo(codigo, duracionSeg);
  const visibles = visiblesPorLinea(lineas, t, inicio, dur);
  const cursor = lineaDelCursor(lineas, visibles);
  const entra = spring({ frame: Math.max(0, frame - 6), fps, config: { damping: 12, stiffness: 170 } });
  const listo = t >= fin;
  const parpadeo = !listo || Math.floor(frame / 15) % 2 === 0;
  return (
    <div
      style={{
        background: 'linear-gradient(165deg, rgba(26, 22, 52, 0.88) 0%, rgba(14, 12, 30, 0.94) 100%)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        borderRadius: 26,
        border: `1.5px solid ${listo ? `${acento}99` : 'rgba(244,241,255,0.14)'}`,
        boxShadow: listo
          ? `inset 0 1px 0 rgba(244,241,255,0.24), 0 24px 54px rgba(0,0,0,0.55), 0 0 34px ${acento}33`
          : 'inset 0 1px 0 rgba(244,241,255,0.14), 0 18px 40px rgba(0,0,0,0.45)',
        padding: '26px 28px',
        fontFamily: MONO,
        fontWeight: 500,
        fontSize: 38,
        lineHeight: '60px',
        whiteSpace: 'pre',
        opacity: Math.min(1, entra * 1.5),
        transform: `scale(${0.92 + 0.08 * entra}) translateY(${(1 - entra) * 18}px)`,
        transformOrigin: 'left top',
        ...SIN_LIGADURAS,
      }}
    >
      {sonidos && <Efectos en={momentosDeTecla(lineas, inicio, dur)} archivo="tecla.wav" volumen={0.1} frames={6} />}
      {lineas.map((l, i) => (
        <div key={i} style={{ height: 60 }}>
          <LineaParcial linea={l} n={visibles[i]} cursor={i === cursor && parpadeo} acento={acento} alto={44} lenguaje={lenguaje} />
        </div>
      ))}
    </div>
  );
};

const Palomita: React.FC<{ color: string; tinta: string; tam: number }> = ({ color, tinta, tam }) => (
  <svg width={tam} height={tam} viewBox="0 0 52 52">
    <circle cx="26" cy="26" r="26" fill={color} />
    <path d="M15 27 l8 8 l15 -17" fill="none" stroke={tinta} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const Editor: React.FC<{
  e: EscenaCodigo;
  duracionSeg: number;
  acento: string;
  paleta: string[];
  archivo: string;
  sonidos?: boolean;
  /** Con animación, la consola comparte una fila con ella y va al ritmo de las vueltas. */
  animacion?: React.ReactNode;
  ritmo?: RitmoSalida;
  /** Línea que la ejecución está corriendo (la marca la animación); 0 o undefined: ninguna. */
  activa?: number;
  /** Cámara del escenario: hacia dónde mira y cuánto se inclina cada panel. */
  escena?: VistaEscenario;
}> = ({ e, duracionSeg, acento, paleta, archivo, sonidos, animacion, ritmo, activa, escena }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const { lineas, salida, inicio, durTecleo, finCodigo, tResaltar, tSalida, tUltima, tLinea } = tiemposEditor(e, duracionSeg, ritmo);
  const { fs: FS, lh: LH } = medidasEditor(lineas, salida.length, !!animacion);
  const enFila = !!animacion && salida.length > 0;
  const anchoConsola = enFila ? 885 - ANCHO_ANIMACION - 20 : 885;
  const pulso = 0.55 + 0.25 * Math.sin(frame / 7);
  const visibles = visiblesPorLinea(lineas, t, inicio, durTecleo);
  const inicios = iniciosDeLinea(lineas, inicio, durTecleo);
  const cursorLinea = lineaDelCursor(lineas, visibles);
  const parpadeo = t < inicio + durTecleo || Math.floor(frame / 15) % 2 === 0;
  const visiblesSalida = salida.filter((_, i) => t >= tLinea(i));
  const primera = Math.max(0, visiblesSalida.length - MAX_SALIDA_VISIBLE);
  const ultimas = visiblesSalida.slice(primera);
  // La consola celebra cuando termina: palomita, borde verde que brilla y chispas
  // Un bucle infinito no se celebra: su consola termina en "... nunca termina"
  const nuncaTermina = salida.length > 0 && salida[salida.length - 1].startsWith('...');
  const exito = t >= tUltima && !nuncaTermina;
  const sExito = exito ? spring({ frame: frame - segAFrames(tUltima, fps), fps, config: { damping: 8, stiffness: 200 } }) : 0;
  const brillo = exito ? Math.max(0, 1 - (t - tUltima) / 0.8) : 0;
  const VERDE = SINTAXIS.cadena;
  const lenguaje = lenguajeDeArchivo(archivo);
  // Una extensión desconocida (p. ej. .verse) no lleva el logo de JavaScript por defecto
  // .rt (Rattle) se resalta como Rust pero no es Rust: sin su logo
  const logoLenguaje = lenguajeDeArchivo(archivo, '') && !/\.rt$/i.test(archivo ?? '') ? buscarMarca(lenguaje) : null;
  // Spotlight estilo Fireship: atenúa suavemente las líneas que no se están explicando
  const hayFoco = (Boolean(e.resaltar?.length) && t >= tResaltar) || (activa !== undefined && activa > 0);
  const pesoFocoLinea =
    activa !== undefined && activa > 0
      ? 1
      : Boolean(e.resaltar?.length) && t >= tResaltar
        ? fijar01((t - tResaltar) / 0.28)
        : 0;
  // Centrado vertical automático en escenas cortas sin viaje de cámara para evitar aire muerto abajo
  const altoEd = 66 + 48 + lineas.length * LH;
  const altoCon = salida.length > 0 ? 86 + Math.min(salida.length, MAX_SALIDA_VISIBLE) * 46 : 0;
  const altoTotal = altoEd + (altoCon ? SEPARACION_FILA + altoCon : 0);
  const topEditor = !escena?.viaja && !animacion ? Math.round(Math.max(355, Math.min(500, 345 + (920 - altoTotal) / 2))) : 400;

  return (
    <div style={{ position: 'absolute', top: topEditor, left: 50, width: 885, display: 'flex', flexDirection: 'column', gap: SEPARACION_FILA, ...columnaEscenario(escena) }}>
      {sonidos && (
        <>
          <Efectos en={momentosDeTecla(lineas, inicio, durTecleo)} archivo="tecla.wav" volumen={0.1} frames={6} />
          <Efectos en={salida.slice(0, -1).map((_, i) => tLinea(i))} archivo="resultado.wav" volumen={0.1} frames={9} />
          {salida.length > 0 && !nuncaTermina && <Efectos en={[tUltima]} archivo="exito.wav" volumen={0.3} frames={18} />}
          {salida.length > 0 && !nuncaTermina && <Efectos en={[tUltima + 0.08]} archivo="brillo.wav" volumen={0.25} frames={18} />}
        </>
      )}
      <div
        style={{
          background: 'linear-gradient(168deg, rgba(26, 22, 54, 0.92) 0%, rgba(11, 10, 26, 0.97) 100%)',
          borderRadius: 26,
          border: '1px solid rgba(244,241,255,0.11)',
          borderTop: '1.5px solid rgba(244,241,255,0.24)',
          overflow: 'hidden',
          boxShadow: escena
            ? `inset 0 1px 0 rgba(255,255,255,0.20), 0 4px 12px rgba(0,0,0,0.4), 0 ${32 * escena.pesoEditor}px 64px rgba(0,0,0,${0.34 + 0.24 * escena.pesoEditor}), 0 0 ${40 + 30 * escena.pesoEditor}px ${acento}${escena.pesoEditor > 0.5 ? '33' : '1A'}`
            : `inset 0 1px 0 rgba(255,255,255,0.20), 0 4px 12px rgba(0,0,0,0.38), 0 24px 52px rgba(0,0,0,0.54), 0 0 ${64 + 50 * brillo}px ${acento}${brillo > 0.3 ? '55' : '30'}`,
          position: 'relative',
          ...(escena ? panel3D(escena.pesoEditor, -1, escena.entraEditor, escena.viaja) : {}),
        }}
      >
        {/* Luz que cruza el cristal al asentarse el editor y otra vez cuando el programa termina bien */}
        <Reflejo t={t} desde={0.3} />
        {exito && <Reflejo t={t} desde={tUltima} dur={0.8} fuerza={0.8} />}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 11,
            padding: '18px 26px',
            background: 'rgba(8, 7, 20, 0.45)',
            borderBottom: '1px solid rgba(244,241,255,0.08)',
          }}
        >
          {['#FF5F56', '#FFBD2E', '#27C93F'].map((c) => (
            <div key={c} style={{ width: 15, height: 15, borderRadius: 9, background: c, opacity: 0.9 }} />
          ))}
          <div style={{ marginLeft: 14, display: 'inline-flex', alignItems: 'center', gap: 10, fontFamily: MONO, fontWeight: 500, fontSize: 25, color: TENUE }}>
            {logoLenguaje && <LogoMarca icono={logoLenguaje} color={acento} size={22} />}
            {archivo}
          </div>
        </div>
        <div style={{ padding: '22px 0 26px' }}>
          {lineas.map((l, i) => {
            const empezo = t >= inicios[i];
            const resaltada = e.resaltar?.includes(i + 1) && t >= tResaltar;
            const enFoco = resaltada || activa === i + 1;
            const opLinea = hayFoco && !enFoco ? 1 - pesoFocoLinea * 0.62 : 1;
            return (
              <div
                key={i}
                style={{
                  display: 'flex',
                  height: LH,
                  alignItems: 'center',
                  fontFamily: MONO,
                  fontWeight: 500,
                  fontSize: FS,
                  ...SIN_LIGADURAS,
                  whiteSpace: 'pre',
                  opacity: opLinea,
                  background: resaltada
                    ? `linear-gradient(90deg, ${acento}${Math.round((0.18 + pulso * 0.14) * 255).toString(16).padStart(2, '0')} 0%, ${acento}12 72%, transparent 100%)`
                    : activa === i + 1
                      ? `linear-gradient(90deg, ${acento}24 0%, transparent 90%)`
                      : 'transparent',
                  boxShadow: resaltada ? `inset 5px 0 0 ${acento}` : activa === i + 1 ? `inset 5px 0 0 ${acento}AA` : 'none',
                }}
              >
                <span
                  style={{
                    width: 60,
                    textAlign: 'right',
                    paddingRight: 20,
                    color: enFoco ? acento : 'rgba(244,241,255,0.28)',
                    ...TABULAR,
                    flex: '0 0 60px',
                    opacity: empezo ? 1 : 0,
                  }}
                >
                  {i + 1}
                </span>
                <LineaParcial
                  linea={l}
                  n={visibles[i]}
                  cursor={empezo && i === cursorLinea && t < tResaltar + 0.6 && parpadeo}
                  acento={acento}
                  alto={FS + 4}
                  lenguaje={lenguaje}
                />
              </div>
            );
          })}
        </div>
      </div>

      {animacion && !enFila && (
        <div style={{ height: ALTO_ANIMACION, ...(escena ? panel3D(escena.pesoAbajo, 1, escena.entraAbajo, escena.viaja) : {}) }}>{animacion}</div>
      )}
      {salida.length > 0 && (enFila || t >= tSalida - 0.2) && (
        <div
          style={{
            ...(enFila ? { display: 'flex', gap: 20, height: ALTO_ANIMACION } : {}),
            ...(escena ? panel3D(escena.pesoAbajo, 1, escena.entraAbajo, escena.viaja) : {}),
          }}
        >
        {enFila && <div style={{ width: ANCHO_ANIMACION, flex: '0 0 auto' }}>{animacion}</div>}
        <div
          style={{
            position: 'relative',
            background: 'linear-gradient(180deg, rgba(13, 11, 28, 0.92) 0%, rgba(8, 7, 18, 0.96) 100%)',
            borderRadius: 22,
            border: `1px solid ${exito ? `${VERDE}55` : 'rgba(244,241,255,0.11)'}`,
            borderTop: `1.5px solid ${exito ? VERDE : 'rgba(244,241,255,0.22)'}`,
            boxShadow: brillo
              ? `inset 0 1px 0 rgba(255,255,255,0.2), 0 16px 40px rgba(0,0,0,0.5), 0 0 ${44 * brillo}px ${VERDE}66`
              : 'inset 0 1px 0 rgba(244,241,255,0.14), 0 16px 38px rgba(0,0,0,0.46)',
            padding: '16px 26px 20px',
            boxSizing: 'border-box',
            overflow: 'hidden',
            ...(enFila ? { flex: 1, height: ALTO_ANIMACION } : {}),
            opacity: enFila
              ? interpolate(t, [finCodigo, finCodigo + 0.3], [0, 1], CON_FRENO)
              : interpolate(t, [tSalida - 0.2, tSalida], [0, 1], CON_FRENO),
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 21, letterSpacing: '0.14em', color: TENUE }}>
              CONSOLA
            </div>
            {exito && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '4px 12px 4px 8px',
                  borderRadius: 999,
                  background: `${VERDE}1F`,
                  border: `1px solid ${VERDE}66`,
                  fontFamily: MONO,
                  fontWeight: 700,
                  fontSize: 19,
                  color: VERDE,
                  ...TABULAR,
                  transform: `scale(${sExito * squash(t, tUltima + 0.25).sx}, ${sExito * squash(t, tUltima + 0.25).sy})`,
                }}
              >
                <Palomita color={VERDE} tinta={FONDO} tam={22} />
                OK
              </div>
            )}
          </div>
          {!nuncaTermina && (
            <Particulas desde={tUltima} x={anchoConsola - 56} y={24} colores={[VERDE, ...paleta]} semilla={`consola-${e.titulo}`} cantidad={24} />
          )}
          {ultimas.map((l, i) => {
            const s = spring({ frame: frame - segAFrames(tLinea(primera + i), fps), fps, config: { damping: 16, stiffness: 230 } });
            return (
              <div
                key={`${l}-${primera + i}`}
                style={{
                  fontFamily: MONO,
                  fontWeight: 500,
                  fontSize: 32,
                  lineHeight: '46px',
                  color: l.startsWith('...') ? SINTAXIS.palabra : VERDE,
                  ...SIN_LIGADURAS,
                  ...TABULAR,
                  whiteSpace: 'pre',
                  opacity: Math.min(1, s * 1.5),
                  transform: `translateX(${(1 - s) * -28}px)`,
                }}
              >
                <span style={{ color: 'rgba(156,149,191,0.55)' }}>›</span> {l}
              </div>
            );
          })}
        </div>
        </div>
      )}
    </div>
  );
};

const BloqueVista: React.FC<{
  b: Bloque;
  acento: string;
  paleta: string[];
  total: number;
  duracionSeg: number;
  handle: string;
  ctaSecundario: string;
  archivo: string;
  audio?: string;
  palabras?: Palabra[];
  personaje?: ConfigPersonaje;
  sonidos?: boolean;
  /** Video de noticias: cambios de toma, salida y entrada con zoom, barridos de luz. */
  dinamico?: boolean;
  /** Noticias: perfil visual de la temática (etiqueta, símbolos, colores). */
  tema?: PerfilTematica;
}> = ({ b, acento, paleta, total, duracionSeg, handle, ctaSecundario, archivo, audio, palabras, personaje, sonidos, dinamico, tema }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  // Alrededor del corte el contenido se retira (sale) o llega (entra) mientras la pieza de la transición viaja
  // Con inercia: lo que sale acelera hacia arriba y se desenfoca; lo que llega viene de abajo
  // siguiendo ese mismo impulso y se asienta con un resorte (rebote mínimo), nunca un fundido lineal
  const sale = b.tipo === 'cierre' ? 0 : easeIn((frame - (durationInFrames - ANTES)) / ANTES);
  const llega = b.tipo === 'gancho' ? 1 : spring({ frame, fps, config: RESORTE.vivo });
  // En noticias, @remotion/transitions maneja el cruce visual sin caer a negro entre escenas
  const desenfoqueCorte = 7 * sale + 6 * fijar01(1 - llega * 1.25);
  const transicionContenido: React.CSSProperties = dinamico
    ? {
        opacity: 1,
        transformOrigin: '50% 42%',
      }
    : {
        opacity: Math.min(1, llega * 1.8) * (1 - sale),
        transform: `translateY(${(1 - llega) * 56 - 64 * sale}px) scale(${(0.965 + 0.035 * llega) * (1 - 0.05 * sale)})`,
        transformOrigin: '50% 40%',
        filter: desenfoqueCorte > 0.15 ? `blur(${desenfoqueCorte.toFixed(2)}px)` : undefined,
      };
  // Adelantado para que el primer cuadro nunca salga vacío
  const entra = spring({ frame: frame + 8, fps, config: { damping: 13, stiffness: 160 } });
  const voz = { audio, palabras, personaje };
  const visual = (v: Visual, top: number, alto: number) => {
    // El recorrido ocupa todo el ancho: es un mundo por el que viaja su propia cámara
    const todoAncho = v.tipo === 'recorrido' || v.tipo === 'gala';
    const ancho = todoAncho ? 1080 : 885;
    return (
    <div style={{ position: 'absolute', top, left: todoAncho ? 0 : 50, width: ancho, height: alto }}>
      <Respira intensidad={todoAncho ? 0 : dinamico && usaFotoProtagonista(v) ? 0.5 : 1}>
      {v.tipo === 'gala' ? (
        <Gala visual={v} narracion={b.narracion} duracionSeg={duracionSeg} palabras={palabras} completo={b.tipo === 'gancho'} />
      ) : dinamico && v.tipo === 'tarjetas' && formatoTarjetas(v.items.length, !!v.etiquetas, b.tipo === 'escena' ? b.numero : 1) ? (
        // Noticias: 2 o 3 puntos alternan lista numerada y mazo según la escena; 4 a 6, mosaico
        (() => {
          const props = { items: v.items, ms: tiemposVisual(v, b.narracion, duracionSeg, palabras), c: { frame, fps, t: frame / fps }, paleta, acento, ancho, alto };
          const formato = formatoTarjetas(v.items.length, !!v.etiquetas, b.tipo === 'escena' ? b.numero : 1);
          return formato === 'mazo' ? <MazoTarjetas {...props} /> : formato === 'mosaico' ? <MosaicoTarjetas {...props} /> : <ListaEditorial {...props} />;
        })()
      ) : dinamico && usaFotoProtagonista(v) ? (
        <FotoProtagonista v={v} ms={tiemposVisual(v, b.narracion, duracionSeg, palabras)} c={{ frame, fps, t: frame / fps }} acento={acento} ancho={ancho} alto={alto} duracionSeg={duracionSeg} />
      ) : (
        <VisualVista visual={v} narracion={b.narracion} duracionSeg={duracionSeg} palabras={palabras} paleta={paleta} acento={acento} ancho={ancho} alto={alto} />
      )}
      </Respira>
      {sonidos &&
        (dinamico ? (
          // Noticias: cada escena suena a lo que hace (notificación, alerta, barra que crece…)
          sonidosDeVisual(v, tiemposVisual(v, b.narracion, duracionSeg, palabras), fps).map((x) => <Efectos key={x.archivo} {...x} />)
        ) : (
          <Efectos en={tiemposVisual(v, b.narracion, duracionSeg, palabras)} archivo="pop.wav" volumen={0.3} frames={4} />
        ))}
    </div>
    );
  };
  /**
   * Lo que se mueve con la cámara; el subtítulo y el personaje quedan fijos para que se lean bien.
   * Detrás va un fondo cercano y delante un primer plano, cada uno a otra velocidad (parallax).
   */
  // Golpe de texto (noticias): cuándo dice la voz cada palabra de la frase y cuánto se queda en pantalla
  // Si cae encima de algo del visual que está apareciendo, no se muestra: taparía lo que la voz está señalando
  const impacto = dinamico && b.tipo === 'escena' ? ventanaDeImpacto(b, duracionSeg, palabras) : null;
  const velo = impacto ? pesoImpacto(frame / fps, impacto.desde, impacto.hasta) : 0;

  // La gala llena la pantalla: sin las capas de símbolos de código
  const esGala = b.tipo !== 'cierre' && b.visual?.tipo === 'gala';
  // Noticias con foto protagonista: la propia foto, desenfocada, da profundidad a todo el fondo
  const fondoFoto =
    dinamico && b.tipo !== 'cierre' && b.visual && usaFotoProtagonista(b.visual)
      ? fondoDeFotos(b.visual, tiemposVisual(b.visual, b.narracion, duracionSeg, palabras))
      : null;

  /** `fijo`: lo que no se mueve con la cámara (el encabezado de las noticias), para que el titular nunca se acerque al borde. */
  const conCamara = (
    momentos: number[],
    escenario: React.ReactNode,
    tamPersonaje: number,
    dy = 0,
    gestos: Gesto[] = [],
    ocultarAvatar = false,
    fijo?: React.ReactNode,
  ) => {
    // Al salir del golpe de texto la cámara ya está en otra toma, como si hubiera un corte
    const base = golpesDeCamara([...momentos, ...(impacto ? [impacto.hasta - 0.15] : [])], duracionSeg);
    // En noticias nunca pasan más de ~3 s sin un cambio de toma
    const golpes = dinamico ? conRelleno(base, duracionSeg).golpes : base;
    const mov = { ...movimientoCamara(frame, fps, duracionSeg, golpes, dinamico), dy };
    const semilla = `${b.tipo}-${b.titulo}`;
    return (
      <AbsoluteFill>
        {/* Luz ambiental reactiva al color de acento de la escena actual */}
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            background: `radial-gradient(ellipse 68% 46% at 48% 45%, ${acento}1F 0%, ${acento}08 42%, transparent 72%)`,
            opacity: llega * (1 - sale * 0.7),
          }}
        />
        {fondoFoto && <FondoFoto {...fondoFoto} />}
        {!esGala && <FondoCercano camara={mov} semilla={semilla} colores={paleta} />}
        <Camara duracionSeg={duracionSeg} golpes={golpes} dinamico={dinamico} velo={velo}>
          <AbsoluteFill style={transicionContenido}>{escenario}</AbsoluteFill>
          {dinamico && <BarridoLuz en={golpes} />}
        </Camara>
        {fijo && <AbsoluteFill style={{ filter: velo > 0.01 ? `blur(${(9 * velo).toFixed(2)}px)` : undefined, opacity: 1 - 0.4 * velo }}>{fijo}</AbsoluteFill>}
        {!esGala && <PrimerPlano camara={mov} semilla={semilla} colores={paleta} />}
        {impacto && (
          <>
            <TextoCinetico frase={impacto.frase} tiempos={impacto.ts} desde={impacto.desde} hasta={impacto.hasta} resaltar={impacto.resaltar} acento={acento} />
            {/* Riser corto justo antes del golpe de texto + golpe real por palabra */}
            {sonidos && impacto.desde > 0.55 && <Efectos en={[impacto.desde - 0.55]} archivo="riser.wav" volumen={0.22} frames={20} />}
            {sonidos && sonidosDeImpacto(impacto.frase, impacto.ts, impacto.resaltar, fps).map((x) => <Efectos key={x.archivo} {...x} />)}
          </>
        )}
        {/* En noticias el subtítulo y el presentador los dibuja la capa de voz, fuera de las transiciones */}
        {!dinamico && (
        <Subtitulo
          ocultar={velo}
          ocultarAvatar={ocultarAvatar}
          columnaIzquierda={b.tipo === 'cierre' && ocultarAvatar && Boolean(personaje?.cuerpo)}
          texto={b.narracion}
          duracionSeg={duracionSeg}
          acento={acento}
          claves={palabrasClave(b)}
          tamPersonaje={tamPersonaje}
          gestos={gestos}
          semilla={semilla}
          {...voz}
        />
        )}
      </AbsoluteFill>
    );
  };

  if (b.tipo === 'escena') {
    // Noticias: la maqueta (tamaño del titular y espacio del visual) depende de lo que muestra la escena
    const disp = dinamico ? disposicionEscena(b.titulo, b.visual) : null;
    const conAnimacion = tieneAnimacion(b);
    const ritmo = ritmoConAnimacion(b, duracionSeg, palabras);
    const plan = conAnimacion ? planAnimacion(b, duracionSeg, palabras) : null;
    const momentosAnimacion = plan?.momentos ?? [];
    // Línea que corre en este cuadro, según los pasos reales de la animación
    const pasosAnimacion = b.animacion && b.animacion.tipo !== 'ciclo' ? b.animacion.calculado?.pasos : undefined;
    const lineaActiva = plan?.tiempos && pasosAnimacion ? pasosAnimacion[pasoEn(plan.tiempos, frame / fps)]?.l : undefined;
    const momentos = b.traza
      ? momentosAnimacion
      : b.codigo
      ? (() => {
          const te = tiemposEditor(b, duracionSeg, ritmo);
          return [
            ...(b.resaltar?.length ? [te.tResaltar] : []),
            ...momentosAnimacion,
            ...(te.salida.length ? [te.tSalida, te.tUltima] : []),
          ];
        })()
      : b.visual && b.visual.tipo !== 'recorrido'
        ? tiemposVisual(b.visual, b.narracion, duracionSeg, palabras)
        : [];
    const salidaAnimacion = b.traza ? b.traza.salida : (b.salida ?? '').split('\n').filter((l) => l.length);
    const enFila = conAnimacion && (b.traza ? true : salidaAnimacion.length > 0);
    /** El personaje señala el código cuando se explica, celebra cuando sale el resultado y se sorprende con un bucle infinito. */
    const gestosEscena = (): Gesto[] => {
      if (plan?.ciclo) {
        const c = plan.ciclo;
        return [
          { t: c.partes.inicio, pose: 'senala' },
          ...(c.salida !== null ? [{ t: c.salida, pose: 'celebra' as const }] : []),
          ...(c.desboque !== null ? [{ t: c.desboque, pose: 'sorpresa' as const }] : []),
        ];
      }
      if (plan?.tiempos) {
        const primero = plan.momentos.length ? Math.min(...plan.momentos) : plan.aparece;
        const ultimaLinea = ritmo?.lineas?.[ritmo.lineas.length - 1] ?? (b.traza ? plan.tiempos[plan.tiempos.length - 1] : undefined);
        return [{ t: primero, pose: 'senala' }, ...(ultimaLinea !== undefined && salidaAnimacion.length ? [{ t: ultimaLinea, pose: 'celebra' as const }] : [])];
      }
      if (b.traza) {
        const n = (b.codigo ?? '').split('\n').length;
        return [{ t: inicioDePasos(n), pose: 'senala' }, ...(b.traza.salida.length ? [{ t: duracionSeg * 0.9, pose: 'celebra' as const }] : [])];
      }
      if (b.codigo) {
        const te = tiemposEditor(b, duracionSeg);
        const nunca = te.salida.length > 0 && te.salida[te.salida.length - 1].startsWith('...');
        return [
          ...(b.resaltar?.length ? [{ t: te.tResaltar, pose: 'senala' as const }] : [{ t: te.finCodigo, pose: 'senala' as const }]),
          ...(te.salida.length ? [{ t: te.tUltima, pose: nunca ? ('sorpresa' as const) : ('celebra' as const) }] : []),
        ];
      }
      if (b.visual && b.visual.tipo !== 'recorrido') {
        const ms = tiemposVisual(b.visual, b.narracion, duracionSeg, palabras);
        return ms.length ? [{ t: ms[0], pose: 'senala' }] : [];
      }
      return [];
    };
    // Cámara del escenario: a qué panel mira, cuánto se inclina cada uno y si tiene que viajar
    const plano = planoDeEscena(b, duracionSeg, plan, ritmo);
    const t = frame / fps;
    const escena: VistaEscenario | undefined = plano
      ? {
          encuadre: camaraEscenario(plano.mundo, plano.tomas, t),
          pesoEditor: pesoFoco(plano.tomas, t, 'editor'),
          pesoAbajo: pesoFoco(plano.tomas, t, 'abajo'),
          entraEditor: spring({ frame: frame + 6, fps, config: { damping: 14, stiffness: 120 } }),
          entraAbajo: frame < segAFrames(plano.entraAbajo, fps) ? 0 : spring({ frame: frame - segAFrames(plano.entraAbajo, fps), fps, config: { damping: 13, stiffness: 120 } }),
          viaja: plano.viaja,
        }
      : undefined;
    /** Cada animación suena a lo suyo: clic por vuelta, dos notas por decisión, golpe al caer un valor, brillo al terminar. */
    const sonidosDeAnimacion = (a: NonNullable<typeof b.animacion>, p: NonNullable<typeof plan>): { archivo: string; en: number[]; volumen: number; frames: number }[] => {
      if (p.ciclo) {
        const c = p.ciclo;
        const vueltas = c.vueltas.map((v) => v.revision).filter((x) => c.desboque === null || x < c.desboque).slice(0, 40);
        return [
          { archivo: 'pop.wav', en: [c.partes.inicio, c.partes.condicion, c.partes.cambio], volumen: 0.22, frames: 4 },
          { archivo: 'vuelta.wav', en: vueltas, volumen: 0.18, frames: 3 },
          ...(c.salida !== null ? [{ archivo: 'exito.wav', en: [c.salida], volumen: 0.25, frames: 18 }, { archivo: 'brillo.wav', en: [c.salida + 0.1], volumen: 0.3, frames: 18 }] : []),
        ];
      }
      const ts = p.tiempos ?? [];
      const calc = a.tipo !== 'ciclo' ? a.calculado : undefined;
      if (!calc) return [];
      if (a.tipo === 'condicion') return [{ archivo: 'rama.wav', en: a.calculado!.evaluaciones.map((x) => ts[x.paso]), volumen: 0.25, frames: 7 }];
      if (a.tipo === 'variable') return [{ archivo: 'caida.wav', en: a.calculado!.cajas.flatMap((cj) => cj.cambios.map((x) => ts[x.paso] + 0.32)), volumen: 0.35, frames: 6 }];
      if (a.tipo === 'arreglo') {
        const est = a.calculado!.estados;
        return [
          { archivo: 'caida.wav', en: est.filter((x) => x.accion === 'crea' || x.accion === 'push' || x.accion === 'unshift').map((x) => ts[x.paso] + 0.22), volumen: 0.3, frames: 6 },
          { archivo: 'pop.wav', en: est.filter((x) => x.accion === 'pop' || x.accion === 'shift' || x.accion === 'cambia').map((x) => ts[x.paso]), volumen: 0.25, frames: 4 },
        ];
      }
      if (a.tipo === 'funcion') {
        const ll = a.calculado!.llamadas;
        return [
          { archivo: 'pop.wav', en: ll.map((x) => ts[x.entra]), volumen: 0.22, frames: 4 },
          { archivo: 'brillo.wav', en: ll.filter((x) => x.resultado !== 'undefined').map((x) => ts[x.sale] + 0.15), volumen: 0.25, frames: 18 },
        ];
      }
      return [{ archivo: 'pop.wav', en: calc.eventos.map((i) => ts[i]), volumen: 0.22, frames: 4 }];
    };
    const animacion = conAnimacion && b.animacion ? (
      <>
        <AnimacionVista
          animacion={b.animacion}
          plan={plan}
          salida={salidaAnimacion}
          acento={acento}
          ancho={enFila ? ANCHO_ANIMACION : 885}
          alto={ALTO_ANIMACION}
        />
        {sonidos && plan && sonidosDeAnimacion(b.animacion, plan).map((x) => <Efectos key={x.archivo} {...x} />)}
      </>
    ) : undefined;
    return conCamara(
      momentos,
      <>
        {b.visual?.tipo === 'gala' && visual(b.visual, 0, 1920)}
        {dinamico && disp ? (
          <>
            {b.visual && b.visual.tipo !== 'gala' && visual(b.visual, disp.visual.top, disp.visual.alto)}
          </>
        ) : (
        <>
        <div style={{ position: 'absolute', top: 205, left: 70, right: 160, display: 'flex', alignItems: 'center', gap: 24 }}>
          <div
            style={{
              fontFamily: MONO,
              fontWeight: 700,
              fontSize: 34,
              color: FONDO,
              background: acento,
              borderRadius: 14,
              padding: '8px 18px',
              boxShadow: `inset 0 1px 0 rgba(255,255,255,0.4), 0 8px 22px ${acento}44`,
              // La insignia la trae la transición: aparece cuando la pieza aterriza y se va cuando despega
              opacity: frame < DESPUES || frame >= durationInFrames - ANTES ? 0 : 1,
              transform: `scale(${frame < DESPUES ? 0 : 1 + 0.06 * Math.max(0, 1 - (frame - DESPUES) / 5)})`,
              flex: '0 0 auto',
            }}
          >
            {b.numero}/{total}
          </div>
          {dinamico ? (
            // En noticias el título llega palabra por palabra con contraste editorial serif itálico
            <TituloPorPalabras
              conRaya={false}
              editorial
              texto={b.titulo}
              acento={acento}
              style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 70, lineHeight: 0.96, letterSpacing: '-0.032em', color: TINTA }}
            />
          ) : (
            // Código: el título se descubre palabra por palabra tras una máscara, con la misma letra de siempre
            <TituloPorPalabras
              conRaya={false}
              texto={b.titulo}
              acento={acento}
              style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 70, lineHeight: 0.96, letterSpacing: '-0.032em', color: TINTA }}
            />
          )}
        </div>
        {b.codigo && b.traza ? (
          <Ventana activa={!!plano?.viaja}>
            <EditorDepurador e={b} duracionSeg={duracionSeg} acento={acento} archivo={b.archivo ?? archivo} sonidos={sonidos} palabras={palabras} animacion={animacion} escena={escena} />
          </Ventana>
        ) : b.codigo ? (
          <Ventana activa={!!plano?.viaja}>
            <Editor e={b} duracionSeg={duracionSeg} acento={acento} paleta={paleta} archivo={b.archivo ?? archivo} sonidos={sonidos} animacion={animacion} ritmo={ritmo} activa={lineaActiva} escena={escena} />
          </Ventana>
        ) : b.visual && b.visual.tipo !== 'gala' ? (
          b.visual.tipo === 'recorrido' ? visual(b.visual, 350, 940) : visual(b.visual, 390, 900)
        ) : null}
        </>
        )}
      </>,
      200,
      escena?.encuadre.dy ?? 0,
      gestosEscena(),
      false,
      dinamico && disp ? <EncabezadoNoticia numero={b.numero} total={total} titulo={b.titulo} tema={tema?.etiqueta ?? 'Tecnología'} acento={acento} disp={disp} /> : undefined,
    );
  }

  if (b.tipo === 'gancho') {
    const conCodigo = b.codigo && !b.visual ? b.codigo : undefined;
    const momentos = conCodigo
      ? [tiemposTecleo(conCodigo, duracionSeg).fin]
      : b.visual && b.visual.tipo !== 'recorrido'
        ? tiemposVisual(b.visual, b.narracion, duracionSeg, palabras)
        : [];
    // Pattern Interrupt automático en frame 0 según el tipo de gancho: VS Split Diagonal o Shock/Cifra
    const esVs = b.visual?.tipo === 'versus' || /\b(vs\.?|contra)\b/i.test(b.titulo);
    const esShock = !esVs && (/\d|[$€%]/.test(b.titulo) || b.visual?.tipo === 'cifra' || b.visual?.tipo === 'alerta');
    const pBurst = fijar01(frame / 18);
    const colorB = paleta[1] ?? '#6CC4FF';

    return conCamara(
      momentos,
      <>
        {b.visual?.tipo === 'gala' && visual(b.visual, 0, 1920)}
        {/* Pattern Interrupt visual en los primeros 18 cuadros del gancho */}
        {esVs && (
          <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: `linear-gradient(118deg, ${acento}24 0%, transparent 46%, transparent 54%, ${colorB}24 100%)`,
                opacity: 0.72,
              }}
            />
            {pBurst < 1 && (
              <div
                style={{
                  position: 'absolute',
                  left: '48%',
                  top: -200,
                  width: 8,
                  height: 2300,
                  transform: `rotate(24deg) scaleY(${0.3 + pBurst * 0.9})`,
                  background: `linear-gradient(180deg, transparent, ${TINTA}, ${acento}, transparent)`,
                  boxShadow: `0 0 38px ${acento}`,
                  opacity: (1 - pBurst) * 0.85,
                }}
              />
            )}
          </AbsoluteFill>
        )}
        {esShock && pBurst < 1 && (
          <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
            <div
              style={{
                position: 'absolute',
                left: 540 - (140 + pBurst * 420),
                top: 460 - (140 + pBurst * 420),
                width: (140 + pBurst * 420) * 2,
                height: (140 + pBurst * 420) * 2,
                borderRadius: '50%',
                border: `4px solid ${acento}`,
                boxShadow: `0 0 32px ${acento}88`,
                opacity: (1 - pBurst) * 0.55,
              }}
            />
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: 455,
                height: 6,
                background: `linear-gradient(90deg, transparent 5%, ${acento} 50%, transparent 95%)`,
                boxShadow: `0 0 28px ${acento}`,
                opacity: (1 - pBurst) * 0.75,
                transform: `scaleX(${0.35 + pBurst * 0.85})`,
              }}
            />
          </AbsoluteFill>
        )}
        {sonidos && (dinamico || esVs || esShock) && <Efectos en={[0]} archivo="subdrop.wav" volumen={0.28} frames={18} />}

        <div style={{ position: 'absolute', top: 210, left: 70, right: 160, display: 'flex', flexDirection: 'column', gap: 34 }}>
          <EtiquetaGlitch
            texto={`// ${dinamico && tema ? (b.etiqueta ?? 'Noticia').replace(/^Noticia/, tema.etiqueta) : (b.etiqueta ?? 'JavaScript desde cero')}`}
            color={acento}
          />
          <TituloPorPalabras
            sinRaya={frame >= durationInFrames - ANTES}
            editorial={dinamico}
            texto={b.titulo}
            acento={acento}
            style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 112, lineHeight: 0.94, letterSpacing: '-0.038em', color: TINTA, textWrap: 'balance' }}
          />
          {conCodigo && (
            <CodigoTecleado codigo={conCodigo} duracionSeg={duracionSeg} acento={acento} sonidos={sonidos} lenguaje={lenguajeDeArchivo(b.archivo ?? archivo)} />
          )}
        </div>
        {b.visual &&
          b.visual.tipo !== 'gala' &&
          (dinamico
            ? (() => {
                // En noticias el visual del gancho empieza donde termina el titular: sin hueco muerto en medio
                const top = Math.min(790, 210 + 84 + Math.round(lineasTitulo(b.titulo.length, 112, 850) * 112 * 0.94) + 92);
                return visual(b.visual, top, Math.min(700, FIN_CONTENIDO - top));
              })()
            : visual(b.visual, 790, 480))}
        {/* Momento estelar en 3D: el logo se arma bajo el título (si el gancho no trae diagrama) */}
        {!b.visual && (
          <div style={{ position: 'absolute', left: 380, top: 950, width: 540, height: 320 }}>
            <Logo3D ancho={540} alto={320} colores={[acento, ...paleta]} tinta={TINTA} desde={0.35} />
          </div>
        )}
      </>,
      240,
      0,
      // En el gancho saluda
      [{ t: 0.25, pose: 'saluda' }],
    );
  }

  if (dinamico) {
    // Noticias: cierre de marca con la pregunta del video como comentario (o encuesta) y el retrato de DevMorado
    return conCamara(
      [T_BOTON_CIERRE],
      <>
        <CierreNoticia
          pregunta={b.titulo}
          acento={acento}
          paleta={paleta}
          handle={handle}
          frase={ctaSecundario}
          personaje={personaje && personaje.animado !== true ? personaje : undefined}
        />
        {sonidos && <Efectos en={[T_BOTON_CIERRE]} archivo="pop.wav" volumen={0.4} frames={4} />}
      </>,
      220,
      0,
      [],
      true,
    );
  }

  const parpadeo = Math.floor(frame / 15) % 2 === 0;
  const T_BOTON = 0.5;
  const fBoton = frame - segAFrames(T_BOTON, fps);
  const sBoton = fBoton < 0 ? 0 : spring({ frame: fBoton, fps, config: { damping: 14, stiffness: 200 } });
  const latido = fBoton < 0 ? 0 : Math.max(0, Math.sin((fBoton / fps) * Math.PI * 2 * 0.85)) ** 6 * 0.055;
  const vaiven = Math.sin(frame / 6) * 10;
  const conRetratoHero = Boolean(personaje && personaje.animado !== true);
  return conCamara(
    [T_BOTON],
    <>
      {/* Aura editorial suave detrás del retrato y el CTA (reemplaza el confeti plano) */}
      <div
        style={{
          position: 'absolute',
          left: 440,
          top: 760,
          width: 620,
          height: 620,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${acento}2B 0%, ${paleta[1] ?? acento}12 45%, transparent 72%)`,
          filter: 'blur(32px)',
          pointerEvents: 'none',
        }}
      />
      {/* El logo vuelve en 3D metálico-vidrio, con cubos en órbita, arriba a la derecha */}
      <div style={{ position: 'absolute', left: 560, top: 145, width: 360, height: 270 }}>
        <Logo3D ancho={360} alto={270} colores={[acento, ...paleta]} tinta={TINTA} desde={0.05} orbita tamano={0.74} />
      </div>
      {sonidos && <Efectos en={[T_BOTON]} archivo="pop.wav" volumen={0.4} frames={4} />}
      <div
        style={{
          position: 'absolute',
          top: 395,
          left: 70,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 10,
          padding: '10px 24px',
          borderRadius: 999,
          background: 'rgba(14, 12, 30, 0.72)',
          border: `1px solid ${acento}55`,
          borderTop: `1.5px solid ${acento}AA`,
          boxShadow: `inset 0 1px 0 rgba(255,255,255,0.16), 0 10px 28px rgba(0,0,0,0.4)`,
          fontFamily: MONO,
          fontWeight: 700,
          fontSize: 38,
          letterSpacing: '-0.01em',
          color: acento,
          opacity: entra,
          transform: `translateY(${(1 - entra) * 20}px)`,
        }}
      >
        <span>// sígueme</span>
        <span style={{ display: 'inline-block', width: 5, height: 36, borderRadius: 2, background: parpadeo ? acento : 'transparent' }} />
      </div>
      <div
        style={{
          position: 'absolute',
          top: 525,
          left: 70,
          right: 160,
          fontFamily: TITULO,
          fontWeight: 800,
          fontSize: 98,
          lineHeight: 0.94,
          letterSpacing: '-0.036em',
          color: TINTA,
          opacity: entra,
          transform: `translateY(${(1 - entra) * 34}px)`,
          textWrap: 'balance',
        }}
      >
        {b.titulo}
      </div>
      {/* DevMorado de cuerpo completo si la marca tiene esa ilustración; si no, la tarjeta del retrato */}
      {conRetratoHero && personaje?.cuerpo ? (
        <CuerpoCompleto cuerpo={personaje.cuerpo} acento={acento} enBoton={T_BOTON} />
      ) : conRetratoHero ? (
        <div style={{ position: 'absolute', left: 555, top: 855, width: 355, height: 415 }}>
          <RetratoHero config={personaje} acento={acento} ancho={355} alto={415} />
        </div>
      ) : null}
      <div
        style={{
          position: 'absolute',
          top: 990,
          left: 70,
          width: conRetratoHero ? 460 : undefined,
          right: conRetratoHero ? undefined : 160,
          display: 'flex',
          flexDirection: 'column',
          gap: 24,
        }}
      >
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 18 }}>
          <Sequence from={Math.max(0, Math.round(T_BOTON * fps))} durationInFrames={32} layout="none">
            <MicroLottie tipo="spark" size={160} style={{ position: 'absolute', left: 95, top: -35 }} />
          </Sequence>
          <div
            style={{
              fontFamily: MONO,
              fontWeight: 700,
              fontSize: 44,
              color: '#0E0C1E',
              background: `linear-gradient(180deg, ${acento} 0%, ${acento}DD 100%)`,
              borderRadius: 999,
              padding: '18px 42px',
              boxShadow: `inset 0 1.5px 0 rgba(255,255,255,0.48), 0 18px 40px rgba(0,0,0,0.5), 0 0 38px ${acento}66`,
              opacity: Math.min(1, sBoton * 2),
              transform: `scale(${sBoton * (1 + latido)})`,
              transformOrigin: 'left center',
              whiteSpace: 'nowrap',
            }}
          >
            + Seguir
          </div>
          <svg width={74} height={48} viewBox="0 0 110 60" style={{ opacity: sBoton * 0.85, transform: `translateX(${vaiven * 0.7}px)`, flex: '0 0 auto' }}>
            <path d="M104 30 H16 M38 8 L14 30 L38 52" fill="none" stroke={acento} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <div style={{ fontFamily: MONO, fontWeight: 500, fontSize: 36, color: TENUE, opacity: entra }}>
          <div style={{ color: TINTA, fontWeight: 700 }}>{handle}</div>
          {ctaSecundario && <div style={{ fontFamily: TEXTO, fontWeight: 600, fontSize: 28, lineHeight: 1.28, marginTop: 8 }}>{ctaSecundario}</div>}
        </div>
      </div>
    </>,
    220,
    0,
    // En el cierre levanta el pulgar cuando aparece el botón, y se despide saludando
    [
      { t: T_BOTON, pose: 'celebra' },
      { t: Math.max(T_BOTON + 2.6, duracionSeg - 2.4), pose: 'saluda' },
    ],
    conRetratoHero,
  );
};

/** Barra de progreso segmentada por bloques, con el color de acento y brillo en el tramo activo. */
const Progreso: React.FC<{ frames: number[]; colores: string[] }> = ({ frames, colores }) => {
  const frame = useCurrentFrame();
  let acc = 0;
  return (
    <div style={{ position: 'absolute', top: 118, left: 70, right: 70, height: 10, display: 'flex', gap: 10 }}>
      {frames.map((dur, i) => {
        const desde = acc;
        acc += dur;
        const p = fijar01((frame - desde) / Math.max(1, dur));
        const activo = frame >= desde && frame < desde + dur;
        const color = colores[i % colores.length];
        return (
          <div
            key={i}
            style={{
              flex: dur,
              height: '100%',
              borderRadius: 999,
              background: 'rgba(244, 241, 255, 0.12)',
              overflow: 'hidden',
              boxShadow: activo ? `0 0 14px ${color}44` : 'none',
            }}
          >
            <div
              style={{
                width: `${p * 100}%`,
                height: '100%',
                borderRadius: 999,
                background: activo ? `linear-gradient(90deg, ${color}CC, ${color})` : color,
                opacity: activo ? 1 : 0.72,
              }}
            />
          </div>
        );
      })}
    </div>
  );
};

/** Elige la atmósfera musical según el tono del guion: tensa (alertas/fallas), con pulso (herramientas/datos) o neutra. */
const archivoAmbiente = (escenas: EscenaCodigo[]) => {
  const esAlerta = escenas.some(
    (e) =>
      (e.visual?.tipo === 'alerta' && e.visual.nivel === 'peligro') ||
      (e.visual?.tipo === 'red' && !!e.visual.falla) ||
      e.visual?.tipo === 'cascada',
  );
  if (esAlerta) return 'sfx/ambiente-alerta.wav';
  const esTechDinamico = escenas.some(
    (e) =>
      e.visual?.tipo === 'terminal' ||
      e.visual?.tipo === 'dispositivo3d' ||
      e.visual?.tipo === 'tendencia' ||
      e.visual?.tipo === 'escala' ||
      e.visual?.tipo === 'diff' ||
      e.visual?.tipo === 'mapa3d' ||
      e.visual?.tipo === 'chat-ia' ||
      e.visual?.tipo === 'repo' ||
      e.visual?.tipo === 'morph',
  );
  return esTechDinamico ? 'sfx/ambiente-pulso.wav' : 'sfx/ambiente.wav';
};

/** Cama ambiental tech con sidechain ducking real ligado a los tramos de voz y pausas naturales. */
const Ambiente: React.FC<{
  frames: number[];
  duraciones: number[];
  palabras?: (Palabra[] | undefined)[];
  conVoz: boolean;
  archivo: string;
}> = ({ frames, duraciones, palabras, conVoz, archivo }) => {
  const { durationInFrames, fps } = useVideoConfig();
  const durTotal = durationInFrames / fps;
  const { tramos, cortesSeg } = React.useMemo(() => {
    const iniciosSeg = frames.reduce<number[]>((acc, f) => [...acc, (acc[acc.length - 1] ?? 0) + f / fps], [0]).slice(0, frames.length);
    const cortes = iniciosSeg.slice(1);
    return { tramos: tramosDeVoz(iniciosSeg, duraciones, palabras), cortesSeg: cortes };
  }, [frames, duraciones, palabras, fps]);
  const volumenEn = (f: number) => volumenAmbienteSidechain(f / fps, durTotal, conVoz, tramos, cortesSeg);
  return <Audio src={staticFile(archivo)} loop volume={volumenEn} />;
};

/** Momentos en que el presentador reacciona: cuando entra algo del visual, separados al menos 2 s y máximo tres. */
const reaccionesDe = (b: Bloque, duracionSeg: number, palabras?: Palabra[]) => {
  if (b.tipo !== 'escena' || !b.visual || b.visual.tipo === 'recorrido' || b.visual.tipo === 'gala') return [];
  const out: number[] = [];
  for (const t of tiemposVisual(b.visual, b.narracion, duracionSeg, palabras)) {
    if (t > 0.6 && t < duracionSeg - 0.8 && (!out.length || t - out[out.length - 1] >= 2)) out.push(t);
  }
  return out.slice(0, 3);
};

const VozBloque: React.FC<{
  b: Bloque;
  i: number;
  n: number;
  acento: string;
  duracionSeg: number;
  audio?: string;
  palabras?: Palabra[];
  personaje?: ConfigPersonaje;
}> = ({ b, i, n, acento, duracionSeg, audio, palabras, personaje }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const impacto = b.tipo === 'escena' ? ventanaDeImpacto(b, duracionSeg, palabras) : null;
  const ocultar = impacto ? pesoImpacto(frame / fps, impacto.desde, impacto.hasta) : 0;
  const conPresentador = b.tipo !== 'cierre' && !!personaje;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <SubtituloNoticia
        texto={b.narracion}
        duracionSeg={duracionSeg}
        acento={acento}
        claves={palabrasClave(b)}
        palabras={palabras}
        ocultar={ocultar}
        columna={conPresentador ? COLUMNA_CON_PRESENTADOR : b.tipo === 'cierre' && personaje?.cuerpo ? COLUMNA_CIERRE_CUERPO : COLUMNA_CENTRADA}
      />
      {conPresentador && (
        <Presentador
          config={personaje}
          audio={audio}
          acento={acento}
          tamDesde={176}
          tam={i === 0 ? 176 : 150}
          entra={i === 0}
          sale={i === n - 2}
          reacciones={reaccionesDe(b, duracionSeg, palabras)}
          ocultar={ocultar}
        />
      )}
    </AbsoluteFill>
  );
};

/**
 * Noticias: subtítulos y presentador en una capa propia, alineada con el audio de cada bloque y fuera de
 * las transiciones de escena: en los cortes no salen volando con la escena y siempre están en el mismo sitio.
 */
const CapaVoz: React.FC<{
  bloques: Bloque[];
  frames: number[];
  inicios: number[];
  acentos: string[];
  timing: CodigoProps['timing'];
  slug: string;
  personaje?: ConfigPersonaje;
}> = ({ bloques, frames, inicios, acentos, timing, slug, personaje }) => (
  <>
    {bloques.map((b, i) => (
      <Sequence key={`capa-voz-${i}`} from={inicios[i]} durationInFrames={frames[i]} name={`voz-${i}`}>
        <VozBloque
          b={b}
          i={i}
          n={bloques.length}
          acento={acentos[i]}
          duracionSeg={timing.duraciones[i]}
          audio={timing.conAudio ? staticFile(`audio/${slug}/bloque-${i}.mp3`) : undefined}
          palabras={timing.palabras?.[i]}
          personaje={personaje}
        />
      </Sequence>
    ))}
  </>
);

export const CodigoVideo: React.FC<CodigoProps> = ({ guion, timing, marca }) => {
  const primeraConCodigo = guion.escenas.find((e) => e.codigo);
  const bloques: Bloque[] = [
    { tipo: 'gancho', ...guion.gancho, codigo: primeraConCodigo?.codigo, archivo: primeraConCodigo?.archivo, etiqueta: guion.etiqueta },
    ...guion.escenas.map((e, i) => ({ tipo: 'escena' as const, numero: i + 1, ...e })),
    { tipo: 'cierre', ...guion.cierre },
  ];
  const frames = framesPorBloque(timing.duraciones);
  const archivo = `${guion.slug.split('-').slice(0, 3).join('-')}.js`;
  // Noticias: ninguna escena trae código. Solo ellas llevan el acabado dinámico completo
  const dinamico = !guion.escenas.some((e) => e.codigo);
  // Noticias: la temática decide colores, símbolos del fondo, etiqueta y cortes; el canal código sigue igual
  const perfil = dinamico ? PERFILES[detectarTematica(guion)] : null;
  const climaBase = climaDeEscenas(guion.escenas);
  const clima = perfil && climaBase !== 'crimson' ? perfil.clima : climaBase;
  const inicios = frames.reduce<number[]>((acc, f) => [...acc, (acc[acc.length - 1] ?? 0) + f], [0]);
  const acentos = perfil ? acentosDeBloques(perfil, bloques.length) : bloques.map((_, i) => marca.colores[i % marca.colores.length]);
  const paletas = bloques.map((_, i) =>
    perfil ? paletaDeBloque(perfil, acentos[i], marca.colores) : marca.colores.map((__, k) => marca.colores[(i + 1 + k) % marca.colores.length]),
  );
  const cortes = perfil ? planDeCortes(perfil.cortes, bloques.slice(1).map((b) => (b.tipo === 'cierre' ? null : maquetaDe(b.visual)))) : [];

  return (
    <AbsoluteFill>
      {marca.sonidos && (
        <Ambiente
          frames={frames}
          duraciones={timing.duraciones}
          palabras={timing.palabras}
          conVoz={timing.conAudio}
          archivo={archivoAmbiente(guion.escenas)}
        />
      )}
      <Fondo colores={marca.colores} clima={clima} glifos={perfil?.glifos} />
      <Polvo colores={marca.colores} />
      {dinamico ? (
        <>
          <TransitionSeries>
            {bloques.map((b, i) => {
              const audio = timing.conAudio ? staticFile(`audio/${guion.slug}/bloque-${i}.mp3`) : undefined;
              const offsetInicio = i > 0 ? MITAD_TRANS : 0;
              const offsetFin = i < bloques.length - 1 ? MITAD_TRANS : 0;
              return (
                <React.Fragment key={i}>
                  <TransitionSeries.Sequence durationInFrames={duracionSecuenciaTransicion(frames[i], i, bloques.length)} name={`${i}-${b.tipo}`}>
                    <Sequence
                      from={offsetInicio}
                      durationInFrames={frames[i]}
                      premountFor={offsetInicio}
                      postmountFor={offsetFin}
                      styleWhilePremounted={{ opacity: 1, display: 'flex' }}
                      styleWhilePostmounted={{ opacity: 1, display: 'flex' }}
                    >
                      <BloqueVista
                        b={b}
                        acento={acentos[i]}
                        paleta={paletas[i]}
                        total={guion.escenas.length}
                        duracionSeg={timing.duraciones[i]}
                        handle={marca.handle}
                        ctaSecundario={marca.ctaNoticias ?? marca.ctaSecundario}
                        archivo={archivo}
                        audio={audio}
                        palabras={timing.palabras?.[i]}
                        personaje={marca.personaje}
                        sonidos={marca.sonidos}
                        dinamico={dinamico}
                        tema={perfil ?? undefined}
                      />
                    </Sequence>
                  </TransitionSeries.Sequence>
                  {i < bloques.length - 1 && (
                    <TransitionSeries.Transition
                      presentation={presentacionDeTipo(cortes[i], acentos[i + 1])}
                      timing={linearTiming({ durationInFrames: TRANS_CINE_FRAMES, easing: Easing.bezier(0.76, 0, 0.24, 1) })}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </TransitionSeries>
          {timing.conAudio &&
            bloques.map((_, i) => (
              <Sequence key={`voz-${i}`} from={inicios[i]} durationInFrames={frames[i]} layout="none">
                <Audio src={staticFile(`audio/${guion.slug}/bloque-${i}.mp3`)} />
              </Sequence>
            ))}
          <CapaVoz bloques={bloques} frames={frames} inicios={inicios} acentos={acentos} timing={timing} slug={guion.slug} personaje={marca.personaje} />
        </>
      ) : (
        bloques.map((b, i) => {
          const desde = inicios[i];
          const audio = timing.conAudio ? staticFile(`audio/${guion.slug}/bloque-${i}.mp3`) : undefined;
          return (
            <Sequence key={i} from={desde} durationInFrames={frames[i]} name={`${i}-${b.tipo}`}>
              <BloqueVista
                b={b}
                acento={marca.colores[i % marca.colores.length]}
                paleta={marca.colores.map((_, k) => marca.colores[(i + 1 + k) % marca.colores.length])}
                total={guion.escenas.length}
                duracionSeg={timing.duraciones[i]}
                handle={marca.handle}
                ctaSecundario={marca.ctaSecundario}
                archivo={archivo}
                audio={audio}
                palabras={timing.palabras?.[i]}
                personaje={marca.personaje}
                sonidos={marca.sonidos}
                dinamico={dinamico}
              />
              {audio && <Audio src={audio} />}
            </Sequence>
          );
        })
      )}
      {/* Viñeta y grano encima de las escenas para cohesionar tarjetas, capturas y texto */}
      <PostProceso />
      <Progreso frames={frames} colores={perfil ? acentos : marca.colores} />
      {/* En cada corte una pieza viaja de un bloque al siguiente; va al final para quedar encima de todo */}
      {bloques.slice(1).map((b, k) => {
        const i = k + 1;
        const previo = bloques[i - 1];
        const corte = frames.slice(0, i).reduce((a, f) => a + f, 0);
        const despues = b.tipo === 'cierre' ? DESPUES_CIERRE : DESPUES;
        const color = (n: number) => acentos[n];
        const placa = (n: number, titulo: string) => (dinamico ? insigniaNoticia(n, guion.escenas.length) : insignia(n, guion.escenas.length, titulo));
        const desde = previo.tipo === 'escena' ? placa(previo.numero, previo.titulo) : rayaGancho(previo.titulo);
        const hacia = b.tipo === 'escena' ? placa(b.numero, b.titulo) : botonSeguir();
        return (
          <Sequence key={`transicion-${i}`} from={corte - ANTES} durationInFrames={ANTES + despues + 5} name={`transicion-${i}`}>
            <Transicion
              desde={piezaSalida(desde, timing.duraciones[i - 1])}
              hacia={piezaLlegada(hacia, despues / FPS_VIDEO, timing.duraciones[i])}
              colorDesde={color(i - 1)}
              colorHacia={color(i)}
              textoDesde={previo.tipo === 'escena' ? `${previo.numero}/${guion.escenas.length}` : ''}
              textoHacia={b.tipo === 'escena' ? `${b.numero}/${guion.escenas.length}` : '+ Seguir'}
              antes={ANTES}
              despues={despues}
              sutil={dinamico}
            />
            {dinamico && (i === 1 || i === bloques.length - 1) && (
              <LightLeakCine color={color(i)} colorSec={color(i - 1)} semilla={i} />
            )}
            {marca.sonidos && !dinamico && <Audio src={staticFile('sfx/morph.wav')} volume={0.35} />}
            {marca.sonidos && dinamico && (
              <>
                {/* Cuerpo de aire que arranca con la salida (0.4 s, pico a la mitad: cae en el corte)… */}
                <Sequence from={ANTES - 6} durationInFrames={13} layout="none">
                  <Audio src={staticFile('sfx/whoosh.wav')} volume={0.3} />
                </Sequence>
                {/* …el chasquido real de un barrido, que alterna de grabación en cada corte… */}
                <Sequence from={ANTES - 3} durationInFrames={7} layout="none">
                  <Audio src={staticFile(`sfx/${BANCO.corte.archivos[(i - 1) % BANCO.corte.archivos.length]}`)} volume={BANCO.corte.volumen} />
                </Sequence>
                {/* …y el golpe sordo justo en el corte */}
                <Sequence from={ANTES - 1} durationInFrames={19} layout="none">
                  <Audio src={staticFile(`sfx/${BANCO.golpeCorte.archivos[(i - 1) % BANCO.golpeCorte.archivos.length]}`)} volume={BANCO.golpeCorte.volumen} />
                </Sequence>
              </>
            )}
            {marca.sonidos && !dinamico && (
              <Sequence from={ANTES + despues - 2} durationInFrames={6} layout="none">
                <Audio src={staticFile('sfx/pop.wav')} volume={0.3} />
              </Sequence>
            )}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

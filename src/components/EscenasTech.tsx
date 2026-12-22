/**
 * Escenas virales para noticias de tecnología y programación (Bloque 4):
 * - `mapa3d`: Globo 3D WebGL (cobe v2) oscuro con puntos morados, marcadores elevados y arcos luminosos.
 * - `chat-ia`: Ventana de chat IA con prompt escribiéndose, indicador "pensando…" y respuesta streaming + subrayado neón.
 * - `repo`: Tarjeta GitHub Open Source con contador de estrellas y cursor estilo Screen Studio haciendo clic en ★ Star.
 * - `cita`: Tarjeta editorial estilo Vox para declaraciones de CEOs/fuentes con logo de marca y frase resaltada.
 * Todas respetan estrictamente la paleta de marca `@devmorado` y son 100% deterministas por frame.
 */
import { GlobeHemisphereWest, MapPin, Quotes, Sparkle, Star } from '@phosphor-icons/react';
import createGlobe, { type Arc, type Globe, type Marker } from 'cobe';
import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { Sequence, continueRender, delayRender, interpolate } from 'remotion';
import { siGithub } from 'simple-icons';
import { EDITOR, FONDO, MONO, TABULAR, TENUE, TEXTO, TINTA, TITULO } from '../temaCodigo';
import { Visual } from '../types';
import { AnotacionMano } from './AnotacionMano';
import { LogoMarca, buscarMarca } from './IconosCodigo';
import { MicroLottie } from './MicroLottie';
import { Particulas } from './Movimiento';
import { Ctx, entrada, fijar, panelGlass } from './visualComun';

const ANCHO = 885;
const ALTO = 900;
type Base = { ms: number[]; c: Ctx; paleta: string[]; acento: string };

const c01 = (x: number) => Math.min(1, Math.max(0, x));
const easeOut = (x: number) => 1 - (1 - c01(x)) ** 3;
const easeInOut = (x: number) => {
  const t = c01(x);
  return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
};

/** Convierte color hex "#FFB454" a tupla RGB normalizada 0–1 para WebGL/cobe. */
const hexARgb = (hex: string): [number, number, number] => {
  const limpio = hex.replace('#', '');
  const n = parseInt(limpio.length === 3 ? limpio.split('').map((x) => x + x).join('') : limpio, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

/** Convierte (lat, lon) en grados al par [phi, theta] que centra esa coordenada en cobe. */
export const coordAAngulos = (lat: number, lon: number): [number, number] => [
  Math.PI - ((lon * Math.PI) / 180 - Math.PI / 2),
  Math.max(-0.85, Math.min(0.85, (lat * Math.PI) / 180)),
];

const formatoCoord = (lat: number, lon: number) =>
  `${Math.abs(lat).toFixed(1)}° ${lat >= 0 ? 'N' : 'S'}  ·  ${Math.abs(lon).toFixed(1)}° ${lon >= 0 ? 'E' : 'O'}`;

/** Interpola ángulos por el camino más corto para que el globo nunca dé vueltas innecesarias. */
const lerpAngulo = (a: number, b: number, p: number) => {
  let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + diff * p;
};

// ─────────────────────────────── 1. Mapa 3D (cobe WebGL) ───────────────────────────────

export const Mapa3D: React.FC<Base & { v: Extract<Visual, { tipo: 'mapa3d' }> }> = ({ v, ms, c, acento, paleta }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const globeRef = useRef<Globe | null>(null);
  const TAM_GLOBO = 530;

  // Índice del punto activo según la voz
  let idxActivo = 0;
  for (let i = 0; i < v.puntos.length; i++) {
    if (c.t >= (ms[i] ?? 0)) idxActivo = i;
  }

  // Cámara orbital suave hacia el punto activo (+ rotación ambiental sutil)
  const angs = v.puntos.map((p) => coordAAngulos(p.lat, p.lon));
  let phi = angs[0][0];
  let theta = angs[0][1];
  for (let i = 1; i < v.puntos.length; i++) {
    const t0 = ms[i] ?? i * 2;
    const p = easeInOut((c.t - t0) / 0.65);
    if (p > 0) {
      phi = lerpAngulo(phi, angs[i][0], p);
      theta = theta + (angs[i][1] - theta) * p;
    }
  }
  // Deriva sutil para que el globo se sienta vivo
  phi += Math.sin(c.t * 0.45) * 0.08 + (c.t - (ms[idxActivo] ?? 0)) * 0.035;

  const rgbAcento = hexARgb(acento);
  const rgbMenta = hexARgb('#7FD1B9');
  const rgbMorado = hexARgb('#B79CFF');

  // Marcadores que crecen cuando su punto es nombrado
  const markers: Marker[] = v.puntos.map((pt, i) => {
    const s = entrada(c, ms[i] ?? 0, 180);
    const esAct = i === idxActivo;
    const pulso = esAct ? 1 + 0.22 * Math.sin(c.t * 6.5) : 1;
    return {
      location: [pt.lat, pt.lon],
      size: Math.max(0.001, (esAct ? 0.1 : 0.06) * s * pulso),
      color: esAct ? rgbAcento : rgbMenta,
    };
  });

  // Arcos 3D luminosos conectando puntos consecutivos conforme aparecen
  const arcs: Arc[] = [];
  for (let i = 1; i < v.puntos.length; i++) {
    const t0 = ms[i] ?? i * 2;
    const prog = easeOut((c.t - t0) / 0.75);
    if (prog > 0.01) {
      arcs.push({
        from: [v.puntos[i - 1].lat, v.puntos[i - 1].lon],
        to: [v.puntos[i].lat, v.puntos[i].lon],
        color: i === idxActivo ? rgbAcento : rgbMorado,
        progress: prog,
      });
    }
  }

  // Inicializa WebGL una sola vez y retiene el primer cuadro hasta que la textura interna de cobe cargue
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const handle = delayRender('cobe-globe-init');
    const globe = createGlobe(canvas, {
      devicePixelRatio: 2,
      width: TAM_GLOBO,
      height: TAM_GLOBO,
      phi,
      theta,
      dark: 1,
      diffuse: 1.35,
      mapSamples: 18000,
      mapBrightness: 6.4,
      mapBaseBrightness: 0.14,
      baseColor: [0.24, 0.2, 0.46],
      markerColor: rgbAcento,
      glowColor: [0.44, 0.34, 0.78],
      arcColor: rgbAcento,
      arcWidth: 2.2,
      arcHeight: 0.32,
      markerElevation: 0.055,
      scale: 1.04,
      markers,
      arcs,
    });
    globeRef.current = globe;
    const timer = window.setTimeout(() => {
      globe.update({ phi, theta, markers, arcs });
      continueRender(handle);
    }, 60);
    return () => {
      window.clearTimeout(timer);
      continueRender(handle);
      globe.destroy();
      globeRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Actualización determinista cuadro a cuadro
  useLayoutEffect(() => {
    globeRef.current?.update({ phi, theta, markers, arcs });
  });

  const puntoActual = v.puntos[idxActivo];
  const sEntra = entrada(c, 0.06, 150);
  const sCard = entrada(c, ms[idxActivo] ?? 0, 210);

  return (
    <div style={{ position: 'relative', width: ANCHO, height: ALTO, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      {/* Cabecera */}
      {v.titulo && (
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 12,
            padding: '10px 22px',
            borderRadius: 999,
            background: 'rgba(14, 12, 30, 0.8)',
            border: `1.5px solid ${acento}66`,
            fontFamily: MONO,
            fontWeight: 700,
            fontSize: 24,
            color: acento,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            marginBottom: 8,
            opacity: Math.min(1, sEntra * 1.6),
          }}
        >
          <GlobeHemisphereWest size={26} color={acento} weight="duotone" />
          {v.titulo}
          <MicroLottie tipo="pulse" size={28} loop />
        </div>
      )}

      {/* Globo WebGL 3D con halo orbital */}
      <div
        style={{
          position: 'relative',
          width: TAM_GLOBO,
          height: TAM_GLOBO,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transform: `scale(${0.86 + 0.14 * sEntra})`,
          opacity: Math.min(1, sEntra * 1.5),
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 26,
            borderRadius: '50%',
            background: `radial-gradient(circle, ${acento}2C 0%, rgba(183,156,255,0.16) 52%, transparent 74%)`,
            filter: 'blur(18px)',
            pointerEvents: 'none',
          }}
        />
        <div style={{ width: TAM_GLOBO, height: TAM_GLOBO }}>
          <canvas ref={canvasRef} style={{ width: TAM_GLOBO, height: TAM_GLOBO, display: 'block' }} />
        </div>
      </div>

      {/* Tarjeta de telemetría Dark Glass del punto activo */}
      <div
        style={{
          width: '100%',
          marginTop: 10,
          padding: '22px 28px',
          boxSizing: 'border-box',
          ...panelGlass(acento, true, 26),
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 18,
            transform: `translateY(${(1 - sCard) * 14}px)`,
            opacity: Math.max(0.2, Math.min(1, sCard * 1.8)),
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 0 }}>
            <div
              style={{
                width: 58,
                height: 58,
                borderRadius: 18,
                background: `${acento}24`,
                border: `1.5px solid ${acento}88`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flex: '0 0 auto',
              }}
            >
              <MapPin size={32} color={acento} weight="duotone" />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
              <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 42, lineHeight: 1.0, letterSpacing: '-0.025em', color: TINTA }}>
                {puntoActual.nombre}
              </div>
              {puntoActual.detalle && (
                <div style={{ fontFamily: TEXTO, fontWeight: 600, fontSize: 25, color: TENUE }}>{puntoActual.detalle}</div>
              )}
            </div>
          </div>

          <div
            style={{
              padding: '10px 16px',
              borderRadius: 12,
              background: EDITOR,
              border: '1px solid rgba(244,241,255,0.12)',
              fontFamily: MONO,
              fontWeight: 700,
              fontSize: 20,
              color: acento,
              ...TABULAR,
              whiteSpace: 'nowrap',
              flex: '0 0 auto',
            }}
          >
            {formatoCoord(puntoActual.lat, puntoActual.lon)}
          </div>
        </div>

        {/* Selector de puntos / ubicaciones */}
        {v.puntos.length > 1 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, paddingTop: 4 }}>
            {v.puntos.map((pt, i) => {
              const visto = c.t >= (ms[i] ?? 0);
              const activo = i === idxActivo;
              const col = activo ? acento : paleta[i % paleta.length];
              return (
                <div
                  key={i}
                  style={{
                    padding: '7px 16px',
                    borderRadius: 999,
                    background: activo ? `${col}2B` : 'rgba(244,241,255,0.05)',
                    border: `1.5px solid ${activo ? col : visto ? 'rgba(244,241,255,0.2)' : 'rgba(244,241,255,0.08)'}`,
                    fontFamily: MONO,
                    fontWeight: 700,
                    fontSize: 20,
                    color: activo ? col : visto ? TINTA : TENUE,
                    opacity: visto ? 1 : 0.45,
                  }}
                >
                  {`0${i + 1} · ${pt.nombre}`}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

// ─────────────────────────────── 2. Chat IA en vivo ───────────────────────────────

export const ChatIA: React.FC<Base & { v: Extract<Visual, { tipo: 'chat-ia' }> }> = ({ v, ms, c, acento }) => {
  const sWin = entrada(c, 0.05, 145);
  const tPrompt = ms[0] ?? 0.35;
  const durPrompt = Math.min(1.6, Math.max(0.75, v.prompt.length * 0.022));
  const tPensando = tPrompt + durPrompt + 0.1;
  const tRespuesta = Math.max(tPensando + 0.48, ms[1] ?? tPensando + 0.65);
  const durRespuesta = Math.min(2.8, Math.max(1.2, v.respuesta.length * 0.02));

  const charsPrompt = c.t < tPrompt ? 0 : Math.min(v.prompt.length, Math.floor(c01((c.t - tPrompt) / durPrompt) * v.prompt.length));
  const mostrandoPensando = c.t >= tPensando && c.t < tRespuesta;
  const charsResp = c.t < tRespuesta ? 0 : Math.min(v.respuesta.length, Math.floor(c01((c.t - tRespuesta) / durRespuesta) * v.respuesta.length));

  const marca = buscarMarca(v.modelo);
  const respActual = v.respuesta.slice(0, charsResp);

  // Resalta `v.destacar` dentro de la respuesta conforme aparece
  const renderRespuesta = () => {
    if (!v.destacar) return respActual;
    const idx = v.respuesta.toLowerCase().indexOf(v.destacar.toLowerCase());
    if (idx < 0 || charsResp <= idx) return respActual;
    const fin = Math.min(charsResp, idx + v.destacar.length);
    const progSub = c01((c.t - (tRespuesta + (fin / v.respuesta.length) * durRespuesta)) / 0.42);
    return (
      <>
        {respActual.slice(0, idx)}
        <span style={{ position: 'relative', display: 'inline-block', color: acento, fontWeight: 800 }}>
          {respActual.slice(idx, fin)}
          {progSub > 0.02 && (
            <AnotacionMano
              forma="subrayado"
              ancho={Math.max(80, (fin - idx) * 18)}
              alto={16}
              color={acento}
              progreso={progSub}
              grosor={3.5}
              semilla={19}
              style={{ position: 'absolute', left: -4, bottom: -10, width: 'calc(100% + 8px)' }}
            />
          )}
        </span>
        {respActual.slice(fin)}
      </>
    );
  };

  return (
    <div
      style={{
        position: 'relative',
        width: ANCHO,
        height: ALTO,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          ...panelGlass(acento, true, 30),
          overflow: 'hidden',
          opacity: Math.min(1, sWin * 1.6),
          transform: `perspective(1400px) translateY(${(1 - sWin) * 60}px) rotateX(${(1 - sWin) * 14}deg)`,
        }}
      >
        {/* Cabecera estilo app IA */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '20px 28px',
            borderBottom: '1px solid rgba(244,241,255,0.1)',
            background: 'rgba(244,241,255,0.03)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div
              style={{
                width: 54,
                height: 54,
                borderRadius: 16,
                background: `linear-gradient(145deg, ${acento}36 0%, ${acento}12 100%)`,
                border: `1.5px solid ${acento}77`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {marca ? <LogoMarca icono={marca} color={acento} size={30} /> : <Sparkle size={30} color={acento} weight="duotone" />}
            </div>
            <div>
              <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 34, color: TINTA, lineHeight: 1.05 }}>{v.modelo}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#7FD1B9', boxShadow: '0 0 10px #7FD1B9' }} />
                <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 18, color: '#7FD1B9' }}>MODELO ACTIVO</span>
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            {['#FF7A8A', '#FFB454', '#7FD1B9'].map((col) => (
              <span key={col} style={{ width: 14, height: 14, borderRadius: '50%', background: col }} />
            ))}
          </div>
        </div>

        {/* Conversación */}
        <div style={{ padding: '32px 30px 38px', display: 'flex', flexDirection: 'column', gap: 28, minHeight: 540 }}>
          {/* Burbuja del usuario (Prompt) */}
          <div
            style={{
              alignSelf: 'flex-end',
              maxWidth: '86%',
              padding: '22px 28px',
              borderRadius: '26px 26px 8px 26px',
              background: 'linear-gradient(145deg, rgba(183, 156, 255, 0.24) 0%, rgba(108, 196, 255, 0.14) 100%)',
              border: '1.5px solid rgba(183, 156, 255, 0.45)',
              boxShadow: '0 14px 32px rgba(0,0,0,0.35)',
              opacity: c.t >= tPrompt ? 1 : 0.2,
            }}
          >
            <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 18, color: '#B79CFF', marginBottom: 8, letterSpacing: '0.08em' }}>
              PROMPT
            </div>
            <div style={{ fontFamily: TEXTO, fontWeight: 700, fontSize: 33, lineHeight: 1.28, color: TINTA }}>
              {v.prompt.slice(0, charsPrompt)}
              {charsPrompt < v.prompt.length && c.t >= tPrompt && (
                <span style={{ display: 'inline-block', width: 4, height: 32, background: '#B79CFF', marginLeft: 4, verticalAlign: 'middle' }} />
              )}
            </div>
          </div>

          {/* Indicador "Pensando…" */}
          {mostrandoPensando && (
            <div
              style={{
                alignSelf: 'flex-start',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 12,
                padding: '16px 24px',
                borderRadius: 20,
                background: EDITOR,
                border: `1px solid ${acento}55`,
              }}
            >
              <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 22, color: TENUE }}>Analizando</span>
              <div style={{ display: 'flex', gap: 8 }}>
                {[0, 1, 2].map((d) => {
                  const s = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(c.t * 11 - d * 1.4));
                  return <span key={d} style={{ width: 10, height: 10, borderRadius: '50%', background: acento, opacity: s, transform: `scale(${0.7 + 0.4 * s})` }} />;
                })}
              </div>
            </div>
          )}

          {/* Burbuja de respuesta IA */}
          {c.t >= tRespuesta && (
            <div
              style={{
                alignSelf: 'flex-start',
                maxWidth: '94%',
                padding: '24px 28px 30px',
                borderRadius: '8px 26px 26px 26px',
                background: EDITOR,
                border: `1.5px solid ${acento}66`,
                boxShadow: `inset 0 1px 0 rgba(244,241,255,0.14), 0 18px 40px rgba(0,0,0,0.45), 0 0 28px ${acento}1F`,
              }}
            >
              <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 18, color: acento, marginBottom: 10, letterSpacing: '0.08em' }}>
                {v.modelo.toUpperCase()}
              </div>
              <div style={{ fontFamily: TEXTO, fontWeight: 600, fontSize: 34, lineHeight: 1.36, color: TINTA }}>
                {renderRespuesta()}
                {charsResp < v.respuesta.length && (
                  <span style={{ display: 'inline-block', width: 5, height: 34, background: acento, marginLeft: 5, verticalAlign: 'middle', boxShadow: `0 0 10px ${acento}` }} />
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────── 3. Repo GitHub + Cursor Star ───────────────────────────────

const formatoEstrellas = (n: number) =>
  n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}K` : Math.round(n).toLocaleString('es-MX');

export const RepoGitHub: React.FC<Base & { v: Extract<Visual, { tipo: 'repo' }> }> = ({ v, ms, c, acento, paleta }) => {
  const sCard = entrada(c, 0.06, 150);
  const tBase = ms[0] ?? 0.5;
  const tClick = tBase + 1.35;
  const pCuenta = easeOut((c.t - tBase) / 1.25);
  const clicked = c.t >= tClick;
  const estrellasActual = Math.round(v.estrellas * pCuenta) + (clicked ? 1 : 0);

  // Cursor estilo Screen Studio que viaja hasta el centro del botón ★ Star
  const pCursor = easeInOut((c.t - (tBase + 0.35)) / 0.88);
  const curX = interpolate(pCursor, [0, 1], [770, 756]);
  const curY = interpolate(pCursor, [0, 1], [620, 316]);
  const clickPress = c.t >= tClick - 0.05 && c.t <= tClick + 0.14 ? 0.84 : 1;
  const rippleP = c01((c.t - tClick) / 0.55);
  const marcaLang = buscarMarca(v.lenguaje);

  return (
    <div style={{ position: 'relative', width: ANCHO, height: ALTO, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div
        style={{
          position: 'relative',
          width: ANCHO,
          padding: '38px 40px',
          boxSizing: 'border-box',
          ...panelGlass(clicked ? '#FFB454' : acento, true, 32),
          display: 'flex',
          flexDirection: 'column',
          gap: 28,
          opacity: Math.min(1, sCard * 1.6),
          transform: `perspective(1400px) translateY(${(1 - sCard) * 56}px) rotateX(${(1 - sCard) * 12}deg)`,
        }}
      >
        {/* Cabecera GitHub + Botón Star */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 0 }}>
            <div
              style={{
                width: 66,
                height: 66,
                borderRadius: 20,
                background: EDITOR,
                border: '1.5px solid rgba(244,241,255,0.18)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flex: '0 0 auto',
              }}
            >
              <LogoMarca icono={siGithub} color={TINTA} size={38} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 20, color: TENUE, letterSpacing: '0.08em' }}>GITHUB · OPEN SOURCE</div>
              <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 34, color: TINTA, marginTop: 4, wordBreak: 'break-word' }}>{v.nombre}</div>
            </div>
          </div>

          {/* Botón ★ Star animado */}
          <div
            style={{
              position: 'relative',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 12,
              padding: '14px 24px',
              borderRadius: 18,
              background: clicked ? 'linear-gradient(145deg, #FFB454 0%, #FF9633 100%)' : 'rgba(244,241,255,0.08)',
              border: `1.5px solid ${clicked ? '#FFD08A' : 'rgba(244,241,255,0.2)'}`,
              boxShadow: clicked ? '0 0 32px rgba(255,180,84,0.55), 0 12px 28px rgba(0,0,0,0.45)' : '0 8px 20px rgba(0,0,0,0.35)',
              color: clicked ? FONDO : TINTA,
              fontFamily: MONO,
              fontWeight: 700,
              fontSize: 28,
              ...TABULAR,
              transform: `scale(${clickPress})`,
              flex: '0 0 auto',
            }}
          >
            <Star size={28} color={clicked ? FONDO : '#FFB454'} weight={clicked ? 'fill' : 'duotone'} />
            <span>{formatoEstrellas(estrellasActual)}</span>
          </div>
        </div>

        {/* Descripción */}
        <div style={{ fontFamily: TEXTO, fontWeight: 700, fontSize: 38, lineHeight: 1.28, color: TINTA, textWrap: 'balance' }}>
          {v.descripcion}
        </div>

        {/* Footer: lenguaje oficial + tags */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14, paddingTop: 10, borderTop: '1px solid rgba(244,241,255,0.1)' }}>
          {v.lenguaje && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 12,
                padding: '10px 20px',
                borderRadius: 14,
                background: `${acento}1F`,
                border: `1.5px solid ${acento}66`,
                fontFamily: MONO,
                fontWeight: 700,
                fontSize: 24,
                color: acento,
              }}
            >
              {marcaLang && <LogoMarca icono={marcaLang} color={acento} size={24} />}
              {v.lenguaje}
            </div>
          )}

          {v.tags?.length ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {v.tags.map((tag, i) => (
                <span
                  key={i}
                  style={{
                    padding: '8px 16px',
                    borderRadius: 999,
                    background: 'rgba(244,241,255,0.06)',
                    border: '1px solid rgba(244,241,255,0.14)',
                    fontFamily: MONO,
                    fontWeight: 700,
                    fontSize: 20,
                    color: TENUE,
                  }}
                >
                  #{tag}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {/* Onda expansiva de clic + partículas al dar Star */}
      {rippleP > 0 && rippleP < 1 && (
        <div
          style={{
            position: 'absolute',
            left: 756 - (26 + rippleP * 90),
            top: 316 - (26 + rippleP * 90),
            width: (26 + rippleP * 90) * 2,
            height: (26 + rippleP * 90) * 2,
            borderRadius: '50%',
            border: `4px solid #FFB454`,
            opacity: 1 - rippleP,
            pointerEvents: 'none',
          }}
        />
      )}
      <Particulas desde={tClick} x={756} y={316} colores={['#FFB454', acento, ...paleta]} semilla={`repo-${v.nombre}`} cantidad={26} fuerza={0.95} />
      <Sequence from={Math.max(0, Math.round(tClick * c.fps))} durationInFrames={32} layout="none">
        <MicroLottie tipo="spark" size={160} style={{ position: 'absolute', left: 756 - 80, top: 316 - 80 }} />
      </Sequence>

      {/* Cursor vectorial estilo Screen Studio */}
      {c.t >= tBase + 0.25 && (
        <svg
          width={56}
          height={56}
          viewBox="0 0 36 36"
          style={{
            position: 'absolute',
            left: curX - 8,
            top: curY - 4,
            filter: 'drop-shadow(0 8px 16px rgba(0,0,0,0.65))',
            transform: `scale(${clickPress})`,
            pointerEvents: 'none',
          }}
        >
          <path d="M6 3 L28 18 L17 20 L12 31 Z" fill="#FFFFFF" stroke={FONDO} strokeWidth={2.5} strokeLinejoin="round" />
        </svg>
      )}
    </div>
  );
};

// ─────────────────────────────── 4. Cita Editorial (estilo Vox) ───────────────────────────────

export const CitaEditorial: React.FC<Base & { v: Extract<Visual, { tipo: 'cita' }> }> = ({ v, ms, c, acento }) => {
  const s = entrada(c, ms[0] ?? 0.08, 150);
  const marca = buscarMarca(`${v.autor} ${v.cargo ?? ''}`);
  // La declaración se lee palabra por palabra: cada una sube, se enfoca y aparece tras la anterior
  const T_TEXTO = (ms[0] ?? 0.08) + 0.18;
  const PASO = 0.05;
  const palabra = (k: number): React.CSSProperties => {
    const p = easeOut((c.t - (T_TEXTO + k * PASO)) / 0.38);
    return {
      display: 'inline-block',
      opacity: p,
      transform: `translateY(${((1 - p) * 0.42).toFixed(3)}em)`,
      filter: p < 0.99 ? `blur(${((1 - p) * 5).toFixed(2)}px)` : undefined,
    };
  };
  const idxRes = v.resaltar ? v.texto.toLowerCase().indexOf(v.resaltar.toLowerCase()) : -1;
  const antes = (idxRes >= 0 ? v.texto.slice(0, idxRes) : v.texto).split(/\s+/).filter(Boolean);
  // El subrayado se dibuja cuando la frase resaltada ya terminó de aparecer
  const progSub = c01((c.t - (T_TEXTO + antes.length * PASO + 0.45)) / 0.48);

  /** Palabras sueltas desde el índice `desde`; la comilla de cierre va pegada a la última. */
  const palabras = (lista: string[], desde: number, cierre: string) =>
    lista.map((w, i) => (
      <React.Fragment key={`${desde}-${i}`}>
        <span style={palabra(desde + i)}>
          {w}
          {i === lista.length - 1 ? cierre : ''}
        </span>{' '}
      </React.Fragment>
    ));

  const renderTexto = () => {
    if (idxRes < 0 || !v.resaltar) return palabras(`“${v.texto}`.split(/\s+/).filter(Boolean), 0, '”');
    const fin = idxRes + v.resaltar.length;
    const despues = v.texto.slice(fin).split(/\s+/).filter(Boolean);
    const conPrimera = [...antes];
    if (conPrimera.length) conPrimera[0] = `“${conPrimera[0]}`;
    return (
      <>
        {palabras(conPrimera, 0, '')}
        <span style={{ position: 'relative', display: 'inline-block', color: acento, ...palabra(antes.length) }}>
          {conPrimera.length ? '' : '“'}
          {v.texto.slice(idxRes, fin)}
          {/* Si la frase resaltada cierra la cita, la comilla va pegada a ella y nunca queda sola en un renglón */}
          {despues.length ? '' : '”'}
          {progSub > 0.02 && (
            <AnotacionMano
              forma="subrayado"
              ancho={Math.max(90, (fin - idxRes) * 24)}
              alto={20}
              color={acento}
              progreso={progSub}
              grosor={4.5}
              semilla={73}
              style={{ position: 'absolute', left: -6, bottom: -12, width: 'calc(100% + 12px)' }}
            />
          )}
        </span>{' '}
        {palabras(despues, antes.length + 1, '”')}
      </>
    );
  };

  return (
    <div style={{ position: 'relative', width: ANCHO, height: ALTO, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div
        style={{
          position: 'relative',
          width: ANCHO,
          padding: '46px 44px 42px',
          boxSizing: 'border-box',
          ...panelGlass(acento, true, 34),
          display: 'flex',
          flexDirection: 'column',
          gap: 32,
          overflow: 'hidden',
          opacity: Math.min(1, s * 1.6),
          transform: `translateY(${(1 - s) * 44}px) scale(${0.93 + 0.07 * s})`,
        }}
      >
        {/* Barra vertical luminosa a la izquierda */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 38,
            bottom: 38,
            width: 8,
            borderRadius: '0 6px 6px 0',
            background: acento,
            boxShadow: `0 0 24px ${acento}`,
          }}
        />

        {/* Comilla gigante decorativa */}
        <div
          style={{
            position: 'absolute',
            right: 28,
            top: -12,
            fontFamily: TITULO,
            fontWeight: 800,
            fontSize: 210,
            lineHeight: 1,
            color: acento,
            opacity: 0.12,
            pointerEvents: 'none',
          }}
        >
          “
        </div>

        {/* Autor + Logo de marca */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <div
            style={{
              width: 76,
              height: 76,
              borderRadius: 24,
              background: `linear-gradient(145deg, ${acento}38 0%, ${acento}14 100%)`,
              border: `1.5px solid ${acento}88`,
              boxShadow: `0 12px 28px ${acento}2E`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flex: '0 0 auto',
            }}
          >
            {marca ? <LogoMarca icono={marca} color={acento} size={42} /> : <Quotes size={42} color={acento} weight="duotone" />}
          </div>
          <div>
            <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 40, color: TINTA, lineHeight: 1.04 }}>{v.autor}</div>
            {v.cargo && <div style={{ fontFamily: TEXTO, fontWeight: 600, fontSize: 25, color: TENUE, marginTop: 4 }}>{v.cargo}</div>}
          </div>
        </div>

        {/* Texto de la declaración */}
        <div
          style={{
            fontFamily: TITULO,
            fontWeight: 800,
            fontSize: v.texto.length > 95 ? 48 : 56,
            lineHeight: 1.14,
            letterSpacing: '-0.015em',
            color: TINTA,
            textWrap: 'balance',
          }}
        >
          {renderTexto()}
        </div>

        {/* Fuente verificada */}
        {v.fuente && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#7FD1B9', boxShadow: '0 0 10px #7FD1B9' }} />
            <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 22, color: TENUE, letterSpacing: '0.04em' }}>
              Fuente · {v.fuente}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

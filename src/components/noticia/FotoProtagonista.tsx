import React from 'react';
import { AbsoluteFill, Img, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { EfectoEntrada, capaEfecto, efectoDeMedio, estiloEfecto, semillaDe } from './efectosMedio';
import { MicroLottie } from '../MicroLottie';
import { altoPanelFoto, encuadrarFoto, recorridoVertical } from '../../composicion';
import { EDITOR, MONO, TENUE, TEXTO, TINTA, TITULO } from '../../temaCodigo';
import { ImagenVisual, Visual } from '../../types';
import { AnotacionMano } from '../AnotacionMano';
import { Ctx, entrada, ultimo } from '../visualComun';
import { CON_FRENO, CON_VAIVEN } from '../../curvas';

const fijar = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const esVideo = (src: string) => /\.(mp4|webm|mov)(\?|$)/i.test(src);

type VisualImagen = Extract<Visual, { tipo: 'imagen' }>;

/** Fotos y clips de tamaño conocido van como protagonistas; las pantallas divididas siguen con el visual de siempre. */
export const usaFotoProtagonista = (v: Visual): v is VisualImagen => v.tipo === 'imagen' && v.imagenes.every((im) => im.medidas && !im.junto);

/** Segundo en que entra cada foto (la primera desde el inicio, las demás cuando la voz dice su clave). */
const iniciosFotos = (v: VisualImagen, ms: number[]) => v.imagenes.map((_, i) => (i === 0 ? 0 : ms[i - 1]));

/**
 * Fondo de profundidad: la foto actual, muy desenfocada y oscura, llena toda la pantalla detrás del contenido.
 * Se dibuja pequeña y se escala (el desenfoque sale casi gratis) y cambia con fundido cuando cambia la foto.
 */
export const FondoFoto: React.FC<{ srcs: string[]; inicios: number[] }> = ({ srcs, inicios }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const actual = ultimo(inicios, t);
  return (
    <AbsoluteFill style={{ overflow: 'hidden', pointerEvents: 'none' }}>
      {srcs.map((src, i) => {
        // Los clips no se usan de fondo: sigue el de la foto anterior (o solo la viñeta)
        if (i < actual - 1 || i > actual || esVideo(src)) return null;
        const op = i === 0 ? interpolate(t, [0, 0.5], [0, 1], CON_FRENO) : interpolate(t, [inicios[i], inicios[i] + 0.6], [0, 1], CON_FRENO);
        return (
          <Img
            key={src + i}
            src={staticFile(src)}
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: 270,
              height: 480,
              objectFit: 'cover',
              filter: 'blur(9px) brightness(0.5) saturate(1.25)',
              transform: `translate(-50%, -50%) scale(${(4.5 + 0.15 * Math.min(1, t / 12)).toFixed(4)})`,
              opacity: op * 0.75,
            }}
          />
        );
      })}
      {/* Viñeta para que el titular y los subtítulos sigan mandando */}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 90% 70% at 50% 45%, rgba(10,8,22,0.12) 0%, rgba(10,8,22,0.7) 100%)' }} />
    </AbsoluteFill>
  );
};

/** Lo que necesita el fondo de profundidad de un visual de fotos. */
export const fondoDeFotos = (v: VisualImagen, ms: number[]) => ({ srcs: v.imagenes.map((im) => im.src), inicios: iniciosFotos(v, ms) });

/** Encuadre de una foto en el segundo `local` desde que entró: Ken Burns hacia su punto de interés, o recorrido si es una captura alta. */
const encuadreEn = (im: ImagenVisual, panel: { ancho: number; alto: number }, local: number, dur: number) => {
  const m = im.medidas!;
  const alta = m.alto / m.ancho > (panel.alto / panel.ancho) * 1.25;
  if (alta && !im.foco) return encuadrarFoto(m, panel, 50, recorridoVertical(local, dur), 1.02);
  const f = im.foco;
  const kenBurns = 1 + 0.09 * easeInOut(Math.min(1, local / Math.max(3, dur)));
  const zoomFoco = f ? 1 + ((f.zoom ?? 1.6) - 1) * easeInOut(interpolate(local, [0.55, 1.4], [0, 1], fijar)) : 1;
  // En los clips, `x` elige qué lado del video se conserva al recortar
  return encuadrarFoto(m, panel, f?.x ?? im.x ?? 50, f?.y ?? (esVideo(im.src) ? 50 : 38), kenBurns * zoomFoco);
};

/**
 * Foto o captura como protagonista: panel del tamaño justo de la imagen (sin franjas vacías), recorte
 * inteligente hacia su punto de interés, cámara que se acerca despacio (o recorre una captura alta de arriba
 * abajo), leve giro en 3D para dar profundidad, y el rótulo fuera de la foto para no taparla.
 * Entre fotos alterna dos cortes: empuje lateral y zoom a través. Cada foto o clip entra con su propio efecto
 * (obturador, franjas, enfoque, revelado; los clips se encienden como pantalla), ver efectosMedio.tsx.
 */
export const FotoProtagonista: React.FC<{
  v: VisualImagen;
  ms: number[];
  c: Ctx;
  acento: string;
  ancho: number;
  alto: number;
  duracionSeg: number;
}> = ({ v, ms, c, acento, ancho, alto, duracionSeg }) => {
  const n = v.imagenes.length;
  const inicios = iniciosFotos(v, ms);
  const actual = ultimo(inicios, c.t);
  const conRotulo = v.imagenes.some((im) => im.texto);
  const RESERVA = conRotulo ? 190 : 0;
  // Los clips (demos de pantalla) se ven completos: su panel tiene la proporción exacta del video
  const altoPanel = altoPanelFoto(v.imagenes[0].medidas, ancho, alto - RESERVA - 28, esVideo(v.imagenes[0].src) ? 1 : undefined);
  const panel = { ancho, alto: altoPanel };
  const arriba = Math.max(0, Math.round((alto - altoPanel - (conRotulo ? 28 + RESERVA : 0)) * 0.35));
  const s0 = entrada(c, 0.02, 120);
  const giroY = interpolate(c.t, [0, duracionSeg], [-3.5, 2.5], fijar);
  const tLogo = v.logo?.clave ? ms[n - 1] : 0.3;
  // Efecto de entrada de cada foto o clip: varía entre fotos y entre videos, sin azar
  const semilla = semillaDe(v.imagenes[0].src);
  const efectos: EfectoEntrada[] = v.imagenes.map((im, i) => efectoDeMedio(semilla, i, esVideo(im.src)));

  return (
    <div style={{ position: 'relative', width: ancho, height: alto }}>
      <div
        style={{
          position: 'absolute',
          top: arriba,
          left: 0,
          width: ancho,
          height: altoPanel,
          perspective: 1800,
        }}
      >
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            borderRadius: 30,
            overflow: 'hidden',
            background: EDITOR,
            border: '1.5px solid rgba(244,241,255,0.16)',
            borderTop: `2px solid ${acento}AA`,
            boxShadow: `0 44px 90px rgba(0,0,0,0.62), 0 12px 28px rgba(0,0,0,0.45), 0 0 60px ${acento}26`,
            opacity: Math.min(1, s0 * 1.5),
            transform: `translateY(${((1 - s0) * 90).toFixed(1)}px) rotateX(${((1 - s0) * 16 + 1.5).toFixed(2)}deg) rotateY(${giroY.toFixed(2)}deg) scale(${(0.92 + 0.08 * s0).toFixed(4)})`,
            transformOrigin: '50% 60%',
          }}
        >
          {v.imagenes.map((im, i) => {
            const desde = inicios[i];
            if (c.t < desde - 0.05) return null;
            // Ya tapada del todo por la siguiente
            if (i < actual && c.t > inicios[i + 1] + 0.8) return null;
            const hasta = i + 1 < n ? inicios[i + 1] : duracionSeg;
            const local = Math.max(0, c.t - desde);
            const enc = encuadreEn(im, panel, local, hasta - desde);
            const pEntra = i === 0 ? 1 : entrada(c, desde, 120);
            const pSale = i + 1 < n ? entrada(c, inicios[i + 1], 120) : 0;
            // Cortes alternos: la 2ª foto empuja de lado, la 3ª entra con zoom a través, y así
            const empuje = i % 2 === 1;
            const empujeSiguiente = (i + 1) % 2 === 1;
            const tx = (empuje ? (1 - pEntra) * ancho : 0) - (empujeSiguiente ? pSale * ancho * 0.3 : 0);
            const escala = (empuje ? 1 : 1.12 - 0.12 * pEntra) * (empujeSiguiente ? 1 : 1 + 0.15 * pSale);
            const opacidad = (empuje ? 1 : Math.min(1, pEntra * 1.4)) * (empujeSiguiente ? 1 : 1 - pSale);
            const efecto = efectos[i];
            const pEfecto = interpolate(local, [0, efecto === 'franjas' ? 0.75 : 0.6], [0, 1], fijar);
            const video = esVideo(im.src);
            const f = im.foco;
            const pFoco = f ? interpolate(local, [0.7, 1.3], [0, 1], CON_VAIVEN) : 0;
            const px = f ? enc.x + (f.x / 100) * enc.ancho : 0;
            const py = f ? enc.y + (f.y / 100) * enc.alto : 0;
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  inset: 0,
                  overflow: 'hidden',
                  opacity: opacidad,
                  transform: `translateX(${tx.toFixed(1)}px) scale(${escala.toFixed(4)})`,
                  filter: empujeSiguiente && pSale > 0 ? `brightness(${(1 - 0.5 * pSale).toFixed(3)})` : undefined,
                  boxShadow: empuje && pEntra < 1 ? '-30px 0 60px rgba(0,0,0,0.6)' : undefined,
                }}
              >
                <div style={{ position: 'absolute', inset: 0, ...estiloEfecto(efecto, pEfecto, ancho, altoPanel) }}>
                  {video ? (
                    <Sequence from={Math.max(0, Math.round(desde * c.fps))} layout="none">
                      <OffthreadVideo
                        src={staticFile(im.src)}
                        startFrom={Math.max(0, Math.round((im.desdeSeg ?? 0) * c.fps))}
                        playbackRate={im.velocidad ?? 1}
                        muted
                        style={{ position: 'absolute', left: enc.x, top: enc.y, width: enc.ancho, height: enc.alto, maxWidth: 'none' }}
                      />
                    </Sequence>
                  ) : (
                    <Img
                      src={staticFile(im.src)}
                      style={{ position: 'absolute', left: enc.x, top: enc.y, width: enc.ancho, height: enc.alto, maxWidth: 'none' }}
                    />
                  )}
                </div>
                {capaEfecto(efecto, pEfecto, acento, ancho, altoPanel)}
                {video && (
                  <div
                    style={{
                      position: 'absolute',
                      top: 18,
                      left: 20,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '6px 14px 6px 10px',
                      borderRadius: 999,
                      background: 'rgba(14, 12, 30, 0.82)',
                      border: `1.5px solid ${acento}66`,
                      fontFamily: MONO,
                      fontWeight: 700,
                      fontSize: 19,
                      letterSpacing: '0.06em',
                      color: TINTA,
                      opacity: interpolate(local, [0.4, 0.8], [0, 1], CON_FRENO),
                    }}
                  >
                    <MicroLottie tipo="pulse" size={20} loop />
                    <span>{im.insignia ?? 'DEMO REAL'}</span>
                  </div>
                )}
                {f && pFoco > 0.02 && (
                  <>
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background: `radial-gradient(circle 200px at ${px.toFixed(0)}px ${py.toFixed(0)}px, transparent 45%, rgba(8,6,20,${(0.6 * pFoco).toFixed(3)}) 100%)`,
                      }}
                    />
                    <AnotacionMano
                      forma="caja"
                      ancho={250}
                      alto={150}
                      color={acento}
                      progreso={(local - 0.9) / 0.5}
                      grosor={4}
                      semilla={i + 41}
                      style={{ position: 'absolute', left: Math.max(10, Math.min(ancho - 260, px - 125)), top: Math.max(10, Math.min(altoPanel - 160, py - 75)) }}
                    />
                    {f.etiqueta && (
                      <div
                        style={{
                          position: 'absolute',
                          left: Math.max(20, Math.min(ancho - 300, px - 110)),
                          top: Math.max(16, py - 132),
                          background: 'rgba(14, 12, 30, 0.9)',
                          border: `1.5px solid ${acento}88`,
                          borderRadius: 999,
                          padding: '6px 18px',
                          fontFamily: MONO,
                          fontWeight: 700,
                          fontSize: 24,
                          color: acento,
                          whiteSpace: 'nowrap',
                          opacity: pFoco,
                        }}
                      >
                        {f.etiqueta}
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
          {/* Reflejo de cristal que cruza despacio y viñeta suave */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: `linear-gradient(115deg, transparent ${(20 + c.t * 3) % 120 - 20}%, rgba(255,255,255,0.07) ${(30 + c.t * 3) % 120 - 20}%, transparent ${(42 + c.t * 3) % 120 - 20}%)`,
              pointerEvents: 'none',
            }}
          />
          <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 45%, transparent 60%, rgba(8,6,20,0.42) 100%)', pointerEvents: 'none' }} />
          {/* Puntos de avance cuando hay varias fotos */}
          {n > 1 && (
            <div style={{ position: 'absolute', right: 22, bottom: 20, display: 'flex', gap: 8 }}>
              {v.imagenes.map((_, i) => (
                <div
                  key={i}
                  style={{
                    width: i === actual ? 30 : 10,
                    height: 10,
                    borderRadius: 5,
                    background: i <= actual ? acento : 'rgba(244,241,255,0.35)',
                    boxShadow: i === actual ? `0 0 10px ${acento}` : 'none',
                  }}
                />
              ))}
            </div>
          )}
          {v.logo &&
            (() => {
              const s = entrada(c, tLogo, 170);
              if (s <= 0) return null;
              return (
                <div
                  style={{
                    position: 'absolute',
                    right: 22,
                    top: 22,
                    width: 108,
                    height: 108,
                    borderRadius: 26,
                    background: 'rgba(14, 12, 30, 0.86)',
                    border: `1.5px solid ${acento}88`,
                    boxShadow: `0 16px 36px rgba(0,0,0,0.6), 0 0 28px ${acento}44`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 14,
                    boxSizing: 'border-box',
                    opacity: Math.min(1, s * 1.6),
                    transform: `scale(${(0.8 + 0.2 * s).toFixed(4)}) translateY(${((1 - s) * -18).toFixed(1)}px)`,
                  }}
                >
                  <Img src={staticFile(v.logo.src)} style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: 14 }} />
                </div>
              );
            })()}
        </div>
      </div>
      {/* Rótulo de la foto actual, fuera de ella: se revela de izquierda a derecha cuando cambia la foto */}
      {conRotulo &&
        (() => {
          const im = v.imagenes[actual];
          if (!im?.texto) return null;
          const desde = inicios[actual] + (actual === 0 ? 0.35 : 0.25);
          const revela = interpolate(c.t, [desde, desde + 0.5], [0, 100], { ...fijar, easing: (x) => 1 - (1 - x) ** 3 });
          return (
            <div
              key={`rotulo-${actual}`}
              style={{ position: 'absolute', left: 6, right: 0, top: arriba + altoPanel + 30, display: 'flex', gap: 20, alignItems: 'stretch' }}
            >
              <div style={{ width: 8, borderRadius: 4, background: acento, boxShadow: `0 0 16px ${acento}99`, transform: `scaleY(${revela / 100})`, transformOrigin: 'top' }} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, clipPath: `inset(0 ${100 - revela}% 0 0)` }}>
                <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 60, lineHeight: 1.0, letterSpacing: '-0.03em', color: TINTA, textWrap: 'balance' }}>{im.texto}</div>
                {im.detalle && <div style={{ fontFamily: TEXTO, fontWeight: 600, fontSize: 34, lineHeight: 1.22, color: TENUE }}>{im.detalle}</div>}
              </div>
            </div>
          );
        })()}
    </div>
  );
};

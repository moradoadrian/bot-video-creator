/**
 * Gala de premios: cada toma (foto o clip oficial de un juego) llena la pantalla de lado a lado,
 * con su categoría en dorado y el ganador en grande. Con `conteo`, una fila de estatuillas se va encendiendo.
 */
import React from 'react';
import { AbsoluteFill, Img, OffthreadVideo, Sequence, interpolate, random, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { clavesDe, momentosClave } from '../momentos';
import { TEXTO, TITULO } from '../temaCodigo';
import { Palabra, Visual } from '../types';
import { Ctx, entrada, fijar, ultimo } from './visualComun';
import { CON_FRENO, CON_VAIVEN } from '../curvas';

export const ORO = '#F5C86A';
const NEGRO = '#0A0812';
const ES_VIDEO = /\.(mp4|webm|mov)$/i;
/** La banda de imagen: todo el ancho y 960 px de alto, la proporción de los clips. */
const BANDA = { arriba: 330, alto: 960 };
const COPA =
  'M13 5h22v4h7v5c0 6-4 10-9 10.5c-1.6 2.8-3.8 4.7-6.500 5.300V36h5v3h3v4H13.500v-4h3v-3h5v-6.200c-2.700-.6-4.900-2.500-6.500-5.300C10 24 6 20 6 14V9h7zM13 13h-3v1c0 3.200 1.400 5.600 3.800 6.500C13.200 18.500 13 16 13 13zm22 0c0 3-.2 5.500-.8 7.500C36.600 19.600 38 17.200 38 14v-1z';

const Trofeo: React.FC<{ tam: number; color: string; brilla?: boolean }> = ({ tam, color, brilla }) => (
  <svg width={tam} height={tam} viewBox="0 0 48 48" style={{ display: 'block', filter: brilla ? `drop-shadow(0 0 7px ${ORO}AA)` : undefined }}>
    <path d={COPA} fill={color} fillRule="evenodd" />
  </svg>
);

type Props = {
  visual: Extract<Visual, { tipo: 'gala' }>;
  narracion: string;
  duracionSeg: number;
  palabras?: Palabra[];
  /** En el gancho la imagen llena toda la pantalla y el título va encima. */
  completo?: boolean;
};

export const Gala: React.FC<Props> = ({ visual, narracion, duracionSeg, palabras, completo }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const c: Ctx = { frame, fps, t };
  const inicios = [0, ...momentosClave(clavesDe(visual), narracion, duracionSeg, palabras).map((m) => Math.max(0.05, m.t - 0.15))];
  const actual = Math.max(0, ultimo(inicios, t));
  const toma = visual.tomas[actual];
  const s = entrada(c, inicios[actual] + 0.08, 170);
  const local = t - inicios[actual];
  const top = completo ? 330 : BANDA.arriba;
  const alto = completo ? 1250 : BANDA.alto;
  const tam = toma.ganador.length <= 10 ? 116 : toma.ganador.length <= 19 ? 88 : 72;

  return (
    <div style={{ position: 'absolute', left: -90, top: -90, width: 1260, height: 2100, background: NEGRO, overflow: 'hidden' }}>
      {/* Luz dorada de escenario detrás de todo */}
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 60% 26% at 50% 10%, ${ORO}33 0%, transparent 70%), radial-gradient(ellipse 75% 24% at 50% 84%, ${ORO}22 0%, transparent 70%)` }} />
      <div style={{ position: 'absolute', left: 90, top: 90, width: 1080, height: 1920 }}>
        {visual.tomas.map((im, i) => {
          const desde = inicios[i];
          const hasta = inicios[i + 1] ?? Infinity;
          if (t < desde - 0.03 || t > hasta + 0.4) return null;
          const p = i === 0 ? 1 : interpolate(t, [desde, desde + 0.13], [0, 1], CON_FRENO);
          const dt = Math.max(0, t - desde);
          const lado = i % 2 ? -1 : 1;
          const video = ES_VIDEO.test(im.src);
          // Acercamiento lento; al entrar, un empujón corto que se frena
          const zoom = (video ? 1.02 : 1.1) + Math.min(0.12, dt * (video ? 0.006 : 0.02)) + (1 - p) ** 2 * 0.14;
          const estilo: React.CSSProperties = {
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: `${im.x ?? 50}% 50%`,
            transform: `translateX(${video ? 0 : lado * (Math.min(6, dt) * 7 - 18)}px) scale(${zoom})`,
          };
          const mascara = completo ? 'linear-gradient(180deg, transparent 0%, #000 22%, #000 70%, transparent 100%)' : 'linear-gradient(180deg, transparent 0%, #000 13%, #000 70%, transparent 100%)';
          return (
            <div key={i} style={{ position: 'absolute', left: -30, width: 1140, top, height: alto, overflow: 'hidden', opacity: p, WebkitMaskImage: mascara, maskImage: mascara }}>
              {video ? (
                <Sequence from={Math.round(desde * fps)} layout="none">
                  <OffthreadVideo src={staticFile(im.src)} muted startFrom={Math.round((im.desdeSeg ?? 0) * fps)} playbackRate={im.velocidad ?? 1} style={estilo} />
                </Sequence>
              ) : (
                <Img src={staticFile(im.src)} style={estilo} />
              )}
            </div>
          );
        })}
        {completo && (
          <div
            style={{
              position: 'absolute',
              left: -90,
              top: -90,
              width: 1260,
              height: 2100,
              background: `linear-gradient(180deg, ${NEGRO}F2 0%, ${NEGRO}90 24%, ${NEGRO}10 36%, transparent 50%, ${NEGRO}B0 64%, ${NEGRO}F5 80%)`,
            }}
          />
        )}
        {/* Destello de luz que barre la pantalla en cada premio */}
        {local < 0.75 && actual > 0 && (
          <div
            style={{
              position: 'absolute',
              top: top - 100,
              height: alto + 200,
              left: interpolate(local, [0, 0.75], [-500, 1300], CON_VAIVEN),
              width: 340,
              transform: 'rotate(14deg)',
              background: `linear-gradient(90deg, transparent, ${ORO}55, #FFFFFF66, ${ORO}55, transparent)`,
              mixBlendMode: 'screen',
              opacity: interpolate(local, [0, 0.2, 0.75], [0, 1, 0], fijar),
            }}
          />
        )}
        {/* Polvo dorado que sube despacio */}
        {Array.from({ length: 26 }, (_, i) => {
          const r = (k: string) => random(`oro-${i}-${k}`);
          const y = 1500 - ((r('y') * 1400 + t * (26 + r('v') * 50)) % 1400);
          const d = 3 + r('t') * 6;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: r('x') * 1080 + Math.sin(t * 0.8 + i) * 16,
                top: y,
                width: d,
                height: d,
                borderRadius: '50%',
                background: ORO,
                opacity: (0.18 + 0.4 * r('o')) * (0.6 + 0.4 * Math.sin(t * 3 + i * 2)),
                boxShadow: `0 0 10px ${ORO}`,
              }}
            />
          );
        })}
        {/* Estatuillas ganadas */}
        {toma.conteo && (
          <div style={{ position: 'absolute', left: 70, top: 385, display: 'flex', gap: 10, padding: '12px 20px', borderRadius: 999, background: 'rgba(10,8,18,0.78)', border: `1.5px solid ${ORO}66` }}>
            {Array.from({ length: toma.conteo.total }, (_, i) => {
              const van = toma.conteo!.van;
              return (
                <div key={i} style={{ transform: i === van - 1 ? `scale(${0.4 + 0.6 * s + Math.max(0, 0.35 - local)})` : undefined }}>
                  <Trofeo tam={58} color={i < van ? ORO : 'rgba(255,255,255,0.22)'} brilla={i < van} />
                </div>
              );
            })}
          </div>
        )}
        {/* Rótulo: categoría en dorado y ganador */}
        <div style={{ position: 'absolute', left: 70, right: 150, bottom: 1920 - 1300, opacity: Math.min(1, s * 1.5), transform: `translateY(${(1 - s) * 40}px)` }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 14,
              padding: '10px 26px 10px 18px',
              borderRadius: 999,
              background: `linear-gradient(100deg, #FFE9AE, ${ORO} 55%, #D39A3F)`,
              boxShadow: `0 10px 34px rgba(0,0,0,0.6), 0 0 30px ${ORO}55`,
            }}
          >
            <Trofeo tam={36} color="#2A1B05" />
            <span style={{ fontFamily: TEXTO, fontWeight: 800, fontSize: 34, letterSpacing: '0.03em', color: '#2A1B05', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>{toma.categoria}</span>
          </div>
          <div
            style={{
              marginTop: 14,
              fontFamily: TITULO,
              fontWeight: 800,
              fontSize: tam,
              lineHeight: 1,
              letterSpacing: '-0.02em',
              color: '#FFFFFF',
              textWrap: 'balance',
              textShadow: '0 4px 12px rgba(0,0,0,0.9), 0 0 50px rgba(0,0,0,0.8)',
            }}
          >
            {toma.ganador}
          </div>
          <div style={{ marginTop: 16, height: 5, width: 420 * Math.min(1, s), borderRadius: 3, background: `linear-gradient(90deg, ${ORO}, transparent)` }} />
        </div>
      </div>
    </div>
  );
};

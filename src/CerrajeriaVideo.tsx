import '@fontsource/bricolage-grotesque/800.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/700.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { FPS, framesPorBloque } from './FiestaVideo';
import { momentosClave, tiemposFrase } from './momentos';
import { agruparParaLeer, indiceActual } from './subtitulos';
import { CerrajeriaProps, EscenaCerrajeria, Palabra, VisualCerrajeria } from './types';

const FONDO = '#090C12';
const SUPERFICIE = 'rgba(17, 22, 33, 0.86)';
const LATON = '#E6B34B';
const LATON_CLARO = '#F9E096';
const COBRE = '#D97757';
const CIAN = '#38BDF8';
const VERDE = '#7FD1B9';
const ROJO = '#FF6B7A';
const TINTA = '#F4F6FA';
const TENUE = '#94A3B8';

const TITULO = '"Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
const TEXTO = '"Plus Jakarta Sans", sans-serif';
const MONO = '"JetBrains Mono", monospace';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (x: number) => 1 - (1 - clamp01(x)) ** 3;
const easeInOut = (x: number) => {
  const t = clamp01(x);
  return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
};

/** Fondo de taller técnico de precisión: cuadrícula milimétrica + engranaje girando suave + luz cenital de latón. */
const FondoTaller: React.FC<{ acento: string }> = ({ acento }) => {
  const frame = useCurrentFrame();
  const rot1 = frame * 0.14;
  const rot2 = -frame * 0.22;

  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse 90% 52% at 50% 0%, #191D2B 0%, ${FONDO} 60%, #05070B 100%)`, overflow: 'hidden' }}>
      <AbsoluteFill
        style={{
          background: `
            radial-gradient(ellipse 68% 45% at 18% 22%, ${acento}1D 0%, transparent 65%),
            radial-gradient(ellipse 65% 45% at 86% 76%, ${CIAN}14 0%, transparent 68%)
          `,
        }}
      />
      {/* Cuadrícula de plano técnico */}
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, opacity: 0.16 }}>
        <defs>
          <pattern id="grid-small" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#64748B" strokeWidth="0.7" />
          </pattern>
          <pattern id="grid-big" width="200" height="200" patternUnits="userSpaceOnUse">
            <rect width="200" height="200" fill="url(#grid-small)" />
            <path d="M 200 0 L 0 0 0 200" fill="none" stroke="#94A3B8" strokeWidth="1.2" />
          </pattern>
        </defs>
        <rect width="1080" height="1920" fill="url(#grid-big)" />
      </svg>

      {/* Engranajes de precisión en marca de agua */}
      <svg
        width={420}
        height={420}
        viewBox="-120 -120 240 240"
        style={{ position: 'absolute', top: -85, right: -95, opacity: 0.08, transform: `rotate(${rot1}deg)` }}
      >
        <g fill="none" stroke={LATON} strokeWidth={4}>
          <circle r={72} />
          <circle r={42} strokeDasharray="8 6" />
          <circle r={18} />
          {Array.from({ length: 12 }).map((_, i) => (
            <rect key={i} x={-9} y={-96} width={18} height={22} rx={3} transform={`rotate(${i * 30})`} fill={LATON} fillOpacity={0.35} />
          ))}
        </g>
      </svg>
      <svg
        width={300}
        height={300}
        viewBox="-120 -120 240 240"
        style={{ position: 'absolute', bottom: 160, left: -110, opacity: 0.06, transform: `rotate(${rot2}deg)` }}
      >
        <g fill="none" stroke={CIAN} strokeWidth={4}>
          <circle r={66} />
          <circle r={26} />
          {Array.from({ length: 10 }).map((_, i) => (
            <rect key={i} x={-8} y={-88} width={16} height={20} rx={3} transform={`rotate(${i * 36})`} fill={CIAN} fillOpacity={0.3} />
          ))}
        </g>
      </svg>
    </AbsoluteFill>
  );
};

/** Dibuja un resorte helicoidal dinámico entre yTop y yBot. */
const resortePath = (cx: number, yTop: number, yBot: number, ancho = 18, vueltas = 6): string => {
  const alto = Math.max(14, yBot - yTop);
  const paso = alto / (vueltas * 2);
  let d = `M ${cx} ${yTop}`;
  for (let i = 0; i < vueltas * 2; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    const x = cx + dir * ancho;
    const y = yTop + paso * (i + 0.5);
    d += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  d += ` L ${cx} ${yBot.toFixed(1)}`;
  return d;
};

/**
 * Corte transversal animado de un cilindro de 5 pines:
 * - reposo: bloqueado con pines cruzando la línea de corte y leve intento de giro.
 * - llave: llave de latón entra desde la derecha, levanta cada pin hasta la línea de corte y gira el rotor 90°.
 * - maestra: pines divididos en 3 piezas con lenteja maestra (wafer), alternando llave de usuario y llave maestra.
 */
const CilindroAnimado: React.FC<{
  v: Extract<VisualCerrajeria, { tipo: 'cilindro' }>;
  t: number;
  dur: number;
  tAccion: number;
}> = ({ v, t, dur, tAccion }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const alturas = v.alturas ?? [0.68, 0.36, 0.78, 0.44, 0.62];
  const alturasMaestra = alturas.map((h, i) => Math.max(0.24, h - (i % 2 === 0 ? 0.18 : 0.14)));

  const W = 940;
  const H = 640;
  const cuerpoX = 64;
  const cuerpoW = 630;
  const shearY = 312;
  const plugH = 148;
  const chamberTop = 104;
  const keyBottomY = shearY + 102;
  const pinW = 44;
  const pinSpacing = 106;
  const firstPinX = cuerpoX + 98;

  // Progreso de entrada de llave y rotación del rotor
  const pEntra = spring({ frame, fps, config: { damping: 18, stiffness: 120 } });
  const tInicioAccion = Math.max(0.7, Math.min(dur * 0.48, tAccion));
  const pLlave = v.fase === 'llave' ? easeInOut((t - tInicioAccion) / 2.2) : 0;
  const pGiro = v.fase === 'llave' ? easeOut((t - (tInicioAccion + 2.35)) / 1.1) : 0;

  // En fase maestra: primera mitad llave de usuario, segunda mitad llave maestra
  const tCambioMaestra = Math.max(dur * 0.48, tInicioAccion + 1.8);
  const enLlaveMaestra = v.fase === 'maestra' && t >= tCambioMaestra;
  const pMaestra1 = v.fase === 'maestra' ? easeInOut((t - 0.6) / 1.6) * (1 - easeInOut((t - (tCambioMaestra - 0.7)) / 0.65)) : 0;
  const pMaestra2 = v.fase === 'maestra' ? easeInOut((t - tCambioMaestra) / 1.6) : 0;
  const pKeyInsert = v.fase === 'llave' ? pLlave : enLlaveMaestra ? pMaestra2 : pMaestra1;
  const activoAlineado =
    (v.fase === 'llave' && pLlave > 0.96) ||
    (v.fase === 'maestra' && (pMaestra1 > 0.95 || pMaestra2 > 0.95));

  // En reposo: leve vibración al intentar girar sin llave
  const intentoGiro = v.fase === 'reposo' ? Math.sin(t * 9) * (t % 2.4 < 0.7 ? 1 : 0) : 0;
  const rotacionRotor = v.fase === 'llave' ? pGiro * 90 : v.fase === 'maestra' && activoAlineado ? 90 * easeOut((enLlaveMaestra ? t - (tCambioMaestra + 1.65) : t - 2.25) / 0.7) : intentoGiro * 6;

  // Posición X de la punta de la llave (entra desde la derecha hacia la izquierda)
  const keyStartX = cuerpoX + cuerpoW + 250;
  const keySeatedX = cuerpoX + 44;
  const keyTipX = interpolate(pKeyInsert, [0, 1], [keyStartX, keySeatedX]);

  // Altura actual de cada pin según la posición de la llave
  const perfilLlaveActual = enLlaveMaestra ? alturasMaestra : alturas;

  const pinEstados = alturas.map((hBase, i) => {
    const px = firstPinX + i * pinSpacing;
    const keyPinH = Math.round(46 + hBase * 68); // 60–106 px
    const waferH = v.fase === 'maestra' ? Math.round((hBase - alturasMaestra[i]) * 115) : 0;
    const driverH = 74;

    // Elevación del pin cuando la llave pasa por debajo
    let lift = 0;
    if (pKeyInsert > 0.01) {
      const distDesdePunta = px - keyTipX;
      if (distDesdePunta > 0) {
        if (pKeyInsert > 0.97) {
          // Asentado en su corte exacto
          lift = enLlaveMaestra ? keyBottomY - (shearY + keyPinH - waferH) : keyBottomY - (shearY + keyPinH);
        } else {
          // Ondulación realista mientras los dientes pasan por debajo del pin
          const onda = Math.sin(distDesdePunta * 0.055 + i * 1.4) * 0.5 + 0.5;
          const objetivo = enLlaveMaestra ? keyBottomY - (shearY + keyPinH - waferH) : keyBottomY - (shearY + keyPinH);
          const ramp = clamp01(distDesdePunta / 42);
          lift = ramp * (objetivo * 0.72 + onda * 26);
        }
      }
    }
    const baseKeyBottom = keyBottomY - lift;
    const keyPinTop = baseKeyBottom - keyPinH;
    const waferTop = keyPinTop - waferH;
    const driverTop = waferTop - driverH;
    return { px, keyPinH, waferH, driverH, baseKeyBottom, keyPinTop, waferTop, driverTop };
  });

  // Forma poligonal de la llave con muescas reales
  const bladeLen = cuerpoW - 22;
  const keyPolygon = (() => {
    const topY = keyBottomY - 8;
    const botY = keyBottomY + 40;
    const pts: [number, number][] = [[keyTipX, topY + 14], [keyTipX + 20, topY]];
    perfilLlaveActual.forEach((h, i) => {
      const cutX = keyTipX + 54 + i * pinSpacing;
      const cutDepth = (1 - h) * 26;
      pts.push([cutX - 24, topY]);
      pts.push([cutX - 8, topY + cutDepth]);
      pts.push([cutX + 8, topY + cutDepth]);
      pts.push([cutX + 24, topY]);
    });
    const bowX = keyTipX + bladeLen;
    pts.push([bowX, topY], [bowX, botY], [keyTipX + 16, botY], [keyTipX, botY - 12]);
    return pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  })();

  const estadoTexto =
    v.fase === 'reposo'
      ? 'BLOQUEADO · CONTRAPINES EN TRABA'
      : v.fase === 'maestra'
        ? enLlaveMaestra
          ? activoAlineado
            ? 'LLAVE MAESTRA · CORTE SUPERIOR'
            : 'PROBANDO LLAVE MAESTRA…'
          : activoAlineado
            ? 'LLAVE USUARIO · CORTE INFERIOR'
            : 'PROBANDO LLAVE DE USUARIO…'
        : pGiro > 0.6
          ? 'DESBLOQUEADO · ROTOR LIBRE 90°'
          : activoAlineado
            ? 'LÍNEA DE CORTE ALINEADA'
            : 'DESLIZANDO LLAVE EN ROTOR…';

  const estadoColor = v.fase === 'reposo' ? ROJO : enLlaveMaestra ? CIAN : activoAlineado ? VERDE : LATON;

  return (
    <div
      style={{
        width: W,
        borderRadius: 30,
        background: SUPERFICIE,
        border: `1.5px solid ${activoAlineado ? `${estadoColor}88` : 'rgba(230,179,75,0.28)'}`,
        boxShadow: `0 26px 70px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.08)`,
        padding: '22px 24px 20px',
        boxSizing: 'border-box',
        transform: `translateY(${(1 - pEntra) * 26}px) scale(${0.96 + 0.04 * pEntra})`,
        opacity: clamp01(pEntra * 1.4),
      }}
    >
      {/* Cabecera técnica del plano */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 21, letterSpacing: '0.08em', color: TENUE }}>
          {v.etiqueta ?? 'CORTE TRANSVERSAL · CILINDRO 5 PINES'}
        </div>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            padding: '6px 14px',
            borderRadius: 999,
            background: `${estadoColor}1E`,
            border: `1.5px solid ${estadoColor}88`,
            fontFamily: MONO,
            fontWeight: 700,
            fontSize: 18,
            color: estadoColor,
          }}
        >
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: estadoColor, boxShadow: `0 0 12px ${estadoColor}` }} />
          {estadoTexto}
        </div>
      </div>

      <svg width={W - 48} height={H - 110} viewBox={`0 0 ${W - 48} 520`} style={{ display: 'block', overflow: 'visible' }}>
        <defs>
          <linearGradient id="brassBody" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3B3221" />
            <stop offset="50%" stopColor="#262118" />
            <stop offset="100%" stopColor="#1A1711" />
          </linearGradient>
          <linearGradient id="plugMetal" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2E3648" />
            <stop offset="100%" stopColor="#1A202D" />
          </linearGradient>
          <linearGradient id="driverPin" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#B88222" />
            <stop offset="45%" stopColor="#FCE49C" />
            <stop offset="100%" stopColor="#9A6B19" />
          </linearGradient>
          <linearGradient id="keyPin" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#64748B" />
            <stop offset="45%" stopColor="#E2E8F0" />
            <stop offset="100%" stopColor="#475569" />
          </linearGradient>
          <linearGradient id="waferPin" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#B45338" />
            <stop offset="50%" stopColor="#F49B7A" />
            <stop offset="100%" stopColor="#8C3B24" />
          </linearGradient>
          <linearGradient id="keyMetal" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={enLlaveMaestra ? '#7DD3FC' : '#FDE69E'} />
            <stop offset="55%" stopColor={enLlaveMaestra ? '#0EA5E9' : '#D99B29'} />
            <stop offset="100%" stopColor={enLlaveMaestra ? '#0369A1' : '#8A5D10'} />
          </linearGradient>
          <clipPath id="clipCylinderArea">
            <rect x={0} y={0} width={W - 48} height={520} />
          </clipPath>
        </defs>

        <g clipPath="url(#clipCylinderArea)">
          {/* Carcasa / Cuerpo superior del cilindro */}
          <rect x={cuerpoX} y={62} width={cuerpoW} height={shearY - 62} rx={16} fill="url(#brassBody)" stroke={`${LATON}66`} strokeWidth={2.5} />
          {/* Etiqueta técnica CUERPO (limpia sobre la carcasa, sin tocar P1/P2) */}
          <text x={cuerpoX + 4} y={46} fill={TENUE} fontFamily={MONO} fontSize={16} fontWeight={700} letterSpacing="1.5">
            CUERPO (ESTATOR)
          </text>

          {/* Rotor giratorio inferior */}
          <rect
            x={cuerpoX}
            y={shearY + 3}
            width={cuerpoW}
            height={plugH}
            rx={14}
            fill="url(#plugMetal)"
            stroke={activoAlineado ? `${estadoColor}AA` : `${CIAN}55`}
            strokeWidth={2.5}
            transform={`translate(0, ${(intentoGiro * 1.4).toFixed(1)})`}
          />
          <text x={cuerpoX + 18} y={shearY + plugH - 14} fill={TENUE} fontFamily={MONO} fontSize={16} fontWeight={700} letterSpacing="1.5">
            ROTOR (CILINDRO INTERNO)
          </text>

          {/* Cámaras de los 5 pines */}
          {pinEstados.map((p, i) => (
            <g key={i}>
              {/* Hueco de la cámara */}
              <rect x={p.px - pinW / 2 - 4} y={chamberTop} width={pinW + 8} height={keyBottomY - chamberTop + 6} rx={8} fill="#080A10" stroke="rgba(148,163,184,0.22)" strokeWidth={1.5} />
              {/* Resorte helicoidal */}
              <path d={resortePath(p.px, chamberTop + 6, p.driverTop - 2, 16, 5)} fill="none" stroke="#94A3B8" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
              {/* Contrapin (latón) */}
              <rect x={p.px - pinW / 2} y={p.driverTop} width={pinW} height={p.driverH} rx={6} fill="url(#driverPin)" stroke="#784E10" strokeWidth={1.5} />
              {/* Lenteja maestra (wafer) si aplica */}
              {p.waferH > 0 && (
                <rect x={p.px - pinW / 2} y={p.waferTop} width={pinW} height={p.waferH} rx={4} fill="url(#waferPin)" stroke="#7C2D12" strokeWidth={1.5} />
              )}
              {/* Pin llave (acero con punta cónica abajo) */}
              <path
                d={`M ${p.px - pinW / 2} ${p.keyPinTop} L ${p.px + pinW / 2} ${p.keyPinTop} L ${p.px + pinW / 2} ${p.baseKeyBottom - 10} L ${p.px + 6} ${p.baseKeyBottom} L ${p.px - 6} ${p.baseKeyBottom} L ${p.px - pinW / 2} ${p.baseKeyBottom - 10} Z`}
                fill="url(#keyPin)"
                stroke="#334155"
                strokeWidth={1.5}
              />
              {/* Número de recámara */}
              <text x={p.px} y={chamberTop - 12} textAnchor="middle" fill={TENUE} fontFamily={MONO} fontSize={15} fontWeight={700}>
                P{i + 1}
              </text>
            </g>
          ))}

          {/* Llave entrando al bocallave */}
          {pKeyInsert > 0.01 && (
            <g opacity={clamp01(pKeyInsert * 5)}>
              <polygon points={keyPolygon} fill="url(#keyMetal)" stroke={enLlaveMaestra ? '#E0F2FE' : '#FEF3C7'} strokeWidth={2} />
              {/* Cabeza de la llave */}
              <rect x={keyTipX + bladeLen - 4} y={keyBottomY - 38} width={116} height={112} rx={22} fill="url(#keyMetal)" stroke={enLlaveMaestra ? '#E0F2FE' : '#FEF3C7'} strokeWidth={2.5} />
              <circle cx={keyTipX + bladeLen + 74} cy={keyBottomY + 18} r={16} fill={FONDO} stroke={enLlaveMaestra ? '#7DD3FC' : '#FDE69E'} strokeWidth={2} />
              <text x={keyTipX + bladeLen + 30} y={keyBottomY + 24} textAnchor="middle" fill="#0B0D14" fontFamily={MONO} fontSize={17} fontWeight={800}>
                {enLlaveMaestra ? 'M' : 'U'}
              </text>
            </g>
          )}

          {/* LÍNEA DE CORTE (SHEAR LINE) */}
          <line
            x1={cuerpoX - 22}
            y1={shearY}
            x2={cuerpoX + cuerpoW + 24}
            y2={shearY}
            stroke={activoAlineado ? estadoColor : LATON}
            strokeWidth={activoAlineado ? 4.5 : 2.5}
            strokeDasharray={activoAlineado ? 'none' : '12 8'}
            opacity={activoAlineado ? 0.98 : 0.72}
          />
          {activoAlineado && (
            <line
              x1={cuerpoX - 22}
              y1={shearY}
              x2={cuerpoX + cuerpoW + 24}
              y2={shearY}
              stroke={estadoColor}
              strokeWidth={14}
              opacity={0.22}
            />
          )}
          <rect x={cuerpoX + cuerpoW - 196} y={shearY - 34} width={190} height={28} rx={7} fill="#090C12E0" stroke={`${activoAlineado ? estadoColor : LATON}88`} strokeWidth={1.2} />
          <text x={cuerpoX + cuerpoW - 101} y={shearY - 15} textAnchor="middle" fill={activoAlineado ? estadoColor : LATON_CLARO} fontFamily={MONO} fontSize={15} fontWeight={700}>
            LÍNEA DE CORTE
          </text>

          {/* Vista frontal del rotor (derecha arriba) libre de la cabeza de la llave */}
          <g transform={`translate(${cuerpoX + cuerpoW + 112}, 174)`}>
            <circle r={74} fill="#141926" stroke={`${LATON}66`} strokeWidth={3} />
            <circle r={56} fill="#0D111A" stroke={activoAlineado ? estadoColor : '#475569'} strokeWidth={3} />
            <g transform={`rotate(${rotacionRotor.toFixed(1)})`}>
              <circle r={42} fill="url(#plugMetal)" stroke={activoAlineado ? estadoColor : `${LATON}99`} strokeWidth={2.5} />
              {/* Bocallave */}
              <path d="M -7 -26 L 7 -26 L 7 -7 L 12 -2 L 7 4 L 7 26 L -7 26 L -7 9 L -12 4 L -7 -2 Z" fill="#05070B" stroke={LATON_CLARO} strokeWidth={1.5} />
            </g>
            <text y={98} textAnchor="middle" fill={TENUE} fontFamily={MONO} fontSize={14} fontWeight={700}>
              GIRO ROTOR
            </text>
            <text y={122} textAnchor="middle" fill={activoAlineado ? estadoColor : TINTA} fontFamily={MONO} fontSize={22} fontWeight={800}>
              {Math.round(rotacionRotor)}°
            </text>
          </g>

          {/* Leyenda de piezas abajo (espaciada limpiamente para 3 o 4 etiquetas) */}
          <g transform={`translate(${cuerpoX}, 500)`}>
            {[
              { c: LATON, t: 'Contrapin' },
              ...(v.fase === 'maestra' ? [{ c: COBRE, t: 'Lenteja maestra' }] : []),
              { c: '#CBD5E1', t: 'Pin llave' },
              { c: CIAN, t: 'Rotor giratorio' },
            ].map((item, idx, arr) => (
              <g key={idx} transform={`translate(${idx * Math.round(780 / arr.length)}, 0)`}>
                <rect x={0} y={-13} width={15} height={15} rx={4} fill={item.c} />
                <text x={22} y={0} fill={TENUE} fontFamily={TEXTO} fontSize={17} fontWeight={700}>
                  {item.t}
                </text>
              </g>
            ))}
          </g>
        </g>
      </svg>

      {v.nota && (
        <div
          style={{
            marginTop: 8,
            padding: '10px 18px',
            borderRadius: 14,
            background: 'rgba(230, 179, 75, 0.1)',
            border: `1.5px solid ${LATON}55`,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            fontFamily: TEXTO,
            fontSize: 22,
            fontWeight: 700,
            color: TINTA,
          }}
        >
          <span style={{ color: LATON, fontFamily: MONO, fontWeight: 800 }}>◆</span>
          <span>{v.nota}</span>
        </div>
      )}
    </div>
  );
};

/** Dibuja la silueta real de un pin estándar, carrete (spool) o aserrado (serrated). */
const DibujoPin: React.FC<{ tipo: 'estandar' | 'carrete' | 'aserrado'; activo: boolean; t: number }> = ({ tipo, activo, t }) => {
  const inclinacion = tipo === 'carrete' && activo ? Math.sin(t * 5) * 6 + 7 : 0;
  const salto = tipo === 'aserrado' && activo ? Math.sin(t * 14) * 2.5 : 0;
  const color = tipo === 'estandar' ? VERDE : tipo === 'carrete' ? LATON : COBRE;

  return (
    <svg width={132} height={156} viewBox="0 0 132 156" style={{ flexShrink: 0 }}>
      <defs>
        <linearGradient id={`pin-${tipo}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={tipo === 'estandar' ? '#475569' : tipo === 'carrete' ? '#9A6B19' : '#9A3412'} />
          <stop offset="50%" stopColor={tipo === 'estandar' ? '#E2E8F0' : tipo === 'carrete' ? '#FCE49C' : '#FDBA74'} />
          <stop offset="100%" stopColor={tipo === 'estandar' ? '#334155' : tipo === 'carrete' ? '#784E10' : '#7C2D12'} />
        </linearGradient>
      </defs>
      {/* Recámara */}
      <rect x={28} y={10} width={76} height={136} rx={12} fill="#080B11" stroke={`${color}55`} strokeWidth={2} />
      {/* Línea de corte */}
      <line x1={8} y1={84} x2={124} y2={84} stroke={color} strokeWidth={2.5} strokeDasharray="6 5" opacity={0.85} />
      {/* Silueta del pin */}
      <g transform={`translate(66, ${76 + salto}) rotate(${inclinacion})`}>
        {tipo === 'estandar' && <rect x={-22} y={-48} width={44} height={96} rx={7} fill={`url(#pin-${tipo})`} stroke="#CBD5E1" strokeWidth={1.5} />}
        {tipo === 'carrete' && (
          <path
            d="M -22 -48 L 22 -48 L 22 -24 L 10 -20 L 10 20 L 22 24 L 22 48 L -22 48 L -22 24 L -10 20 L -10 -20 L -22 -24 Z"
            fill={`url(#pin-${tipo})`}
            stroke="#FEF3C7"
            strokeWidth={1.5}
          />
        )}
        {tipo === 'aserrado' && (
          <path
            d="M -22 -48 L 22 -48 L 22 -34 L 15 -30 L 22 -26 L 22 -14 L 15 -10 L 22 -6 L 22 6 L 15 10 L 22 14 L 22 26 L 15 30 L 22 34 L 22 48 L -22 48 L -22 34 L -15 30 L -22 26 L -22 14 L -15 10 L -22 6 L -22 -6 L -15 -10 L -22 -14 L -22 -26 L -15 -30 L -22 -34 Z"
            fill={`url(#pin-${tipo})`}
            stroke="#FED7AA"
            strokeWidth={1.5}
          />
        )}
      </g>
    </svg>
  );
};

/** Anatomía comparativa de pines de seguridad (Estándar vs Carrete vs Aserrado). */
const PinesSeguridad: React.FC<{
  v: Extract<VisualCerrajeria, { tipo: 'pines' }>;
  t: number;
  ms: number[];
}> = ({ v, t, ms }) => {
  const { fps } = useVideoConfig();
  return (
    <div style={{ width: 940, display: 'flex', flexDirection: 'column', gap: 22 }}>
      {v.titulo && (
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 22, letterSpacing: '0.09em', color: LATON, textTransform: 'uppercase' }}>
          // {v.titulo}
        </div>
      )}
      {v.items.map((item, i) => {
        const tItem = ms[i] ?? i * 1.4;
        const p = spring({ frame: Math.max(0, Math.round((t - tItem) * fps)), fps, config: { damping: 16, stiffness: 150 } });
        const activo = t >= tItem;
        const color = item.tipoPin === 'estandar' ? VERDE : item.tipoPin === 'carrete' ? LATON : COBRE;
        const badge = item.tipoPin === 'estandar' ? 'BASE' : item.tipoPin === 'carrete' ? 'FALSO GIRO' : 'CLICS FALSOS';
        return (
          <div
            key={i}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 26,
              padding: '18px 26px',
              borderRadius: 26,
              background: SUPERFICIE,
              border: `2px solid ${activo ? `${color}99` : 'rgba(148,163,184,0.18)'}`,
              boxShadow: activo ? `0 20px 50px rgba(0,0,0,0.45), 0 0 36px ${color}24` : '0 14px 36px rgba(0,0,0,0.35)',
              transform: `translateX(${(1 - p) * 44}px) scale(${0.95 + 0.05 * p})`,
              opacity: clamp01(p * 1.5),
            }}
          >
            <DibujoPin tipo={item.tipoPin} activo={activo} t={t} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 8 }}>
                <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 38, color: TINTA }}>{item.nombre}</div>
                <span
                  style={{
                    fontFamily: MONO,
                    fontWeight: 700,
                    fontSize: 17,
                    color: '#090C12',
                    background: color,
                    padding: '5px 12px',
                    borderRadius: 999,
                    letterSpacing: '0.05em',
                  }}
                >
                  {badge}
                </span>
              </div>
              <div style={{ fontFamily: TEXTO, fontWeight: 600, fontSize: 27, lineHeight: 1.32, color: '#CBD5E1' }}>{item.efecto}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

/** Micro-metrología: calibrador animado midiendo tolerancias + contador de combinaciones. */
const ToleranciasMicro: React.FC<{
  v: Extract<VisualCerrajeria, { tipo: 'tolerancias' }>;
  t: number;
  tMedida: number;
  tComb: number;
}> = ({ v, t, tMedida, tComb }) => {
  const { fps } = useVideoConfig();
  const p = spring({ frame: Math.max(0, Math.round((t - Math.max(0, tMedida - 0.3)) * fps)), fps, config: { damping: 16, stiffness: 120 } });
  const pCierre = easeOut((t - tMedida) / 1.4);
  const pComb = v.combinaciones ? easeOut((t - tComb) / 1.5) : 0;
  const combActual = v.combinaciones ? Math.round(v.combinaciones.valor * pComb) : 0;

  return (
    <div style={{ width: 940, display: 'flex', flexDirection: 'column', gap: 26 }}>
      <div
        style={{
          borderRadius: 30,
          background: SUPERFICIE,
          border: `1.5px solid ${CIAN}66`,
          padding: '28px 32px',
          boxShadow: '0 24px 60px rgba(0,0,0,0.5)',
          transform: `scale(${0.95 + 0.05 * p})`,
          opacity: clamp01(p * 1.5),
        }}
      >
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 20, letterSpacing: '0.1em', color: CIAN, marginBottom: 14 }}>
          // {v.titulo ?? 'TOLERANCIA DE FABRICACIÓN'}
        </div>

        {/* Calibrador visual SVG */}
        <svg width={876} height={170} viewBox="0 0 876 170" style={{ display: 'block', marginBottom: 12 }}>
          <rect x={20} y={66} width={836} height={36} rx={8} fill="#141A28" stroke="#475569" strokeWidth={2} />
          {/* Marcas milimétricas */}
          {Array.from({ length: 41 }).map((_, i) => (
            <line key={i} x1={40 + i * 20} y1={66} x2={40 + i * 20} y2={i % 5 === 0 ? 86 : 77} stroke="#64748B" strokeWidth={i % 5 === 0 ? 2 : 1.2} />
          ))}
          {/* Mordaza fija izquierda */}
          <path d="M 280 28 L 326 28 L 326 140 L 298 140 L 280 112 Z" fill="#94A3B8" stroke="#E2E8F0" strokeWidth={2} />
          {/* Mordaza móvil derecha cerrando al objetivo */}
          <g transform={`translate(${interpolate(pCierre, [0, 1], [210, 0]).toFixed(1)}, 0)`}>
            <path d="M 412 28 L 458 28 L 458 112 L 440 140 L 412 140 Z" fill={LATON} stroke={LATON_CLARO} strokeWidth={2} />
          </g>
          {/* Zona medida con flechas */}
          <line x1={330} y1={132} x2={408} y2={132} stroke={CIAN} strokeWidth={3} />
          <text x={369} y={160} textAnchor="middle" fill={CIAN} fontFamily={MONO} fontSize={20} fontWeight={800}>
            {v.medida}
          </text>
          {/* Pantalla digital del calibrador */}
          <rect x={546} y={24} width={286} height={74} rx={14} fill="#070B12" stroke={`${CIAN}AA`} strokeWidth={2.5} />
          <text x={689} y={73} textAnchor="middle" fill={LATON_CLARO} fontFamily={MONO} fontSize={44} fontWeight={800}>
            {v.medida}
          </text>
        </svg>

        <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 38, color: TINTA, marginBottom: 8 }}>{v.subtitulo}</div>
        <div style={{ fontFamily: TEXTO, fontWeight: 600, fontSize: 27, color: '#CBD5E1', lineHeight: 1.32 }}>{v.comparacion}</div>
      </div>

      {v.combinaciones && (
        <div
          style={{
            borderRadius: 28,
            background: 'linear-gradient(135deg, rgba(230,179,75,0.16), rgba(17,22,33,0.92))',
            border: `2px solid ${LATON}88`,
            padding: '24px 32px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 24,
            opacity: clamp01(pComb * 2.2),
            transform: `translateY(${(1 - pComb) * 26}px)`,
          }}
        >
          <div>
            <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 19, color: LATON, letterSpacing: '0.08em', marginBottom: 6 }}>
              COMBINATORIA MECÁNICA
            </div>
            <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 34, color: TINTA }}>{v.combinaciones.etiqueta}</div>
          </div>
          <div style={{ fontFamily: MONO, fontWeight: 800, fontSize: 64, color: LATON_CLARO, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
            {combActual.toLocaleString('es-MX')}
            {v.combinaciones.sufijo ?? ''}
          </div>
        </div>
      )}
    </div>
  );
};

/** Línea de tiempo de ingeniería histórica de cerraduras. */
const HistoriaMecanica: React.FC<{
  v: Extract<VisualCerrajeria, { tipo: 'historia' }>;
  t: number;
  ms: number[];
}> = ({ v, t, ms }) => {
  const { fps } = useVideoConfig();
  return (
    <div style={{ width: 940, position: 'relative', paddingLeft: 48 }}>
      {v.titulo && (
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 22, letterSpacing: '0.09em', color: LATON, marginBottom: 22, marginLeft: -48 }}>
          // {v.titulo}
        </div>
      )}
      <div style={{ position: 'absolute', left: 16, top: v.titulo ? 64 : 16, bottom: 24, width: 4, borderRadius: 4, background: `linear-gradient(180deg, ${LATON}, ${CIAN})` }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
        {v.hitos.map((h, i) => {
          const tH = ms[i] ?? i * 1.4;
          const p = spring({ frame: Math.max(0, Math.round((t - tH) * fps)), fps, config: { damping: 16, stiffness: 150 } });
          const dest = v.destacar === i;
          const col = dest ? LATON : CIAN;
          return (
            <div
              key={i}
              style={{
                position: 'relative',
                padding: '20px 26px',
                borderRadius: 24,
                background: dest ? 'linear-gradient(135deg, rgba(230,179,75,0.16), rgba(17,22,33,0.9))' : SUPERFICIE,
                border: `2px solid ${t >= tH ? `${col}88` : 'rgba(148,163,184,0.2)'}`,
                transform: `translateX(${(1 - p) * 38}px)`,
                opacity: clamp01(p * 1.6),
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: -42,
                  top: '50%',
                  width: 22,
                  height: 22,
                  borderRadius: '50%',
                  transform: 'translateY(-50%)',
                  background: col,
                  boxShadow: `0 0 18px ${col}`,
                  border: `4px solid ${FONDO}`,
                }}
              />
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 16, marginBottom: 6 }}>
                <span style={{ fontFamily: MONO, fontWeight: 800, fontSize: 28, color: col }}>{h.fecha}</span>
                <span style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 34, color: TINTA }}>{h.titulo}</span>
              </div>
              <div style={{ fontFamily: TEXTO, fontWeight: 600, fontSize: 25, color: '#CBD5E1', lineHeight: 1.32 }}>{h.detalle}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** Tarjeta de dato curioso / cifra de ingeniería con medidor de latón. */
const DatoIngenieria: React.FC<{
  v: Extract<VisualCerrajeria, { tipo: 'dato' }>;
  t: number;
  tDato: number;
}> = ({ v, t, tDato }) => {
  const p = easeOut((t - Math.max(0, tDato - 0.3)) / 1.5);
  const actual = Math.round(v.valor * p);
  const radio = 136;
  const circ = 2 * Math.PI * radio;
  return (
    <div
      style={{
        width: 920,
        borderRadius: 32,
        background: SUPERFICIE,
        border: `2px solid ${LATON}77`,
        padding: '38px 36px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        boxShadow: '0 26px 70px rgba(0,0,0,0.55)',
      }}
    >
      <div style={{ position: 'relative', width: 320, height: 320, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}>
        <svg width={320} height={320} style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}>
          <circle cx={160} cy={160} r={radio} fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth={16} />
          <circle
            cx={160}
            cy={160}
            r={radio}
            fill="none"
            stroke={LATON}
            strokeWidth={16}
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={circ * (1 - p * 0.85)}
          />
        </svg>
        <div style={{ fontFamily: MONO, fontWeight: 800, fontSize: 66, color: LATON_CLARO, fontVariantNumeric: 'tabular-nums' }}>
          {v.prefijo ?? ''}
          {actual.toLocaleString('es-MX')}
          {v.sufijo ?? ''}
        </div>
      </div>
      <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 44, color: TINTA, marginBottom: 12 }}>{v.etiqueta}</div>
      <div style={{ fontFamily: TEXTO, fontWeight: 600, fontSize: 28, color: '#CBD5E1', lineHeight: 1.35, maxWidth: 780 }}>{v.detalle}</div>
      {v.notaTecnica && (
        <div style={{ marginTop: 18, fontFamily: MONO, fontWeight: 700, fontSize: 20, color: CIAN, background: `${CIAN}16`, padding: '8px 18px', borderRadius: 999 }}>
          {v.notaTecnica}
        </div>
      )}
    </div>
  );
};

/** Comparativa técnica Estándar vs Alta Seguridad. */
const ComparativaSeguridad: React.FC<{
  v: Extract<VisualCerrajeria, { tipo: 'comparativa' }>;
  t: number;
  ms: number[];
}> = ({ v, t, ms }) => {
  const { fps } = useVideoConfig();
  return (
    <div style={{ width: 940, display: 'flex', flexDirection: 'column', gap: 20 }}>
      {v.titulo && (
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 22, letterSpacing: '0.09em', color: LATON }}>
          // {v.titulo}
        </div>
      )}
      <div style={{ display: 'flex', gap: 22 }}>
        {v.lados.map((lado, i) => {
          const p = spring({ frame: Math.max(0, Math.round((t - (ms[i] ?? i * 1.4)) * fps)), fps, config: { damping: 16, stiffness: 140 } });
          const col = lado.nivel === 'avanzado' ? VERDE : COBRE;
          return (
            <div
              key={i}
              style={{
                flex: 1,
                borderRadius: 28,
                background: SUPERFICIE,
                border: `2px solid ${col}88`,
                padding: '26px 24px',
                transform: `translateY(${(1 - p) * 32}px)`,
                opacity: clamp01(p * 1.6),
              }}
            >
              <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 18, color: col, letterSpacing: '0.08em', marginBottom: 8 }}>
                {lado.nivel === 'avanzado' ? 'ALTA SEGURIDAD' : 'CILINDRO COMÚN'}
              </div>
              <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 36, color: TINTA, marginBottom: 6 }}>{lado.titulo}</div>
              <div style={{ fontFamily: TEXTO, fontWeight: 600, fontSize: 22, color: TENUE, marginBottom: 18 }}>{lado.subtitulo}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {lado.puntos.map((pt, k) => (
                  <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 12, fontFamily: TEXTO, fontWeight: 700, fontSize: 24, color: TINTA }}>
                    <span style={{ color: col, fontFamily: MONO }}>{lado.nivel === 'avanzado' ? '✔' : '▸'}</span>
                    <span>{pt}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** Subtítulos cinéticos palabra por palabra en la zona segura inferior. */
const SubtitulosCerrajeria: React.FC<{ texto: string; palabras?: Palabra[]; dur: number; t: number; acento: string }> = ({
  texto,
  palabras,
  dur,
  t,
  acento,
}) => {
  const lista: Palabra[] = palabras?.length
    ? palabras
    : (() => {
        const ws = texto.trim().split(/\s+/).filter(Boolean);
        const totalChars = ws.reduce((a, w) => a + w.length, 0) || 1;
        let acc = 0;
        return ws.map((w) => {
          const inicio = (acc / totalChars) * dur;
          acc += w.length;
          return { texto: w, inicio, fin: (acc / totalChars) * dur };
        });
      })();

  const grupos = agruparParaLeer(lista, 4, 26);
  if (!grupos.length) return null;
  const g = grupos[indiceActual(grupos, (x) => x[0].inicio, t)];
  if (!g) return null;
  const idxP = indiceActual(g, (p) => p.inicio, t);

  return (
    <div
      style={{
        position: 'absolute',
        left: 64,
        right: 124,
        bottom: 248,
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: '8px 14px',
        pointerEvents: 'none',
      }}
    >
      {g.map((p, i) => {
        const activa = i === idxP;
        return (
          <span
            key={i}
            style={{
              fontFamily: TITULO,
              fontWeight: 800,
              fontSize: 54,
              lineHeight: 1.15,
              color: activa ? '#090C12' : TINTA,
              background: activa ? acento : 'rgba(9,12,18,0.68)',
              padding: activa ? '4px 16px' : '4px 10px',
              borderRadius: 14,
              textShadow: activa ? 'none' : '0 4px 14px rgba(0,0,0,0.85)',
              transform: activa ? 'scale(1.06)' : 'scale(1)',
            }}
          >
            {p.texto}
          </span>
        );
      })}
    </div>
  );
};

/** Escena individual de Cerrajería Avanzada. */
const EscenaBloque: React.FC<{
  escena: EscenaCerrajeria;
  indice: number;
  total: number;
  dur: number;
  palabras?: Palabra[];
  etiquetaCanal: string;
  acento: string;
}> = ({ escena, indice, total, dur, palabras, etiquetaCanal, acento }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const pTit = spring({ frame, fps, config: { damping: 18, stiffness: 140 } });

  const v = escena.visual;
  const claves =
    v.tipo === 'cilindro'
      ? v.claveAccion ? [v.claveAccion] : []
      : v.tipo === 'pines'
        ? v.items.map((x) => x.clave ?? x.nombre)
        : v.tipo === 'historia'
          ? v.hitos.map((x) => x.clave ?? x.fecha)
          : v.tipo === 'tolerancias'
            ? [v.clave ?? v.medida, ...(v.combinaciones ? [v.combinaciones.clave ?? v.combinaciones.etiqueta] : [])]
            : v.tipo === 'dato'
              ? v.clave ? [v.clave] : []
              : v.lados.map((x) => x.clave ?? x.titulo);

  const ms = claves.length ? momentosClave(claves, escena.narracion, dur, palabras).map((m) => m.t) : [];
  const imp = escena.impacto ? tiemposFrase(escena.impacto.frase, escena.narracion, dur, palabras) : null;
  const enImpacto = imp && imp.length ? t >= imp[0] - 0.12 && t <= imp[imp.length - 1] + 0.75 : false;

  return (
    <AbsoluteFill>
      <FondoTaller acento={acento} />

      {/* Encabezado técnico */}
      <div
        style={{
          position: 'absolute',
          top: 112,
          left: 64,
          right: 64,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          opacity: clamp01(pTit * 1.5),
          transform: `translateY(${(1 - pTit) * -14}px)`,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            padding: '8px 18px',
            borderRadius: 999,
            background: 'rgba(17,22,33,0.9)',
            border: `1.5px solid ${acento}66`,
            fontFamily: MONO,
            fontWeight: 700,
            fontSize: 21,
            letterSpacing: '0.08em',
            color: acento,
          }}
        >
          <span style={{ width: 9, height: 9, borderRadius: '50%', background: acento }} />
          {(escena.etiqueta ?? etiquetaCanal).toUpperCase()}
        </div>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 22, color: TENUE }}>
          {String(indice + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
        </div>
      </div>

      {/* Título principal de la escena */}
      <div
        style={{
          position: 'absolute',
          top: 184,
          left: 64,
          right: 64,
          fontFamily: TITULO,
          fontWeight: 800,
          fontSize: 66,
          lineHeight: 1.08,
          color: TINTA,
          letterSpacing: '-0.02em',
          textShadow: '0 8px 28px rgba(0,0,0,0.65)',
          transform: `translateY(${(1 - pTit) * 18}px)`,
          opacity: clamp01(pTit * 1.6),
        }}
      >
        {escena.titulo}
      </div>

      {/* Escenario mecánico central */}
      <div
        style={{
          position: 'absolute',
          top: 348,
          left: 70,
          right: 70,
          bottom: 430,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          filter: enImpacto ? 'blur(12px) brightness(0.45)' : 'none',
          transform: enImpacto ? 'scale(0.96)' : 'scale(1)',
        }}
      >
        {v.tipo === 'cilindro' && <CilindroAnimado v={v} t={t} dur={dur} tAccion={ms[0] ?? dur * 0.25} />}
        {v.tipo === 'pines' && <PinesSeguridad v={v} t={t} ms={ms} />}
        {v.tipo === 'tolerancias' && <ToleranciasMicro v={v} t={t} tMedida={ms[0] ?? 0.8} tComb={ms[1] ?? dur * 0.52} />}
        {v.tipo === 'historia' && <HistoriaMecanica v={v} t={t} ms={ms} />}
        {v.tipo === 'dato' && <DatoIngenieria v={v} t={t} tDato={ms[0] ?? 0.6} />}
        {v.tipo === 'comparativa' && <ComparativaSeguridad v={v} t={t} ms={ms} />}
      </div>

      {/* Golpe de impacto editorial */}
      {escena.impacto && enImpacto && imp && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0 84px',
            pointerEvents: 'none',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '14px 22px', textAlign: 'center' }}>
            {escena.impacto.frase.split(/\s+/).map((w, k) => {
              const esRes = escena.impacto?.resaltar === w;
              const pW = spring({ frame: Math.max(0, Math.round((t - (imp[k] ?? imp[0])) * fps)), fps, config: { damping: 14, stiffness: 200 } });
              return (
                <span
                  key={k}
                  style={{
                    fontFamily: TITULO,
                    fontWeight: 800,
                    fontSize: 88,
                    lineHeight: 1.05,
                    color: esRes ? LATON_CLARO : TINTA,
                    textShadow: esRes ? `0 0 40px ${LATON}99, 0 10px 32px #000` : '0 10px 32px #000',
                    transform: `scale(${0.65 + 0.35 * pW})`,
                    opacity: clamp01(pW * 1.8),
                  }}
                >
                  {w}
                </span>
              );
            })}
          </div>
        </div>
      )}

      <SubtitulosCerrajeria texto={escena.narracion} palabras={palabras} dur={dur} t={t} acento={acento} />
    </AbsoluteFill>
  );
};

/** Pantalla de cierre con emblema de cerradura girando al abrirse. */
const CierreCerrajeria: React.FC<{ titulo: string; narracion: string; palabras?: Palabra[]; dur: number; handle: string; cta: string }> = ({
  titulo,
  narracion,
  palabras,
  dur,
  handle,
  cta,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const p = spring({ frame, fps, config: { damping: 16, stiffness: 130 } });
  const rot = easeOut(t / 1.4) * 90;

  return (
    <AbsoluteFill>
      <FondoTaller acento={LATON} />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '0 76px 140px',
          textAlign: 'center',
          transform: `scale(${0.92 + 0.08 * p})`,
          opacity: clamp01(p * 1.5),
        }}
      >
        <svg width={210} height={210} viewBox="-105 -105 210 210" style={{ marginBottom: 30 }}>
          <circle r={96} fill="rgba(230,179,75,0.12)" stroke={LATON} strokeWidth={4} />
          <circle r={72} fill="#111621" stroke={`${LATON}88`} strokeWidth={3} strokeDasharray="10 6" />
          <g transform={`rotate(${rot.toFixed(1)})`}>
            <circle r={50} fill="#1A2233" stroke={LATON_CLARO} strokeWidth={3} />
            <circle cy={-10} r={14} fill={LATON_CLARO} />
            <polygon points="-8,-2 8,-2 12,30 -12,30" fill={LATON_CLARO} />
          </g>
        </svg>

        <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 68, color: TINTA, lineHeight: 1.08, marginBottom: 22 }}>{titulo}</div>
        <div
          style={{
            padding: '14px 34px',
            borderRadius: 999,
            background: LATON,
            color: '#090C12',
            fontFamily: MONO,
            fontWeight: 800,
            fontSize: 32,
            letterSpacing: '0.04em',
            marginBottom: 14,
            boxShadow: `0 16px 40px ${LATON}44`,
          }}
        >
          {handle.trim() || '¡SÍGUENOS PARA MÁS!'}
        </div>
        <div style={{ fontFamily: TEXTO, fontWeight: 700, fontSize: 28, color: TENUE }}>{cta}</div>
      </div>

      <SubtitulosCerrajeria texto={narracion} palabras={palabras} dur={dur} t={t} acento={LATON} />
    </AbsoluteFill>
  );
};

export const CerrajeriaVideo: React.FC<CerrajeriaProps> = ({ guion, timing, marca }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const escenas: EscenaCerrajeria[] = [guion.gancho, ...guion.escenas];
  const framesBloques = framesPorBloque(timing.duraciones);
  const paleta = [LATON, CIAN, LATON, COBRE, VERDE, LATON];
  const etiquetaBase = guion.etiqueta ?? 'Cerrajería avanzada';
  const conSonidos = Boolean(marca.sonidos && timing.conAudio);

  let inicio = 0;
  const secuencia = framesBloques.map((durF, i) => {
    const item = { inicio, durF, i };
    inicio += durF;
    return item;
  });

  return (
    <AbsoluteFill style={{ background: FONDO }}>
      {secuencia.map(({ inicio: from, durF, i }) => {
        const esCierre = i === escenas.length;
        const audioSrc = timing.conAudio ? staticFile(`audio/${guion.slug}/bloque-${i}.mp3`) : undefined;
        const durSeg = durF / FPS;
        const palabras = timing.palabras?.[i];

        if (esCierre) {
          return (
            <Sequence key={i} from={from} durationInFrames={durF}>
              <CierreCerrajeria
                titulo={guion.cierre.titulo}
                narracion={guion.cierre.narracion}
                palabras={palabras}
                dur={durSeg}
                handle={marca.handle}
                cta={marca.ctaSecundario}
              />
              {audioSrc && <Audio src={audioSrc} />}
              {conSonidos && <Audio src={staticFile('sfx/pop.wav')} volume={0.32} />}
            </Sequence>
          );
        }

        const escena = escenas[i];
        const acento = paleta[i % paleta.length];

        return (
          <Sequence key={i} from={from} durationInFrames={durF}>
            <EscenaBloque
              escena={escena}
              indice={i}
              total={escenas.length}
              dur={durSeg}
              palabras={palabras}
              etiquetaCanal={etiquetaBase}
              acento={acento}
            />
            {audioSrc && <Audio src={audioSrc} />}
            {conSonidos && i > 0 && <Audio src={staticFile('sfx/pop.wav')} volume={0.22} />}
          </Sequence>
        );
      })}

      {/* Barra superior de progreso */}
      <div
        style={{
          position: 'absolute',
          top: 56,
          left: 64,
          right: 64,
          height: 6,
          borderRadius: 999,
          background: 'rgba(148,163,184,0.2)',
          overflow: 'hidden',
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${(clamp01(frame / Math.max(1, durationInFrames)) * 100).toFixed(2)}%`,
            background: `linear-gradient(90deg, ${LATON}, ${CIAN})`,
            borderRadius: 999,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};

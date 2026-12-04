/**
 * Anotaciones dibujadas a mano alzada en neón (estilo pizarra técnica / ByteByteGo).
 * Usa roughjs con semilla fija para generar trazos orgánicos deterministas y @remotion/paths
 * (`evolvePath`) para animarlos trazo por trazo según el frame actual.
 */
import { evolvePath } from '@remotion/paths';
import React, { useMemo } from 'react';
import rough from 'roughjs';

const gen = rough.generator();
const fijar01 = (x: number) => Math.min(1, Math.max(0, x));
const easeOut = (x: number) => 1 - (1 - fijar01(x)) ** 3;

export type FormaMano = 'circulo' | 'subrayado' | 'flecha' | 'caja';

type Props = {
  forma: FormaMano;
  ancho: number;
  alto: number;
  color: string;
  /** Avance del dibujo (0 = sin empezar, 1 = completo). */
  progreso: number;
  grosor?: number;
  semilla?: number;
  /** En flecha: dirección aproximada ('abajo' | 'derecha' | 'izquierda'). */
  direccion?: 'abajo' | 'derecha' | 'izquierda';
  style?: React.CSSProperties;
};

export const AnotacionMano: React.FC<Props> = ({
  forma,
  ancho,
  alto,
  color,
  progreso,
  grosor = 4,
  semilla = 7,
  direccion = 'abajo',
  style,
}) => {
  const trazos = useMemo(() => {
    const opts = {
      seed: semilla,
      roughness: 1.55,
      bowing: 1.8,
      stroke: color,
      strokeWidth: grosor,
      disableMultiStroke: false,
    };
    if (forma === 'circulo') {
      const pad = grosor + 6;
      const d = gen.ellipse(ancho / 2, alto / 2, Math.max(12, ancho - pad * 2), Math.max(12, alto - pad * 2), opts);
      return gen.toPaths(d).map((p) => p.d);
    }
    if (forma === 'caja') {
      const pad = grosor + 4;
      const d = gen.rectangle(pad, pad, Math.max(12, ancho - pad * 2), Math.max(12, alto - pad * 2), opts);
      return gen.toPaths(d).map((p) => p.d);
    }
    if (forma === 'subrayado') {
      const y = alto * 0.55;
      const d = gen.curve(
        [
          [4, y + 3],
          [ancho * 0.35, y - 3],
          [ancho * 0.7, y + 2],
          [ancho - 4, y - 2],
        ],
        { ...opts, roughness: 1.2 },
      );
      return gen.toPaths(d).map((p) => p.d);
    }
    // Flecha curva a mano con punta
    const pts: [number, number][] =
      direccion === 'derecha'
        ? [
            [8, alto * 0.78],
            [ancho * 0.45, alto * 0.25],
            [ancho - 14, alto * 0.52],
          ]
        : direccion === 'izquierda'
          ? [
              [ancho - 8, alto * 0.78],
              [ancho * 0.55, alto * 0.25],
              [14, alto * 0.52],
            ]
          : [
              [ancho * 0.25, 8],
              [ancho * 0.68, alto * 0.48],
              [ancho * 0.48, alto - 14],
            ];
    const [finX, finY] = pts[pts.length - 1];
    const puntaPts: [number, number][] =
      direccion === 'derecha'
        ? [
            [finX - 18, finY - 13],
            [finX, finY],
            [finX - 15, finY + 15],
          ]
        : direccion === 'izquierda'
          ? [
              [finX + 18, finY - 13],
              [finX, finY],
              [finX + 15, finY + 15],
            ]
          : [
              [finX - 15, finY - 14],
              [finX, finY],
              [finX + 16, finY - 12],
            ];
    const cuerpo = gen.curve(pts, { ...opts, roughness: 1.15 });
    const punta = gen.linearPath(puntaPts, { ...opts, roughness: 0.9, disableMultiStroke: true });
    return [...gen.toPaths(cuerpo), ...gen.toPaths(punta)].map((p) => p.d);
  }, [forma, ancho, alto, color, grosor, semilla, direccion]);

  const p = easeOut(progreso);
  if (p <= 0.001) return null;

  const total = Math.max(1, trazos.length);
  return (
    <svg
      width={ancho}
      height={alto}
      viewBox={`0 0 ${ancho} ${alto}`}
      style={{
        overflow: 'visible',
        pointerEvents: 'none',
        filter: `drop-shadow(0 0 10px ${color}88)`,
        ...style,
      }}
    >
      {trazos.map((d, i) => {
        const local = fijar01(p * total - i);
        if (local <= 0) return null;
        const { strokeDasharray, strokeDashoffset } = evolvePath(local, d);
        return (
          <path
            key={i}
            d={d}
            fill="none"
            stroke={color}
            strokeWidth={grosor}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={strokeDasharray}
            strokeDashoffset={strokeDashoffset}
            opacity={0.92}
          />
        );
      })}
    </svg>
  );
};

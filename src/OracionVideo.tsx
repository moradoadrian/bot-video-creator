import '@fontsource/courier-prime/400.css';
import '@fontsource/courier-prime/700.css';
import React from 'react';
import { AbsoluteFill, Audio, OffthreadVideo, Sequence, interpolate, random, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { FPS, PAD_SEG, framesPorBloque } from './bloques';
import { EscenaOracion, GuionOracion, OracionProps, Palabra } from './types';

/**
 * Oración diaria: la fecha se escribe en negro, la oración aparece frase por frase sobre paisajes
 * reales oscuros (Pexels) y el versículo cierra otra vez en negro. "Día [N/365]" acompaña todo el video.
 */

const FUENTE = '"Courier Prime", "Courier New", monospace';
const AMARILLO = '#F4D35E';
const BLANCO = '#F3F1EA';
const SOMBRA = '0 2px 10px rgba(0,0,0,0.85), 0 0 2px rgba(0,0,0,0.9)';
/** Letras por segundo del efecto máquina de escribir. */
const LETRAS_SEG = 42;
/** Frames de fundido cruzado entre clips de paisaje. */
const CRUCE = 18;

const quitarAcentos = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const limpia = (s: string) => quitarAcentos(s).replace(/[^a-zñ0-9]/g, '');

// ── Fecha ──────────────────────────────────────────────────────────────────────

const fechaUTC = (iso: string) => {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d));
};
export const diaDelAnio = (iso: string) => {
  const f = fechaUTC(iso);
  const a = f.getUTCFullYear();
  const n = Math.round((f.getTime() - Date.UTC(a, 0, 1)) / 86400000) + 1;
  const total = (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0 ? 366 : 365;
  return { n, total };
};
export const partesFecha = (iso: string) => {
  const f = fechaUTC(iso);
  const dia = f.toLocaleDateString('es-MX', { weekday: 'long', timeZone: 'UTC' });
  const mes = f.toLocaleDateString('es-MX', { month: 'long', timeZone: 'UTC' });
  return { dia, fecha: `${f.getUTCDate()} de ${mes}` };
};

// ── Frases ─────────────────────────────────────────────────────────────────────

type Trozo = { texto: string; resaltar: boolean };
type Frase = { inicio: number; fin: number; palabras: Trozo[] };

/** Sin tiempos reales (vista previa sin voz), las palabras se reparten por su largo. */
const palabrasEstimadas = (narracion: string, duracion: number): Palabra[] => {
  const ws = narracion.split(/\s+/).filter(Boolean);
  const total = ws.reduce((a, w) => a + w.length + 1, 0);
  let t = 0;
  return ws.map((w) => {
    const d = ((w.length + 1) / total) * duracion;
    const p = { texto: w, inicio: t, fin: t + d };
    t += d;
    return p;
  });
};

/** Marca las palabras que forman alguna de las frases a resaltar (comparando sin acentos ni signos). */
const marcarResaltadas = (ws: Palabra[], resaltar: string[] = []) => {
  const marcas = ws.map(() => false);
  const llaves = ws.map((w) => limpia(w.texto));
  for (const r of resaltar) {
    const partes = r.split(/\s+/).map(limpia).filter(Boolean);
    for (let i = 0; i + partes.length <= llaves.length; i++) {
      if (partes.every((p, k) => llaves[i + k] === p)) for (let k = 0; k < partes.length; k++) marcas[i + k] = true;
    }
  }
  return marcas;
};

/** Corta la narración en frases cortas: en cada signo de puntuación o al llegar a ~34 letras. */
export const frasesDe = (ws: Palabra[], resaltar?: string[]): Frase[] => {
  const marcas = marcarResaltadas(ws, resaltar);
  const frases: Frase[] = [];
  let actual: { w: Palabra; r: boolean }[] = [];
  const cerrar = () => {
    if (!actual.length) return;
    frases.push({
      inicio: actual[0].w.inicio,
      fin: actual[actual.length - 1].w.fin,
      palabras: actual.map((x) => ({ texto: x.w.texto, resaltar: x.r })),
    });
    actual = [];
  };
  ws.forEach((w, i) => {
    actual.push({ w, r: marcas[i] });
    const largo = actual.reduce((a, x) => a + x.w.texto.length + 1, 0);
    const siguiente = ws[i + 1];
    const puntuacion = /[,.;:?!…]$/.test(w.texto) && actual.length >= 2;
    const lleno = largo >= 34 || (largo >= 22 && siguiente && largo + siguiente.texto.length > 40);
    // Una frase resaltada ("nuevo año") nunca se parte entre dos pantallas
    const dentroDeResaltado = marcas[i] && marcas[i + 1] && !/[,.;:?!…]$/.test(w.texto);
    if (puntuacion || (lleno && !dentroDeResaltado)) cerrar();
  });
  cerrar();
  // Una frase de una sola palabra al final se une a la anterior para no quedar huérfana.
  for (let i = frases.length - 1; i > 0; i--) {
    if (frases[i].palabras.length === 1 && frases[i - 1].palabras.length <= 5) {
      frases[i - 1] = { ...frases[i - 1], fin: frases[i].fin, palabras: [...frases[i - 1].palabras, ...frases[i].palabras] };
      frases.splice(i, 1);
    }
  }
  return frases;
};

// ── Texto con máquina de escribir ──────────────────────────────────────────────

const Tecleado: React.FC<{ trozos: Trozo[]; letras: number; tam: number; interlineado?: number; ancho?: number }> = ({
  trozos,
  letras,
  tam,
  interlineado = 1.32,
  ancho = 720,
}) => {
  let resto = letras;
  return (
    <div
      style={{
        fontFamily: FUENTE,
        fontWeight: 700,
        fontSize: tam,
        lineHeight: interlineado,
        color: BLANCO,
        textAlign: 'center',
        textShadow: SOMBRA,
        maxWidth: ancho,
        whiteSpace: 'pre-wrap',
      }}
    >
      {trozos.map((t, i) => {
        const visible = Math.max(0, Math.min(t.texto.length, resto));
        resto -= t.texto.length + 1;
        return (
          <React.Fragment key={i}>
            {/* El texto completo ocupa su lugar desde el inicio: las líneas no brincan mientras se escribe. */}
            <span style={{ color: t.resaltar ? AMARILLO : BLANCO }}>
              {t.texto.slice(0, visible)}
              <span style={{ opacity: 0 }}>{t.texto.slice(visible)}</span>
            </span>
            {i < trozos.length - 1 ? ' ' : ''}
          </React.Fragment>
        );
      })}
    </div>
  );
};

const FraseEnPantalla: React.FC<{ frase: Frase; duracion: number }> = ({ frase, duracion }) => {
  const frame = useCurrentFrame();
  const letras = (frame / FPS) * LETRAS_SEG;
  const salida = interpolate(frame, [duracion - 5, duracion], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', opacity: salida }}>
      <Tecleado trozos={frase.palabras} letras={letras} tam={50} />
    </AbsoluteFill>
  );
};

/** Las frases de un bloque, cada una desde que se empieza a decir hasta que arranca la siguiente. */
const Subtitulos: React.FC<{ frases: Frase[]; duracionBloque: number }> = ({ frases, duracionBloque }) => (
  <>
    {frases.map((f, i) => {
      const desde = Math.round(f.inicio * FPS);
      const hasta = i < frases.length - 1 ? Math.round(frases[i + 1].inicio * FPS) : Math.round(Math.min(duracionBloque, f.fin + 0.9) * FPS);
      const dur = Math.max(8, hasta - desde);
      return (
        <Sequence key={i} from={desde} durationInFrames={dur} layout="none">
          <FraseEnPantalla frase={f} duracion={dur} />
        </Sequence>
      );
    })}
  </>
);

// ── Fondos ─────────────────────────────────────────────────────────────────────

/** Color de la referencia: paisaje casi sin color, oscuro y frío. */
const GRADO = 'grayscale(0.5) saturate(0.75) brightness(0.6) contrast(1.08)';

const Velo: React.FC = () => (
  <>
    <AbsoluteFill style={{ background: 'rgba(12,20,28,0.32)', mixBlendMode: 'multiply' }} />
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse 85% 70% at 50% 48%, transparent 45%, rgba(0,0,0,0.62) 100%)' }} />
    {/* Banda suave detrás del texto para que siempre se lea */}
    <AbsoluteFill style={{ background: 'linear-gradient(180deg, transparent 36%, rgba(0,0,0,0.28) 50%, transparent 64%)' }} />
  </>
);

/** Sin clip descargado: niebla oscura que se mueve despacio (vista previa sin llave de Pexels). */
const Niebla: React.FC<{ semilla: number }> = ({ semilla }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(180deg, #10161c 0%, #1b242b 55%, #0b0f12 100%)' }}>
      {[0, 1, 2, 3].map((k) => {
        const x = 20 + random(`x${semilla}-${k}`) * 60 + Math.sin(frame / 90 + k) * 8;
        const y = 25 + random(`y${semilla}-${k}`) * 50 + Math.cos(frame / 110 + k * 2) * 6;
        return (
          <div
            key={k}
            style={{
              position: 'absolute',
              left: `${x}%`,
              top: `${y}%`,
              width: 700,
              height: 520,
              marginLeft: -350,
              marginTop: -260,
              borderRadius: '50%',
              background: 'rgba(150,170,180,0.16)',
              filter: 'blur(90px)',
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

const Clip: React.FC<{ video?: string; duracion: number; semilla: number; entra: boolean }> = ({ video, duracion, semilla, entra }) => {
  const frame = useCurrentFrame();
  const opacidad = entra ? interpolate(frame, [0, CRUCE], [0, 1], { extrapolateRight: 'clamp' }) : 1;
  // Acercamiento lento, como cámara que respira
  const escala = interpolate(frame, [0, duracion], [1.04, 1.12]);
  return (
    <AbsoluteFill style={{ opacity: opacidad }}>
      {video ? (
        <AbsoluteFill style={{ transform: `scale(${escala})`, filter: GRADO }}>
          <OffthreadVideo src={staticFile(video)} muted playbackRate={0.85} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </AbsoluteFill>
      ) : (
        <Niebla semilla={semilla} />
      )}
    </AbsoluteFill>
  );
};

/** Los clips de una escena se reparten su tiempo y se cruzan con un fundido. */
const FondosEscena: React.FC<{ escena: EscenaOracion; frames: number; indice: number }> = ({ escena, frames, indice }) => {
  const n = escena.fondos.length;
  const tramo = frames / n;
  return (
    <>
      {escena.fondos.map((f, k) => {
        const desde = Math.round(k * tramo) - (k > 0 || indice > 0 ? CRUCE : 0);
        const dur = Math.round(tramo) + CRUCE * 2;
        return (
          <Sequence key={k} from={desde} durationInFrames={dur}>
            <Clip video={f.video} duracion={dur} semilla={indice * 10 + k} entra={k > 0 || indice > 0} />
          </Sequence>
        );
      })}
    </>
  );
};

// ── Pantallas en negro ─────────────────────────────────────────────────────────

const Portadilla: React.FC<{ fecha: string; frames: number }> = ({ fecha, frames }) => {
  const frame = useCurrentFrame();
  const { dia, fecha: texto } = partesFecha(fecha);
  const trozos: Trozo[] = [
    { texto: 'Hoy es', resaltar: false },
    { texto: dia, resaltar: true },
    { texto: '\n' + texto, resaltar: true },
  ];
  const letras = Math.max(0, frame - 8) / FPS * 24;
  const salida = interpolate(frame, [frames - 10, frames], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ background: '#000', justifyContent: 'center', alignItems: 'center', opacity: salida }}>
      <Tecleado trozos={trozos} letras={letras} tam={52} />
    </AbsoluteFill>
  );
};

const Versiculo: React.FC<{ versiculo: GuionOracion['versiculo']; frames: number; palabras?: Palabra[] }> = ({ versiculo, frames, palabras }) => {
  const frame = useCurrentFrame();
  const entrada = interpolate(frame, [0, 20], [0, 1], { extrapolateRight: 'clamp' });
  // El versículo se escribe al ritmo de la voz si se lee; si no, en los primeros dos tercios del bloque.
  const finLectura = palabras?.length ? palabras[palabras.length - 1].fin * FPS : frames * 0.66;
  const texto = `«${versiculo.texto}»`;
  const letras = interpolate(frame, [6, Math.max(12, finLectura * 0.92)], [0, texto.length], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const cita = interpolate(frame, [finLectura * 0.92, finLectura * 0.92 + 14], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ background: '#000', justifyContent: 'center', alignItems: 'center', opacity: entrada, padding: '0 110px' }}>
      <Tecleado trozos={[{ texto, resaltar: false }]} letras={letras} tam={44} interlineado={1.45} ancho={860} />
      <div style={{ fontFamily: FUENTE, fontWeight: 700, fontSize: 40, color: BLANCO, marginTop: 44, opacity: cita, textShadow: SOMBRA }}>
        — {versiculo.cita}
      </div>
    </AbsoluteFill>
  );
};

const Contador: React.FC<{ fecha: string }> = ({ fecha }) => {
  const { n, total } = diaDelAnio(fecha);
  return (
    <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 300 }}>
      <div style={{ fontFamily: FUENTE, fontWeight: 400, fontSize: 36, color: BLANCO, textAlign: 'center', lineHeight: 1.3, textShadow: SOMBRA }}>
        Día
        <br />[{n}/{total}]
      </div>
    </AbsoluteFill>
  );
};

// ── Video ──────────────────────────────────────────────────────────────────────

export const OracionVideo: React.FC<OracionProps> = ({ guion, timing }) => {
  const { durationInFrames } = useVideoConfig();
  const frames = framesPorBloque(timing.duraciones);
  const inicios = frames.map((_, i) => frames.slice(0, i).reduce((a, f) => a + f, 0));
  const ultimo = frames.length - 1;
  const palabrasDe = (i: number, narracion: string) => timing.palabras?.[i] ?? palabrasEstimadas(narracion, timing.duraciones[i]);
  const finEscenas = inicios[ultimo];
  const musica = (f: number) =>
    interpolate(f, [0, 30, durationInFrames - 60, durationInFrames], [0, 0.17, 0.17, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {/* Paisajes: solo durante la oración, entre la fecha y el versículo */}
      {guion.escenas.map((e, i) => (
        <Sequence key={`f${i}`} from={inicios[i + 1]} durationInFrames={frames[i + 1] + CRUCE}>
          <FondosEscena escena={e} frames={frames[i + 1]} indice={i} />
        </Sequence>
      ))}
      <Sequence from={inicios[1]} durationInFrames={finEscenas - inicios[1] + CRUCE}>
        <Velo />
      </Sequence>

      <Sequence from={0} durationInFrames={frames[0]}>
        <Portadilla fecha={guion.fecha} frames={frames[0]} />
      </Sequence>

      {guion.escenas.map((e, i) => (
        <Sequence key={`s${i}`} from={inicios[i + 1]} durationInFrames={frames[i + 1]}>
          <Subtitulos frases={frasesDe(palabrasDe(i + 1, e.narracion), e.resaltar)} duracionBloque={timing.duraciones[i + 1] + PAD_SEG} />
        </Sequence>
      ))}

      <Sequence from={inicios[ultimo]} durationInFrames={frames[ultimo]}>
        <Versiculo versiculo={guion.versiculo} frames={frames[ultimo]} palabras={timing.palabras?.[ultimo]} />
      </Sequence>

      {/* El contador acompaña todo menos el versículo, como en la referencia */}
      <Sequence from={0} durationInFrames={inicios[ultimo]}>
        <Contador fecha={guion.fecha} />
      </Sequence>

      {timing.conAudio &&
        frames.map((_, i) => (
          <Sequence key={`a${i}`} from={inicios[i]} durationInFrames={frames[i]}>
            <Audio src={staticFile(`audio/${guion.slug}/bloque-${i}.mp3`)} />
          </Sequence>
        ))}
      <Audio src={staticFile('oracion/musica.wav')} loop volume={musica} />
    </AbsoluteFill>
  );
};

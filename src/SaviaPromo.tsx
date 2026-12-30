import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import React from 'react';
import { AbsoluteFill, Audio, Easing, Img, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import timing from '../content/savia-promo/timing.json';

/**
 * Promocional de SAVIA (cosmetología, cuerpo y nutrición). Colores, letras, hoja y forma de tarjeta
 * salen de su sitio. Los textos entran cuando la voz los dice, así se entiende también sin sonido.
 */

export const FPS_SAVIA = 30;
export const DURACION_SAVIA = 50 * FPS_SAVIA;

const VINO = '#5A1E1E';
const VINO_HONDO = '#3D1513';
const SALVIA = '#A7B99A';
const SALVIA_HONDA = '#5F7155';
const ARENA = '#CBA98A';
const CREMA = '#F8F2F1';
const SERIF = '"Cormorant Garamond", Georgia, serif';
const SANS = '"Plus Jakarta Sans", system-ui, sans-serif';
/** Esquinas de las tarjetas del sitio: solo se redondean dos opuestas. */
const HOJA = '0 150px 0 150px';
const SUAVE = Easing.bezier(0.22, 1, 0.36, 1);
const CLAMP = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

type Id = keyof typeof timing;
const seg = (s: number) => Math.round(s * FPS_SAVIA);

/** Segundo en que empieza cada locución. */
const VOZ: Record<Id, number> = { pausa: 0.9, marca: 4.5, faciales: 12.0, cuerpo: 21.0, nutricion: 26.0, proceso: 30.7, promesa: 38.5, cierre: 42.6 };
/** La imagen entra un poco antes que la voz. */
const ANTES = 0.6;
/** Frames que comparten dos escenas mientras la nueva cubre a la anterior. */
const CRUCE = 24;

/** Frame (dentro de la escena) en que se dice la palabra n de un bloque. */
const cuando = (id: Id, n: number) => seg((id === 'pausa' ? VOZ.pausa : ANTES) + timing[id].palabras[n].inicio) - 3;

const avance = (f: number, desde: number, dura = 24) => interpolate(f, [desde, desde + dura], [0, 1], { ...CLAMP, easing: SUAVE });

// ── Piezas ─────────────────────────────────────────────────────────────────────

const HOJA_D = 'M0 0 C -13 -15 -12 -40 0 -58 C 12 -40 13 -15 0 0 Z';

const Hoja: React.FC<{ alto: number; giro?: number; color?: string; style?: React.CSSProperties }> = ({ alto, giro = 0, color = SALVIA, style }) => (
  <svg viewBox="-14 -60 28 62" style={{ height: alto, width: alto * 0.45, rotate: `${giro}deg`, flexShrink: 0, ...style }}>
    <path d={HOJA_D} fill={color} />
  </svg>
);

const RAMA = [
  [58, 262, -48, 0.78],
  [63, 250, 38, 0.72],
  [55, 205, -40, 0.95],
  [62, 168, 40, 0.82],
  [54, 128, -32, 1.05],
  [60, 92, 26, 0.9],
  [57, 60, -14, 0.95],
];

/** La rama del sitio: el tallo se dibuja y las hojas brotan de abajo hacia arriba. */
const Rama: React.FC<{ desde: number; dura: number; alto: number; tallo?: string; style?: React.CSSProperties }> = ({ desde, dura, alto, tallo = CREMA, style }) => {
  const f = useCurrentFrame();
  return (
    <svg viewBox="0 0 120 300" style={{ position: 'absolute', height: alto, width: alto * 0.4, overflow: 'visible', rotate: `${Math.sin(f / 38) * 1.6}deg`, transformOrigin: '50% 100%', ...style }}>
      <path
        d="M52 298 C 70 270 50 240 58 200 C 64 160 52 120 58 80 C 60 60 58 40 57 10"
        fill="none"
        stroke={tallo}
        strokeWidth={2.4}
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray="1 1"
        strokeDashoffset={interpolate(f, [desde, desde + dura], [1, 0], { ...CLAMP, easing: Easing.inOut(Easing.quad) })}
        opacity={f >= desde ? 1 : 0}
      />
      {RAMA.map(([x, y, r, s], i) => {
        const p = avance(f, desde + ((i + 0.8) / RAMA.length) * dura, 26);
        return (
          <g key={i} transform={`translate(${x} ${y}) rotate(${r * p}) scale(${s * p})`}>
            <path d={HOJA_D} fill={SALVIA} stroke={tallo} strokeWidth={2} strokeLinejoin="round" />
            <path d="M0 -3 L0 -48" stroke={tallo} strokeWidth={1.5} strokeLinecap="round" />
          </g>
        );
      })}
    </svg>
  );
};

const FondoVino: React.FC = () => (
  <AbsoluteFill style={{ background: `radial-gradient(120% 70% at 75% 25%, ${VINO} 0%, #4A1918 45%, ${VINO_HONDO} 100%)` }} />
);

/** Foto a sangre con acercamiento lento. */
const Foto: React.FC<{ src: string; dura: number; de?: number; a?: number; foco?: string }> = ({ src, dura, de = 1.02, a = 1.12, foco = '50% 50%' }) => {
  const f = useCurrentFrame();
  return (
    <Img
      src={staticFile(`savia/${src}.jpg`)}
      style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: foco, transformOrigin: foco, scale: String(interpolate(f, [0, dura], [de, a], CLAMP)) }}
    />
  );
};

const Sombra: React.FC<{ fondo: string }> = ({ fondo }) => <AbsoluteFill style={{ background: fondo }} />;
const SOMBRA_ABAJO = 'linear-gradient(180deg, rgba(61,21,19,0.30) 0%, rgba(61,21,19,0) 28%, rgba(61,21,19,0.25) 48%, rgba(50,16,14,0.90) 82%, rgba(50,16,14,0.96) 100%)';

/** Una línea que sube desde su propia máscara. */
const Linea: React.FC<{ en: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ en, children, style }) => {
  const f = useCurrentFrame();
  const p = avance(f, en, 26);
  return (
    <div style={{ overflow: 'hidden', padding: '0 0.12em 0.42em', margin: '0 -0.12em -0.42em' }}>
      <div style={{ translate: `0 ${(1 - p) * 110}%`, opacity: Math.min(1, p * 1.6), ...style }}>{children}</div>
    </div>
  );
};

const Suave: React.FC<{ en: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ en, children, style }) => {
  const f = useCurrentFrame();
  const p = avance(f, en, 24);
  return <div style={{ opacity: p, translate: `0 ${(1 - p) * 26}px`, ...style }}>{children}</div>;
};

const Italica: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color = SALVIA }) => (
  <span style={{ fontStyle: 'italic', color }}>{children}</span>
);

const TITULAR: React.CSSProperties = { fontFamily: SERIF, fontWeight: 500, color: CREMA, lineHeight: 1.02, letterSpacing: '-0.01em' };

/** Nombre de la marca, letra por letra, con su hoja. */
const Logo: React.FC<{ en: number; tamano: number }> = ({ en, tamano }) => {
  const f = useCurrentFrame();
  const h = avance(f, en - 6, 30);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: tamano * 0.16, fontFamily: SERIF, fontWeight: 600, fontSize: tamano, color: CREMA, lineHeight: 1 }}>
      <div style={{ scale: String(h), rotate: `${-18 - (1 - h) * 60}deg`, transformOrigin: '50% 100%', display: 'flex' }}>
        <Hoja alto={tamano * 0.7} />
      </div>
      {'SAVIA'.split('').map((l, i) => {
        const p = avance(f, en + i * 3, 26);
        return (
          <span key={i} style={{ opacity: p, translate: `0 ${(1 - p) * 40}px`, marginRight: i < 4 ? tamano * 0.06 : 0 }}>
            {l}
          </span>
        );
      })}
    </div>
  );
};

// ── Escenas ────────────────────────────────────────────────────────────────────

const Pausa: React.FC<{ dura: number }> = ({ dura }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Foto src="retrato" dura={dura} de={1.16} a={1.04} foco="42% 60%" />
      <Sombra fondo={SOMBRA_ABAJO} />
      <AbsoluteFill style={{ background: VINO_HONDO, opacity: interpolate(f, [0, 18], [1, 0], CLAMP) }} />
      <div style={{ position: 'absolute', left: 84, right: 84, top: 1160, ...TITULAR, fontSize: 104 }}>
        <Linea en={cuando('pausa', 0)}>¿Hace cuánto</Linea>
        <Linea en={cuando('pausa', 2)}>que no te regalas</Linea>
        <Linea en={cuando('pausa', 6)} style={{ fontSize: 176, lineHeight: 1 }}>
          <Italica>una pausa?</Italica>
        </Linea>
      </div>
    </AbsoluteFill>
  );
};

const PILARES = [
  { foto: 'facial', nombre: 'Piel', en: 9, foco: '40% 50%' },
  { foto: 'corporal', nombre: 'Cuerpo', en: 11, foco: '55% 50%' },
  { foto: 'nutricion', nombre: 'Alimentación', en: 14, foco: '62% 75%' },
];

const Marca: React.FC<{ dura: number }> = ({ dura }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <FondoVino />
      <Rama desde={6} dura={70} alto={520} style={{ right: 48, top: 170 }} />
      <div style={{ position: 'absolute', left: 84, top: 270 }}>
        <Logo en={cuando('marca', 0)} tamano={150} />
        <div style={{ ...TITULAR, fontSize: 74, marginTop: 46, lineHeight: 1.08 }}>
          <Linea en={cuando('marca', 2)}>Estudio de cosmetología</Linea>
          <Linea en={cuando('marca', 7)}>
            <Italica>y belleza integral</Italica>
          </Linea>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 84, right: 84, top: 780, display: 'flex', flexDirection: 'column', gap: 24 }}>
        {PILARES.map((p) => {
          const a = avance(f, cuando('marca', p.en) - 4, 30);
          return (
            <div
              key={p.foto}
              style={{
                position: 'relative',
                height: 250,
                overflow: 'hidden',
                borderRadius: '0 110px 0 110px',
                clipPath: `inset(0 ${(1 - a) * 100}% 0 0 round 0 110px 0 110px)`,
              }}
            >
              <AbsoluteFill>
                <Foto src={p.foto} dura={dura} de={1.18} a={1.04} foco={p.foco} />
              </AbsoluteFill>
              <Sombra fondo="linear-gradient(90deg, rgba(50,16,14,0.92) 0%, rgba(50,16,14,0.72) 50%, rgba(50,16,14,0) 88%)" />
              <div style={{ position: 'absolute', left: 64, bottom: 58, ...TITULAR, fontSize: 92, translate: `${(1 - a) * -40}px 0` }}>
                <span style={{ fontSize: 56, fontStyle: 'italic', color: SALVIA, marginRight: 16 }}>tu</span>
                {p.nombre.toLowerCase()}
              </div>
              <div style={{ position: 'absolute', inset: 0, border: '1.5px solid rgba(248,242,241,0.22)', borderRadius: '0 110px 0 110px' }} />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const FACIALES = [
  { foto: 'hidra', facial: 'Hídra', para: 'Hidratación', en: 7 },
  { foto: 'pura', facial: 'Pura', para: 'Limpieza profunda', en: 8 },
  { foto: 'acne', facial: 'Acné', para: 'Control de acné', en: 10 },
  { foto: 'cromia', facial: 'Cromia', para: 'Manchas', en: 13 },
  { foto: 'sensi', facial: 'Sensi', para: 'Piel sensible', en: 15 },
];

const Catalogo: React.FC<{ inicio: number }> = ({ inicio }) => {
  const f = useCurrentFrame();
  const cortes = FACIALES.map((x, i) => (i ? cuando('faciales', x.en) - 4 : inicio));
  const actual = cortes.filter((c) => f >= c).length - 1;
  const entrada = avance(f, inicio, 26);
  return (
    <AbsoluteFill style={{ clipPath: `inset(${(1 - entrada) * 100}% 0 0 0)` }}>
      <FondoVino />
      <div style={{ position: 'absolute', left: 84, top: 210, width: 912, height: 1010, borderRadius: HOJA, overflow: 'hidden' }}>
        {FACIALES.map((x, i) => {
          if (f < cortes[i]) return null;
          const p = i ? avance(f, cortes[i], 16) : 1;
          return (
            <AbsoluteFill key={x.foto} style={{ clipPath: `inset(0 0 0 ${(1 - p) * 100}%)` }}>
              <Sequence from={cortes[i]} layout="none">
                <Foto src={x.foto} dura={90} de={1.14} a={1.03} />
              </Sequence>
            </AbsoluteFill>
          );
        })}
      </div>
      {FACIALES.map((x, i) =>
        i === actual ? (
          <div key={x.foto} style={{ position: 'absolute', left: 84, right: 60, top: 1268 }}>
            <Suave en={cortes[i] + 2} style={{ fontFamily: SANS, fontWeight: 600, fontSize: 34, color: ARENA }}>
              Facial {x.facial}
            </Suave>
            <Linea en={cortes[i] + 1} style={{ ...TITULAR, fontSize: 118, whiteSpace: 'nowrap', marginTop: 6 }}>
              {x.para}
            </Linea>
          </div>
        ) : null,
      )}
      <div style={{ position: 'absolute', left: 84, right: 84, top: 1482, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: 16 }}>
          {FACIALES.map((x, i) => (
            <Hoja key={x.foto} alto={54} giro={24} color={i <= actual ? SALVIA : 'rgba(248,242,241,0.2)'} />
          ))}
        </div>
        <Suave
          en={inicio + 14}
          style={{ fontFamily: SANS, fontWeight: 600, fontSize: 36, color: VINO_HONDO, background: SALVIA, padding: '18px 34px', borderRadius: '0 26px 0 26px' }}
        >
          Desde $420 MXN
        </Suave>
      </div>
    </AbsoluteFill>
  );
};

const Faciales: React.FC<{ dura: number }> = ({ dura }) => (
  <AbsoluteFill>
    <Foto src="nutria" dura={dura / 2} foco="45% 45%" />
    <Sombra fondo={SOMBRA_ABAJO} />
    <div style={{ position: 'absolute', left: 84, right: 84, top: 1090, ...TITULAR, fontSize: 112 }}>
      <Linea en={cuando('faciales', 0)} style={{ fontSize: 176 }}>
        Un facial
      </Linea>
      <Linea en={cuando('faciales', 2)}>para cada</Linea>
      <Linea en={cuando('faciales', 4)} style={{ fontSize: 160, lineHeight: 1 }}>
        <Italica>tipo de piel</Italica>
      </Linea>
    </div>
    <Catalogo inicio={cuando('faciales', 7)} />
  </AbsoluteFill>
);

const Cuerpo: React.FC<{ dura: number }> = () => (
  <AbsoluteFill>
    <OffthreadVideo src={staticFile('savia/clips/aceite.mp4')} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
    <Sombra fondo={SOMBRA_ABAJO} />
    <div style={{ position: 'absolute', left: 84, right: 84, top: 1050 }}>
      <Suave en={cuando('cuerpo', 0)} style={{ fontFamily: SANS, fontWeight: 600, fontSize: 40, color: CREMA, marginBottom: 14 }}>
        Rituales corporales que
      </Suave>
      <div style={{ ...TITULAR, fontSize: 148, lineHeight: 0.98 }}>
        <Linea en={cuando('cuerpo', 3)}>relajan,</Linea>
        <Linea en={cuando('cuerpo', 4)}>tonifican</Linea>
        <Linea en={cuando('cuerpo', 6)}>
          <Italica>y renuevan.</Italica>
        </Linea>
      </div>
    </div>
  </AbsoluteFill>
);

const Nutricion: React.FC<{ dura: number }> = ({ dura }) => (
  <AbsoluteFill>
    <AbsoluteFill style={{ background: '#1B0C0A' }} />
    {/* La foto sube para que el platillo quede libre encima del texto; abajo se funde con la mesa oscura */}
    <div style={{ position: 'absolute', left: 0, right: 0, top: -430, height: 1920, overflow: 'hidden', maskImage: 'linear-gradient(180deg, #000 78%, transparent 97%)' }}>
      <Foto src="nutricion" dura={dura} de={1.02} a={1.1} foco="66% 72%" />
    </div>
    <Sombra fondo="linear-gradient(180deg, rgba(50,16,14,0) 55%, rgba(50,16,14,0.75) 72%, rgba(50,16,14,0.92) 100%)" />
    <div style={{ position: 'absolute', left: 84, right: 84, top: 1230, ...TITULAR, fontSize: 124 }}>
      <Linea en={cuando('nutricion', 1)}>Un plan de</Linea>
      <Linea en={cuando('nutricion', 4)}>alimentación</Linea>
      <Linea en={cuando('nutricion', 5)}>
        <Italica>diseñado contigo.</Italica>
      </Linea>
    </div>
  </AbsoluteFill>
);

const PASOS = [
  { titulo: 'Te escuchamos', detalle: 'Tu piel, tu cuerpo y tus hábitos.', en: 1 },
  { titulo: 'Diseñamos tu plan', detalle: 'Faciales, corporales y alimentación.', en: 4 },
  { titulo: 'Te acompañamos', detalle: 'Sesión a sesión, con seguimiento.', en: 8 },
];

const Proceso: React.FC<{ dura: number }> = ({ dura }) => {
  const f = useCurrentFrame();
  const a = avance(f, 8, 34);
  return (
    <AbsoluteFill style={{ background: CREMA }}>
      <div style={{ position: 'absolute', left: 84, top: 200, width: 912, height: 620, borderRadius: HOJA, overflow: 'hidden', clipPath: `inset(${(1 - a) * 100}% 0 0 0 round ${HOJA})` }}>
        <Foto src="ritual" dura={dura} de={1.12} a={1.02} foco="55% 38%" />
      </div>
      <Rama desde={cuando('proceso', 0)} dura={cuando('proceso', 9) - cuando('proceso', 0)} alto={700} tallo={VINO} style={{ left: 6, top: 850 }} />
      {PASOS.map((p, i) => (
        <div key={p.titulo} style={{ position: 'absolute', left: 300, right: 60, top: 900 + i * 218 }}>
          <Linea en={cuando('proceso', p.en)} style={{ ...TITULAR, color: VINO, fontSize: 98, whiteSpace: 'nowrap' }}>
            {p.titulo}
          </Linea>
          <Suave en={cuando('proceso', p.en) + 8} style={{ fontFamily: SANS, fontWeight: 500, fontSize: 35, color: SALVIA_HONDA, marginTop: 10 }}>
            {p.detalle}
          </Suave>
        </div>
      ))}
    </AbsoluteFill>
  );
};

const Promesa: React.FC<{ dura: number }> = () => (
  <AbsoluteFill>
    <OffthreadVideo src={staticFile('savia/clips/jade.mp4')} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
    <Sombra fondo="linear-gradient(180deg, rgba(61,21,19,0.12) 0%, rgba(61,21,19,0.1) 35%, rgba(50,16,14,0.82) 68%, rgba(50,16,14,0.95) 100%)" />
    <div style={{ position: 'absolute', left: 84, right: 60, top: 1160, ...TITULAR, fontSize: 136 }}>
      <Linea en={cuando('promesa', 0)}>Sin prisas.</Linea>
      <Linea en={cuando('promesa', 2)}>Sin fórmulas</Linea>
      <Linea en={cuando('promesa', 4)}>
        <Italica>genéricas.</Italica>
      </Linea>
    </div>
  </AbsoluteFill>
);

const Cierre: React.FC<{ dura: number }> = () => {
  const f = useCurrentFrame();
  const boton = avance(f, cuando('cierre', 8), 28);
  return (
    <AbsoluteFill>
      <FondoVino />
      <OffthreadVideo
        src={staticFile('savia/clips/hojas.mp4')}
        muted
        playbackRate={0.8}
        style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', mixBlendMode: 'screen', opacity: interpolate(f, [0, 30], [0, 0.75], CLAMP) }}
      />
      <Sombra fondo="radial-gradient(75% 42% at 50% 50%, rgba(61,21,19,0.94) 0%, rgba(61,21,19,0.78) 55%, rgba(61,21,19,0) 100%)" />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
        <Logo en={cuando('cierre', 0)} tamano={188} />
        <div style={{ ...TITULAR, fontSize: 88, marginTop: 56 }}>
          <Linea en={cuando('cierre', 1)}>Belleza que nace</Linea>
          <Linea en={cuando('cierre', 4)}>
            <Italica>de adentro hacia afuera.</Italica>
          </Linea>
        </div>
        <div
          style={{
            marginTop: 84,
            background: SALVIA,
            color: VINO_HONDO,
            fontFamily: SANS,
            fontWeight: 600,
            fontSize: 48,
            padding: '34px 60px',
            borderRadius: '0 44px 0 44px',
            opacity: boton,
            scale: String(0.94 + boton * 0.06),
          }}
        >
          Agenda tu valoración
        </div>
        <Suave en={cuando('cierre', 8) + 10} style={{ fontFamily: SANS, fontWeight: 500, fontSize: 36, color: CREMA, marginTop: 40 }}>
          Atención únicamente con cita previa
        </Suave>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ── Montaje ────────────────────────────────────────────────────────────────────

/** 'sube' descubre la escena desde abajo con la esquina curva de la marca; 'funde' es un fundido lento. */
const ESCENAS: { id: Id; C: React.FC<{ dura: number }>; entra: 'corte' | 'sube' | 'funde' }[] = [
  { id: 'pausa', C: Pausa, entra: 'corte' },
  { id: 'marca', C: Marca, entra: 'sube' },
  { id: 'faciales', C: Faciales, entra: 'funde' },
  { id: 'cuerpo', C: Cuerpo, entra: 'sube' },
  { id: 'nutricion', C: Nutricion, entra: 'funde' },
  { id: 'proceso', C: Proceso, entra: 'sube' },
  { id: 'promesa', C: Promesa, entra: 'sube' },
  { id: 'cierre', C: Cierre, entra: 'funde' },
];

const Entrada: React.FC<{ entra: 'corte' | 'sube' | 'funde'; children: React.ReactNode }> = ({ entra, children }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [0, CRUCE], [0, 1], { ...CLAMP, easing: Easing.bezier(0.65, 0, 0.2, 1) });
  if (entra === 'corte' || p >= 1) return <AbsoluteFill>{children}</AbsoluteFill>;
  if (entra === 'funde') return <AbsoluteFill style={{ opacity: p }}>{children}</AbsoluteFill>;
  return <AbsoluteFill style={{ clipPath: `inset(${(1 - p) * 100}% 0 0 0 round 0 ${(1 - p) * 420}px 0 0)` }}>{children}</AbsoluteFill>;
};

/** La música baja mientras hay voz y respira en las pausas. */
const volumenMusica = (f: number) => {
  const s = f / FPS_SAVIA;
  const voz = Math.max(
    ...(Object.keys(VOZ) as Id[]).map((id) =>
      interpolate(s, [VOZ[id] - 0.35, VOZ[id], VOZ[id] + timing[id].duracion, VOZ[id] + timing[id].duracion + 0.7], [0, 1, 1, 0], CLAMP),
    ),
  );
  // Al terminar la última frase, el acorde final sube y se apaga solo
  const cola = interpolate(s, [47.9, 48.6], [0, 0.4], CLAMP);
  return (0.6 - voz * 0.38 + cola) * interpolate(s, [49.6, 50], [1, 0], CLAMP);
};

export const SaviaPromo: React.FC = () => (
  <AbsoluteFill style={{ background: VINO_HONDO }}>
    {ESCENAS.map(({ id, C, entra }, i) => {
      const desde = i ? seg(VOZ[id] - ANTES) : 0;
      const sig = ESCENAS[i + 1];
      const hasta = sig ? seg(VOZ[sig.id] - ANTES) + CRUCE : DURACION_SAVIA;
      return (
        <Sequence key={id} name={id} from={desde} durationInFrames={hasta - desde}>
          <Entrada entra={entra}>
            <C dura={hasta - desde} />
          </Entrada>
        </Sequence>
      );
    })}
    {(Object.keys(VOZ) as Id[]).map((id) => (
      <Sequence key={id} name={`voz ${id}`} from={seg(VOZ[id])} layout="none">
        <Audio src={staticFile(`savia/voz/${id}.mp3`)} />
      </Sequence>
    ))}
    {/* A 0.95 el acorde final (47.5 s en el original) cae sobre la tarjeta de cierre */}
    <Audio src={staticFile('savia/musica.mp3')} volume={volumenMusica} playbackRate={0.95} />
  </AbsoluteFill>
);

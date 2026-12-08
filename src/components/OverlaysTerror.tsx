/**
 * Overlays diegéticos cinematográficos para historias de terror:
 * - `nota-voz`: reproductor/grabadora de nota de voz con forma de onda reactiva al audio real.
 * - `notificacion`: notificación de pantalla bloqueada de madrugada con vibración física al entrar.
 * - `expediente`: recorte de bitácora / archivo clasificado con escritura mecanografiada y sello carmesí.
 * Todo es determinista a partir del frame actual y se oculta suavemente si entra un `ImpactoTerror`.
 */
import { BellRinging, ChatCircleDots, FileText, Microphone, Phone, Play, WarningCircle } from '@phosphor-icons/react';
import { noise2D } from '@remotion/noise';
import React from 'react';
import { Audio, Sequence, interpolate, spring, staticFile, useCurrentFrame } from 'remotion';
import { FPS } from '../bloques';
import { momentosClave } from '../momentos';
import { EstiloTerror, OverlayTerror, Palabra } from '../types';

const TEXTO = '"Plus Jakarta Sans", system-ui, sans-serif';
const MONO = '"JetBrains Mono", monospace';
const SERIF = '"Cormorant Garamond", Georgia, serif';
const HUESO = '#EDE0C4';
const ROJO = '#FF4D55';
const fijar = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const c01 = (x: number) => Math.min(1, Math.max(0, x));

/** Convierte "0:11" o "1:04" a segundos (por defecto 11). */
const parsearDuracion = (s?: string): number => {
  if (!s) return 11;
  const m = s.match(/(\d+):(\d+)/);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  const n = Number(s.replace(/[^\d.]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : 11;
};

const formatoMmSs = (seg: number) => {
  const s = Math.max(0, Math.floor(seg));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const BARRAS_ONDA = 28;

const NotaVozOverlay: React.FC<{
  v: Extract<OverlayTerror, { tipo: 'nota-voz' }>;
  tLocal: number;
  entra: number;
  bandasVoz?: number[];
  estetica: EstiloTerror;
}> = ({ v, tLocal, entra, bandasVoz, estetica }) => {
  const grabando = !!v.grabando;
  const baseSeg = parsearDuracion(v.duracion);
  const segActual = grabando ? baseSeg + tLocal : Math.min(baseSeg, tLocal);
  const progreso = grabando ? 1 : c01(segActual / Math.max(1, baseSeg));
  const pulsoRec = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(tLocal * 5.2));
  const borde = grabando ? `${ROJO}99` : estetica === 'cctv' ? 'rgba(126,242,154,0.48)' : 'rgba(237,224,196,0.24)';
  const acentoBar = grabando ? ROJO : estetica === 'cctv' ? '#7ef29a' : ROJO;

  return (
    <div
      style={{
        width: '100%',
        padding: '24px 28px',
        borderRadius: 26,
        background: 'linear-gradient(160deg, rgba(16, 13, 20, 0.9) 0%, rgba(8, 7, 12, 0.94) 100%)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: `1.5px solid ${borde}`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.16), 0 26px 60px rgba(0,0,0,0.78), 0 0 34px ${grabando ? `${ROJO}38` : 'rgba(0,0,0,0.4)'}`,
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
        transform: `translateY(${(1 - entra) * 28}px) scale(${0.92 + 0.08 * entra})`,
      }}
    >
      {/* Cabecera: remitente + estado grabando / hora */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          <div
            style={{
              width: 12,
              height: 12,
              borderRadius: '50%',
              background: grabando ? ROJO : acentoBar,
              boxShadow: `0 0 12px ${grabando ? ROJO : acentoBar}`,
              opacity: grabando ? pulsoRec : 0.9,
              flex: '0 0 auto',
            }}
          />
          <span
            style={{
              fontFamily: TEXTO,
              fontWeight: 800,
              fontSize: 30,
              color: '#F6F1E8',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {v.remitente}
          </span>
        </div>

        <div
          style={{
            fontFamily: MONO,
            fontWeight: 600,
            fontSize: 22,
            letterSpacing: '0.08em',
            color: grabando ? ROJO : 'rgba(237,224,196,0.7)',
            flex: '0 0 auto',
          }}
        >
          {grabando ? '● GRABANDO' : v.hora || 'AUDIO'}
        </div>
      </div>

      {/* Cuerpo: botón + forma de onda reactiva + contador */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
        <div
          style={{
            width: 68,
            height: 68,
            borderRadius: '50%',
            background: grabando ? `${ROJO}24` : 'rgba(255,255,255,0.08)',
            border: `1.5px solid ${grabando ? ROJO : 'rgba(237,224,196,0.28)'}`,
            boxShadow: grabando ? `0 0 22px ${ROJO}44` : undefined,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flex: '0 0 auto',
          }}
        >
          {grabando ? (
            <Microphone size={34} color={ROJO} weight="fill" />
          ) : (
            <Play size={32} color="#F6F1E8" weight="fill" style={{ marginLeft: 4 }} />
          )}
        </div>

        <div
          style={{
            flex: 1,
            height: 60,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 5,
          }}
        >
          {Array.from({ length: BARRAS_ONDA }, (_, i) => {
            const pos = i / (BARRAS_ONDA - 1);
            const activa = grabando || pos <= progreso;
            const muestraAudio = bandasVoz?.length ? bandasVoz[i % bandasVoz.length] : 0;
            const baseForma = 0.25 + 0.55 * Math.abs(noise2D(`onda-${i}`, tLocal * (grabando ? 2.4 : 1.1), i * 0.35));
            const energia = bandasVoz?.length ? Math.min(1, 0.22 + muestraAudio * 4.4) : baseForma;
            const alto = Math.round(10 + energia * 46);
            return (
              <div
                key={i}
                style={{
                  flex: 1,
                  height: alto,
                  borderRadius: 4,
                  background: activa ? acentoBar : 'rgba(237,224,196,0.22)',
                  boxShadow: activa && energia > 0.65 ? `0 0 10px ${acentoBar}88` : undefined,
                  opacity: activa ? 0.92 : 0.45,
                }}
              />
            );
          })}
        </div>

        <div
          style={{
            fontFamily: MONO,
            fontWeight: 600,
            fontSize: 24,
            color: HUESO,
            minWidth: 74,
            textAlign: 'right',
            flex: '0 0 auto',
          }}
        >
          {formatoMmSs(segActual)}
        </div>
      </div>
    </div>
  );
};

const iconoDeApp = (app: string) => {
  if (/llamada|tel[eé]fono|phone/i.test(app)) return Phone;
  if (/alerta|aviso|sistema|seguridad|emergencia/i.test(app)) return WarningCircle;
  if (/whatsapp|mensaje|sms|chat|telegram/i.test(app)) return ChatCircleDots;
  return BellRinging;
};

const NotificacionOverlay: React.FC<{
  v: Extract<OverlayTerror, { tipo: 'notificacion' }>;
  tLocal: number;
  entra: number;
}> = ({ v, tLocal, entra }) => {
  const Icono = iconoDeApp(v.app);
  // Vibración realista en dos pulsos cortos al llegar la notificación
  const vib1 = tLocal >= 0.04 && tLocal < 0.2 ? Math.sin(tLocal * 95) * 6 * (1 - (tLocal - 0.04) / 0.16) : 0;
  const vib2 = tLocal >= 0.26 && tLocal < 0.42 ? Math.sin(tLocal * 95) * 4.5 * (1 - (tLocal - 0.26) / 0.16) : 0;
  const vx = vib1 + vib2;

  return (
    <div
      style={{
        width: '100%',
        padding: '22px 26px',
        borderRadius: 26,
        background: 'linear-gradient(165deg, rgba(22, 20, 30, 0.9) 0%, rgba(11, 10, 16, 0.95) 100%)',
        backdropFilter: 'blur(22px)',
        WebkitBackdropFilter: 'blur(22px)',
        border: '1.5px solid rgba(244, 239, 230, 0.18)',
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.22), 0 28px 64px rgba(0,0,0,0.8), 0 0 28px ${ROJO}24`,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        transform: `translate(${vx.toFixed(1)}px, ${((1 - entra) * -32).toFixed(1)}px) scale(${0.92 + 0.08 * entra})`,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 13,
              background: `linear-gradient(145deg, ${ROJO}38 0%, ${ROJO}16 100%)`,
              border: `1.2px solid ${ROJO}88`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icono size={25} color={ROJO} weight="duotone" />
          </div>
          <span
            style={{
              fontFamily: MONO,
              fontWeight: 600,
              fontSize: 21,
              letterSpacing: '0.1em',
              color: 'rgba(237,224,196,0.75)',
              textTransform: 'uppercase',
            }}
          >
            {v.app}
          </span>
        </div>
        <span style={{ fontFamily: MONO, fontWeight: 600, fontSize: 21, color: 'rgba(237,224,196,0.65)' }}>
          {v.hora || 'ahora'}
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 5, paddingLeft: 4 }}>
        <div style={{ fontFamily: TEXTO, fontWeight: 800, fontSize: 31, color: '#FFFFFF', lineHeight: 1.12 }}>{v.remitente}</div>
        <div style={{ fontFamily: TEXTO, fontWeight: 700, fontSize: 28, color: 'rgba(244,239,230,0.88)', lineHeight: 1.28 }}>{v.mensaje}</div>
      </div>
    </div>
  );
};

const ExpedienteOverlay: React.FC<{
  v: Extract<OverlayTerror, { tipo: 'expediente' }>;
  tLocal: number;
  entra: number;
}> = ({ v, tLocal, entra }) => {
  // Escritura mecanografiada rápida del texto
  const chars = Math.min(v.texto.length, Math.floor(c01(tLocal / 1.1) * v.texto.length) + 1);
  const textoVisible = v.texto.slice(0, chars);
  const tSello = tLocal - 0.58;
  const selloEntra = tSello > 0 ? c01(tSello / 0.14) : 0;
  const golpeSello = tSello >= 0.08 && tSello < 0.24 ? Math.sin(tSello * 85) * 4 * (1 - (tSello - 0.08) / 0.16) : 0;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        padding: v.sello ? '26px 30px 68px' : '26px 30px 28px',
        borderRadius: 12,
        background: 'linear-gradient(165deg, rgba(26, 22, 18, 0.94) 0%, rgba(14, 12, 10, 0.96) 100%)',
        border: '1.5px solid rgba(237, 224, 196, 0.24)',
        borderTop: `4px solid ${ROJO}`,
        boxShadow: '0 28px 68px rgba(0,0,0,0.84), inset 0 0 36px rgba(0,0,0,0.45)',
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
        transform: `translateY(${((1 - entra) * 30 + golpeSello).toFixed(1)}px) rotate(-1.6deg) scale(${0.93 + 0.07 * entra})`,
        overflow: 'hidden',
      }}
    >
      {/* Textura sutil de papel */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `url(${staticFile('grain/grain-0.png')})`,
          backgroundSize: '200px 200px',
          opacity: 0.06,
          mixBlendMode: 'overlay',
          pointerEvents: 'none',
        }}
      />

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <FileText size={24} color={ROJO} weight="duotone" />
          <span style={{ fontFamily: MONO, fontWeight: 600, fontSize: 20, letterSpacing: '0.16em', color: ROJO, textTransform: 'uppercase' }}>
            REGISTRO
          </span>
        </div>
        {v.fecha && (
          <span style={{ fontFamily: MONO, fontWeight: 600, fontSize: 20, letterSpacing: '0.1em', color: 'rgba(237,224,196,0.62)' }}>
            {v.fecha}
          </span>
        )}
      </div>

      <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 42, lineHeight: 1.04, color: HUESO, letterSpacing: '0.02em' }}>
        {v.titulo}
      </div>

      <div
        style={{
          fontFamily: MONO,
          fontWeight: 600,
          fontSize: 24,
          lineHeight: 1.42,
          color: 'rgba(244,239,230,0.9)',
          paddingTop: 4,
          borderTop: '1px dashed rgba(237,224,196,0.18)',
          minHeight: 68,
        }}
      >
        {textoVisible}
      </div>

      {/* Sello carmesí que golpea sobre el expediente */}
      {v.sello && selloEntra > 0.01 && (
        <div
          style={{
            position: 'absolute',
            right: 26,
            bottom: 20,
            padding: '7px 18px',
            borderRadius: 6,
            border: `3px solid ${ROJO}`,
            background: 'rgba(18, 6, 8, 0.72)',
            boxShadow: `0 0 22px ${ROJO}44`,
            fontFamily: MONO,
            fontWeight: 600,
            fontSize: 24,
            letterSpacing: '0.18em',
            color: ROJO,
            textTransform: 'uppercase',
            opacity: selloEntra * 0.92,
            transform: `rotate(-8deg) scale(${(2.1 - 1.1 * selloEntra).toFixed(3)})`,
          }}
        >
          {v.sello}
        </div>
      )}
    </div>
  );
};

const SFX_OVERLAY: Record<OverlayTerror['tipo'], { archivo: string; volumen: number }> = {
  'nota-voz': { archivo: 'sfx/cc0/select_002.wav', volumen: 0.35 },
  notificacion: { archivo: 'sfx/cc0/drop_002.wav', volumen: 0.42 },
  expediente: { archivo: 'sfx/cc0/bookFlip3.wav', volumen: 0.45 },
};

/**
 * Muestra un overlay diegético sincronizado con la voz, seguro frente a títulos, subtítulos e `ImpactoTerror`.
 */
export const OverlayTerrorVista: React.FC<{
  overlay: OverlayTerror;
  narracion: string;
  duracion: number;
  palabras?: Palabra[];
  estetica: EstiloTerror;
  ocultar: number;
  bandasVoz?: number[];
  sonidos: boolean;
}> = ({ overlay, narracion, duracion, palabras, estetica, ocultar, bandasVoz, sonidos }) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;

  const inicioSeg = React.useMemo(() => {
    if (!overlay.clave) return Math.min(1.6, duracion * 0.22);
    const m = momentosClave([overlay.clave], narracion, duracion, palabras)[0];
    return Math.max(0.25, m.t - 0.12);
  }, [overlay.clave, narracion, duracion, palabras]);

  const fInicio = Math.round(inicioSeg * FPS);
  const tLocal = t - inicioSeg;
  const sfx = SFX_OVERLAY[overlay.tipo];

  if (tLocal < 0) {
    return sonidos ? (
      <Sequence from={fInicio} durationInFrames={FPS * 2} layout="none">
        <Audio src={staticFile(sfx.archivo)} volume={sfx.volumen} />
      </Sequence>
    ) : null;
  }

  const entra = spring({ frame: frame - fInicio, fps: FPS, config: { damping: 16, stiffness: 185 } });
  const durVisible = overlay.tipo === 'nota-voz' && overlay.grabando ? 7.5 : 5.2;
  const finVisible = Math.min(duracion - 0.12, inicioSeg + durVisible);
  const salidaFinal = interpolate(t, [Math.max(inicioSeg + 0.5, finVisible - 0.45), finVisible], [1, 0], fijar);
  const opacidad = Math.min(1, entra * 1.6) * salidaFinal * (1 - ocultar);

  return (
    <>
      {opacidad > 0.01 && (
        <div
          style={{
            position: 'absolute',
            top: 500,
            left: 72,
            right: 148,
            opacity: opacidad,
            pointerEvents: 'none',
          }}
        >
          {overlay.tipo === 'nota-voz' && (
            <NotaVozOverlay v={overlay} tLocal={tLocal} entra={entra} bandasVoz={bandasVoz} estetica={estetica} />
          )}
          {overlay.tipo === 'notificacion' && <NotificacionOverlay v={overlay} tLocal={tLocal} entra={entra} />}
          {overlay.tipo === 'expediente' && <ExpedienteOverlay v={overlay} tLocal={tLocal} entra={entra} />}
        </div>
      )}
      {sonidos && (
        <Sequence from={fInicio} durationInFrames={FPS * 2} layout="none">
          <Audio src={staticFile(sfx.archivo)} volume={sfx.volumen} />
        </Sequence>
      )}
    </>
  );
};

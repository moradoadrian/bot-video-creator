import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/700.css';
import '@fontsource/jetbrains-mono/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { Escenario } from './components/EscenariosTerror';
import { CapaGrading, filtroEstetica } from './components/TerrorCine';
import { EstiloTerror, GuionTerror, Marca } from './types';

export type PortadaTerrorProps = { guion: GuionTerror; marca: Marca };

const SERIF = '"Cormorant Garamond", Georgia, serif';
const TEXTO = '"Plus Jakarta Sans", system-ui, sans-serif';
const MONO = '"JetBrains Mono", monospace';
const HUESO = '#EDE0C4';
const ROJO = '#FF4D55';

const primeraFoto = (g: GuionTerror): string | undefined => {
  const todas = [...(g.gancho.tomas ?? []), ...g.escenas.flatMap((e) => e.tomas ?? [])];
  return todas.find((t) => !!t.imagen)?.imagen;
};

/** Elige la palabra más inquietante/llamativa del título (número o última palabra larga). */
const elegirPalabra = (palabras: string[]): number => {
  if (palabras.length <= 1) return 0;
  const idxNum = palabras.findIndex((p) => /\d/.test(p));
  if (idxNum >= 0) return idxNum;
  for (let i = palabras.length - 1; i >= 0; i--) {
    if (palabras[i].replace(/[^\p{L}\p{N}]/gu, '').length >= 4) return i;
  }
  return palabras.length - 1;
};

/** Extrae una frase gancho corta para la portada si el guion no define `portada.frase`. */
const fraseTeaser = (g: GuionTerror): string | undefined => {
  if (g.portada?.frase) return g.portada.frase;
  const limpia = g.gancho.narracion.trim();
  if (limpia.length <= 96) return limpia;
  const primeraOracion = limpia.split(/(?<=[.!?])\s+/)[0] ?? limpia;
  if (primeraOracion.length <= 96) return primeraOracion;
  return limpia.slice(0, 90).replace(/\s+\S*$/, '') + '…';
};

/**
 * Portada tipo póster cinematográfico (A24 / VHS / CCTV) para el canal de terror.
 * Todo vive dentro de la zona segura 3:4 del perfil de TikTok (top 290..1580).
 */
export const PortadaTerror: React.FC<PortadaTerrorProps> = ({ guion, marca }) => {
  const estetica: EstiloTerror = guion.estiloVisual?.estetica ?? 'cine';
  const foto = primeraFoto(guion);
  const titulo = guion.portada?.titulo ?? guion.gancho.titulo;
  const frase = fraseTeaser(guion);
  const palabras = titulo.trim().split(/\s+/);
  const idxDest = elegirPalabra(palabras);
  const tamTitulo = titulo.length <= 14 ? 144 : titulo.length <= 24 ? 122 : titulo.length <= 34 ? 104 : 92;
  const etiqueta = guion.etiqueta ?? 'Historia de terror';
  const pieEstetica =
    estetica === 'cctv'
      ? guion.estiloVisual?.camaraEtiqueta || 'CAM-01 · IR NIGHT'
      : estetica === 'vhs'
        ? guion.estiloVisual?.camaraEtiqueta || 'VHS · FOUND FOOTAGE'
        : '35MM · RELATO ORIGINAL';

  return (
    <AbsoluteFill style={{ background: '#050408', overflow: 'hidden' }}>
      {/* Fotografía hero o respaldo SVG */}
      {foto ? (
        <Img
          src={staticFile(foto)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: 'scale(1.06)',
            filter: filtroEstetica(estetica),
          }}
        />
      ) : (
        <Escenario tipo={guion.gancho.escenario} t={2} luz={guion.gancho.luz ?? 'luna'} />
      )}

      {/* Grading óptico debajo de los textos */}
      <CapaGrading estetica={estetica} frameGlobal={24} glitch={0} />

      {/* Viñeta profunda + degradados superior/inferior para que el título domine como póster */}
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse 78% 60% at 50% 40%, transparent 28%, rgba(4,3,8,0.52) 72%, rgba(2,2,5,0.92) 100%)',
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(3,2,6,0.78) 0%, rgba(3,2,6,0.22) 26%, rgba(3,2,6,0.12) 48%, rgba(3,2,6,0.78) 72%, rgba(3,2,6,0.96) 100%)',
        }}
      />

      {/* Marco visor CCTV dentro de la zona segura 3:4 */}
      {estetica === 'cctv' &&
        [
          { top: 280, left: 60, borderTop: '2.5px solid rgba(155,240,180,0.42)', borderLeft: '2.5px solid rgba(155,240,180,0.42)' },
          { top: 280, right: 60, borderTop: '2.5px solid rgba(155,240,180,0.42)', borderRight: '2.5px solid rgba(155,240,180,0.42)' },
          { bottom: 300, left: 60, borderBottom: '2.5px solid rgba(155,240,180,0.42)', borderLeft: '2.5px solid rgba(155,240,180,0.42)' },
          { bottom: 300, right: 60, borderBottom: '2.5px solid rgba(155,240,180,0.42)', borderRight: '2.5px solid rgba(155,240,180,0.42)' },
        ].map((st, idx) => <div key={idx} style={{ position: 'absolute', width: 40, height: 40, ...st }} />)}

      {/* Cabecera superior dentro de la zona segura 3:4 */}
      <div
        style={{
          position: 'absolute',
          top: 320,
          left: 84,
          right: 84,
          display: 'flex',
          alignItems: 'center',
          justifyContent: estetica === 'cine' ? 'center' : 'space-between',
        }}
      >
        {estetica === 'cine' ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <div style={{ width: 66, height: 1.5, background: `linear-gradient(90deg, transparent, ${ROJO})` }} />
            <div
              style={{
                fontFamily: TEXTO,
                fontWeight: 800,
                fontSize: 26,
                letterSpacing: '0.32em',
                color: ROJO,
                textTransform: 'uppercase',
                textShadow: `0 0 20px ${ROJO}88, 0 2px 12px rgba(0,0,0,0.96)`,
              }}
            >
              {etiqueta}
            </div>
            <div style={{ width: 66, height: 1.5, background: `linear-gradient(90deg, ${ROJO}, transparent)` }} />
          </div>
        ) : (
          <>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 12,
                padding: '9px 20px',
                borderRadius: 8,
                background: 'rgba(4, 10, 7, 0.78)',
                border: `1.5px solid ${estetica === 'cctv' ? 'rgba(126,242,154,0.45)' : 'rgba(255,77,85,0.55)'}`,
                fontFamily: MONO,
                fontWeight: 600,
                fontSize: 24,
                letterSpacing: '0.12em',
                color: estetica === 'cctv' ? '#9cf5b2' : '#f4efe6',
              }}
            >
              <span
                style={{
                  width: 11,
                  height: 11,
                  borderRadius: '50%',
                  background: estetica === 'cctv' ? '#7ef29a' : ROJO,
                  boxShadow: `0 0 12px ${estetica === 'cctv' ? '#7ef29a' : ROJO}`,
                }}
              />
              {pieEstetica}
            </div>
            <div
              style={{
                fontFamily: MONO,
                fontWeight: 600,
                fontSize: 24,
                letterSpacing: '0.12em',
                color: estetica === 'cctv' ? 'rgba(180,245,198,0.82)' : 'rgba(244,239,230,0.78)',
                textShadow: '0 2px 10px rgba(0,0,0,0.95)',
              }}
            >
              03:14 AM
            </div>
          </>
        )}
      </div>

      {/* Bloque tipográfico principal (tercio inferior de la zona 3:4, dejando respirar la foto arriba) */}
      <div
        style={{
          position: 'absolute',
          bottom: 330,
          left: 80,
          right: 80,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 24,
        }}
      >
        <div
          style={{
            fontFamily: SERIF,
            fontWeight: 700,
            fontSize: tamTitulo,
            lineHeight: 0.94,
            letterSpacing: '-0.01em',
            color: HUESO,
            textWrap: 'balance',
            textShadow: '0 10px 36px rgba(0,0,0,0.98), 0 2px 8px rgba(0,0,0,0.98)',
          }}
        >
          {palabras.map((p, i) => (
            <React.Fragment key={i}>
              {i > 0 ? ' ' : ''}
              <span
                style={
                  i === idxDest
                    ? {
                        color: ROJO,
                        textShadow: `0 0 40px ${ROJO}88, 0 8px 30px rgba(0,0,0,0.98)`,
                      }
                    : undefined
                }
              >
                {p}
              </span>
            </React.Fragment>
          ))}
        </div>

        {/* Línea divisoria carmesí estilo póster */}
        <div
          style={{
            width: 210,
            height: 2.5,
            background: `linear-gradient(90deg, transparent, ${ROJO}, transparent)`,
            boxShadow: `0 0 18px ${ROJO}88`,
          }}
        />

        {frase && (
          <div
            style={{
              maxWidth: 840,
              padding: '16px 30px',
              borderRadius: 16,
              background: 'rgba(10, 7, 12, 0.72)',
              border: '1px solid rgba(237, 224, 196, 0.16)',
              boxShadow: '0 18px 42px rgba(0,0,0,0.68)',
              fontFamily: TEXTO,
              fontWeight: 700,
              fontSize: 36,
              lineHeight: 1.24,
              color: '#F4EFE6',
              textWrap: 'balance',
            }}
          >
            “{frase}”
          </div>
        )}

        {/* Créditos inferiores discretos (sin @handle) */}
        <div
          style={{
            marginTop: 8,
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            fontFamily: MONO,
            fontWeight: 600,
            fontSize: 21,
            letterSpacing: '0.2em',
            color: 'rgba(237,224,196,0.68)',
            textTransform: 'uppercase',
            textShadow: '0 2px 10px rgba(0,0,0,0.95)',
          }}
        >
          <span>{marca.ctaSecundario || 'Una historia nueva cada noche'}</span>
          <span style={{ color: ROJO }}>·</span>
          <span>{estetica === 'cine' ? '35MM' : estetica.toUpperCase()}</span>
        </div>
      </div>

      {/* Grano fílmico PNG pre-generado para textura de póster impreso */}
      <AbsoluteFill
        style={{
          backgroundImage: `url(${staticFile('grain/grain-0.png')})`,
          backgroundRepeat: 'repeat',
          backgroundSize: '256px 256px',
          mixBlendMode: 'overlay',
          opacity: 0.085,
          pointerEvents: 'none',
        }}
      />
    </AbsoluteFill>
  );
};

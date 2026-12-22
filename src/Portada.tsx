import '@fontsource/bricolage-grotesque/800.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/700.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { AnotacionMano } from './components/AnotacionMano';
import { LogoMarca, buscarMarca } from './components/IconosCodigo';
import { Personaje } from './components/Personaje';
import { LineaCodigo, lenguajeDeArchivo } from './components/Resaltado';
import { panelGlass } from './components/visualComun';
import { EDITORIAL, EDITOR, FONDO, MONO, TABULAR, TENUE, TEXTO, TINTA, TITULO } from './temaCodigo';
import { EscenaCodigo, GuionCodigo, Marca } from './types';

export type PortadaProps = { guion: GuionCodigo; marca: Marca };

const ES_VIDEO = (src?: string) => !!src && /\.(mp4|webm|mov)(\?|$)/i.test(src);

const IMAGEN_DE_ESCENA = (e: EscenaCodigo): string | undefined => {
  const v = e.visual;
  if (!v) return undefined;
  if (v.tipo === 'imagen') return v.imagenes.find((im) => !ES_VIDEO(im.src))?.src;
  if (v.tipo === 'gala') return undefined;
  if (v.tipo === 'dispositivo3d' && !ES_VIDEO(v.imagen)) return v.imagen;
  return undefined;
};

/** Resalta en acento la palabra más llamativa del título (números, siglas o la última palabra larga). */
const elegirPalabraDestacada = (palabras: string[]): number => {
  if (palabras.length <= 1) return 0;
  const idxNum = palabras.findIndex((p) => /\d/.test(p));
  if (idxNum >= 0) return idxNum;
  for (let i = palabras.length - 1; i >= 0; i--) {
    if (palabras[i].replace(/[^\p{L}\p{N}]/gu, '').length >= 4) return i;
  }
  return palabras.length - 1;
};

/** Elige qué palabra usa Instrument Serif Italic en portadas editoriales tech. */
const elegirPalabraEditorial = (palabras: string[], idxDest: number): number => {
  const esAlfabetica = (p: string) => {
    const l = p.replace(/[^\p{L}]/gu, '');
    return l.length >= 4 && !/\d/.test(p) && !/^[A-Z0-9]{2,4}$/.test(p.replace(/[^A-Za-z0-9]/g, ''));
  };
  if (idxDest >= 0 && esAlfabetica(palabras[idxDest])) return idxDest;
  for (let i = palabras.length - 1; i >= 0; i--) {
    if (i !== idxDest && esAlfabetica(palabras[i])) return i;
  }
  return -1;
};

/**
 * Portada editorial de estudio para TikTok/Reels.
 * Todo el contenido vive dentro de la zona segura 3:4 del perfil (y libre en la columna derecha de botones).
 */
export const Portada: React.FC<PortadaProps> = ({ guion, marca }) => {
  const acento = marca.colores[0];
  const acentoSec = marca.colores[1] ?? '#7FD1B9';
  const acentoTer = marca.colores[2] ?? '#B79CFF';
  const titulo = guion.portada?.titulo ?? guion.gancho.titulo;
  const frase = guion.portada?.frase;

  const primeraCodigo = guion.escenas.find((e) => e.codigo);
  const primeraMorph = !primeraCodigo
    ? guion.escenas.find((e) => e.visual?.tipo === 'morph')?.visual
    : undefined;
  const fuenteCodigo = primeraCodigo?.codigo ?? (primeraMorph?.tipo === 'morph' ? primeraMorph.pasos[primeraMorph.pasos.length - 1]?.codigo : undefined);
  const archivoCodigo = primeraCodigo?.archivo ?? (primeraMorph?.tipo === 'morph' ? primeraMorph.archivo : undefined);
  // Una imagen elegida a mano en el guion gana sobre el código de la primera escena
  const lineasCodigo = fuenteCodigo && !guion.portada?.imagen
    ? fuenteCodigo
        .split('\n')
        .filter((l) => l.trim().length > 0)
        .slice(0, 3)
    : [];
  const lenguaje = lenguajeDeArchivo(archivoCodigo ?? (primeraMorph?.tipo === 'morph' ? primeraMorph.lenguaje : undefined) ?? guion.lenguaje);

  const primeraImagen = !lineasCodigo.length
    ? guion.portada?.imagen ?? guion.escenas.map(IMAGEN_DE_ESCENA).find((x): x is string => Boolean(x))
    : undefined;
  const rostro = guion.portada?.rostro;

  const marcaTech =
    buscarMarca([titulo, guion.tema, guion.etiqueta].filter(Boolean).join(' ')) ??
    // El lenguaje del archivo (voice_id.py → python) gana sobre el lenguaje por defecto del canal
    (fuenteCodigo ? buscarMarca(lenguaje) ?? buscarMarca([archivoCodigo, primeraMorph?.tipo === 'morph' ? primeraMorph.lenguaje : undefined, guion.lenguaje].filter(Boolean).join(' ')) : null);

  const vg = guion.gancho.visual;
  const fotoGala = vg?.tipo === 'gala' ? vg.tomas.find((x) => !ES_VIDEO(x.src))?.src : undefined;

  const palabras = titulo.trim().split(/\s+/);
  const idxDest = elegirPalabraDestacada(palabras);
  const idxSerif = elegirPalabraEditorial(palabras, idxDest);
  const tamTitulo = titulo.length <= 14 ? 148 : titulo.length <= 24 ? 122 : titulo.length <= 36 ? 100 : 86;
  const maxLinea = lineasCodigo.reduce((m, l) => Math.max(m, l.length), 1);

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse 95% 48% at 50% -4%, #241B4D 0%, ${FONDO} 56%, #070612 100%)`,
        overflow: 'hidden',
      }}
    >
      {/* Iluminación de estudio: lavado cenital + resplandores morados y del acento */}
      <AbsoluteFill
        style={{
          background: `
            radial-gradient(ellipse 75% 55% at 22% 24%, ${acento}2E 0%, transparent 65%),
            radial-gradient(ellipse 70% 55% at 88% 72%, ${acentoTer}2A 0%, transparent 68%),
            radial-gradient(ellipse 55% 40% at 50% 95%, ${acentoSec}1A 0%, transparent 70%)
          `,
        }}
      />

      {/* Símbolo arquitectónico gigante desenfocado al fondo cuando no hay foto a sangre */}
      {!fotoGala && (
        <div
          style={{
            position: 'absolute',
            right: -60,
            top: 230,
            fontFamily: MONO,
            fontWeight: 700,
            fontSize: 440,
            lineHeight: 0.85,
            letterSpacing: '-0.06em',
            color: acento,
            opacity: 0.055,
            filter: 'blur(2px)',
            transform: 'rotate(-8deg)',
            pointerEvents: 'none',
            userSelect: 'none',
          }}
        >
          {'</>'}
        </div>
      )}

      {/* Grilla de puntos con máscara radial tipo spotlight */}
      <AbsoluteFill
        style={{
          backgroundImage: 'radial-gradient(rgba(244,241,255,0.12) 1.6px, transparent 1.6px)',
          backgroundSize: '42px 42px',
          maskImage: 'radial-gradient(ellipse 82% 70% at 45% 46%, #000 18%, transparent 86%)',
          WebkitMaskImage: 'radial-gradient(ellipse 82% 70% at 45% 46%, #000 18%, transparent 86%)',
        }}
      />

      {fotoGala && (
        <>
          <Img src={staticFile(fotoGala)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
          <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(8,6,18,0.35) 0%, rgba(8,6,18,0.1) 30%, rgba(8,6,18,0.82) 58%, rgba(8,6,18,0.97) 82%)' }} />
        </>
      )}

      {/* Viñeta sutil y textura de grano cinematográfico */}
      <AbsoluteFill
        style={{
          background: 'radial-gradient(ellipse 88% 82% at 50% 48%, transparent 56%, rgba(6,4,16,0.68) 100%)',
          pointerEvents: 'none',
        }}
      />
      <AbsoluteFill
        style={{
          backgroundImage: `url(${staticFile('grain/grain-0.png')})`,
          backgroundRepeat: 'repeat',
          backgroundSize: '256px 256px',
          mixBlendMode: 'overlay',
          opacity: 0.055,
          pointerEvents: 'none',
        }}
      />

      {/* Contenido principal dentro de la zona segura 3:4 del perfil */}
      <div
        style={{
          position: 'absolute',
          top: 330,
          bottom: 330,
          left: 70,
          width: 870,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: fotoGala ? 'flex-end' : 'center',
          gap: 36,
        }}
      >
        {/* Cabecera: etiqueta Dark Glass + logo oficial de la tecnología si aplica */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 14,
              padding: '12px 24px',
              borderRadius: 999,
              background: 'rgba(14, 12, 30, 0.78)',
              border: `1.5px solid ${acento}66`,
              boxShadow: `inset 0 1px 0 rgba(244,241,255,0.2), 0 12px 28px rgba(0,0,0,0.4)`,
              fontFamily: '"JetBrains Mono", monospace',
              fontWeight: 700,
              fontSize: 32,
              color: acento,
              letterSpacing: 0.4,
            }}
          >
            <span
              style={{
                width: 12,
                height: 12,
                borderRadius: '50%',
                background: acento,
                boxShadow: `0 0 14px ${acento}`,
              }}
            />
            // {guion.etiqueta ?? 'JavaScript desde cero'}
          </div>

          {marcaTech && (
            <div
              style={{
                width: 82,
                height: 82,
                borderRadius: 24,
                background: `linear-gradient(145deg, ${acento}2E 0%, rgba(14,12,30,0.9) 100%)`,
                border: `1.5px solid ${acento}77`,
                boxShadow: `inset 0 1px 0 rgba(244,241,255,0.28), 0 16px 34px rgba(0,0,0,0.5), 0 0 28px ${acento}33`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flex: '0 0 auto',
              }}
            >
              <LogoMarca icono={marcaTech} color={acento} size={46} />
            </div>
          )}
        </div>

        {/* Título editorial híbrido: Bricolage Grotesque compacta + palabra clave en Instrument Serif Italic */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div
            style={{
              fontFamily: TITULO,
              fontWeight: 800,
              fontSize: tamTitulo,
              lineHeight: 0.93,
              letterSpacing: '-0.038em',
              color: TINTA,
              textWrap: 'balance',
              textShadow: '0 10px 30px rgba(0,0,0,0.45)',
            }}
          >
            {palabras.map((p, i) => {
              const esDest = i === idxDest;
              const esSerif = i === idxSerif;
              return (
                <React.Fragment key={i}>
                  {i > 0 ? ' ' : ''}
                  <span
                    style={{
                      ...(esSerif
                        ? {
                            fontFamily: EDITORIAL,
                            fontStyle: 'italic',
                            fontWeight: 400,
                            fontSize: '1.15em',
                            letterSpacing: '-0.01em',
                          }
                        : {}),
                      ...(esDest && /\d/.test(p) ? TABULAR : {}),
                      ...(esDest
                        ? {
                            color: acento,
                            textShadow: `0 0 38px ${acento}55, 0 8px 24px rgba(0,0,0,0.45)`,
                          }
                        : {}),
                    }}
                  >
                    {p}
                  </span>
                </React.Fragment>
              );
            })}
          </div>

          <AnotacionMano
            forma="subrayado"
            ancho={Math.min(540, Math.max(240, titulo.length * 18))}
            alto={26}
            color={acento}
            progreso={1}
            grosor={5}
            semilla={41}
          />
        </div>

        {/* Frase secundaria opcional */}
        {frase && (
          <div
            style={{
              alignSelf: 'flex-start',
              fontFamily: TEXTO,
              fontWeight: 700,
              fontSize: 48,
              lineHeight: 1.12,
              letterSpacing: '-0.02em',
              color: TINTA,
              padding: '18px 28px',
              ...panelGlass(acento, true, 22),
            }}
          >
            {frase}
          </div>
        )}

        {/* Ventana Dark Glass con código resaltado (tutoriales) o captura destacada (noticias) */}
        {lineasCodigo.length > 0 && (
          <div
            style={{
              ...panelGlass(acento, false, 26),
              overflow: 'hidden',
              background: `linear-gradient(165deg, rgba(20, 17, 42, 0.94) 0%, ${EDITOR} 100%)`,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '14px 24px',
                borderBottom: '1px solid rgba(244,241,255,0.08)',
                background: 'rgba(244,241,255,0.03)',
              }}
            >
              <div style={{ display: 'flex', gap: 9 }}>
                <span style={{ width: 13, height: 13, borderRadius: '50%', background: '#FF7A8A' }} />
                <span style={{ width: 13, height: 13, borderRadius: '50%', background: '#FFB454' }} />
                <span style={{ width: 13, height: 13, borderRadius: '50%', background: '#7FD1B9' }} />
              </div>
              <span
                style={{
                  fontFamily: '"JetBrains Mono", monospace',
                  fontWeight: 700,
                  fontSize: 22,
                  color: TENUE,
                }}
              >
                {archivoCodigo ?? `${lenguaje}.code`}
              </span>
            </div>
            <div
              style={{
                padding: '24px 28px',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                fontFamily: '"JetBrains Mono", monospace',
                fontWeight: 500,
                fontSize: Math.min(38, Math.max(24, Math.floor(780 / (maxLinea * 0.62)))),
                lineHeight: 1.38,
                fontVariantLigatures: 'none',
                fontFeatureSettings: '"liga" 0, "calt" 0',
                whiteSpace: 'pre',
              }}
            >
              {lineasCodigo.map((l, i) => (
                <div key={i} style={{ display: 'flex', gap: 18 }}>
                  <span style={{ color: 'rgba(156,149,191,0.45)', minWidth: 26, textAlign: 'right' }}>{i + 1}</span>
                  <span>
                    <LineaCodigo linea={l} lenguaje={lenguaje} />
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {!lineasCodigo.length && primeraImagen && (
          <div style={{ position: 'relative' }}>
          <div
            style={{
              ...panelGlass(acento, false, 26),
              overflow: 'hidden',
              background: EDITOR,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 9,
                padding: '12px 22px',
                borderBottom: '1px solid rgba(244,241,255,0.08)',
                background: 'rgba(244,241,255,0.03)',
              }}
            >
              <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#FF7A8A' }} />
              <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#FFB454' }} />
              <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#7FD1B9' }} />
            </div>
            <div style={{ width: '100%', height: 320, position: 'relative', overflow: 'hidden' }}>
              <Img
                src={staticFile(primeraImagen)}
                style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top' }}
              />
            </div>
          </div>
          {rostro && (
            <div
              style={{
                position: 'absolute',
                right: 26,
                bottom: -96,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <div
                style={{
                  width: 196,
                  height: 196,
                  borderRadius: '50%',
                  overflow: 'hidden',
                  border: `6px solid ${acento}`,
                  boxShadow: `0 18px 44px rgba(0,0,0,0.55), 0 0 0 10px rgba(12,10,24,0.85), 0 0 46px ${acento}66`,
                  background: EDITOR,
                }}
              >
                <Img src={staticFile(rostro.src)} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 30%' }} />
              </div>
              <div
                style={{
                  fontFamily: '"JetBrains Mono", monospace',
                  fontWeight: 700,
                  fontSize: 26,
                  color: '#0d0b1c',
                  background: acento,
                  padding: '6px 18px',
                  borderRadius: 999,
                  boxShadow: '0 8px 22px rgba(0,0,0,0.45)',
                }}
              >
                {rostro.nombre}
              </div>
            </div>
          )}
          </div>
        )}

        {/* Firma del creador con el personaje oficial */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 28,
            paddingTop: 8,
          }}
        >
          <Personaje config={marca.personaje} tam={184} acento={acento} quieto />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div
              style={{
                fontFamily: '"Bricolage Grotesque", sans-serif',
                fontWeight: 800,
                fontSize: 44,
                color: TINTA,
                lineHeight: 1,
                letterSpacing: -0.6,
              }}
            >
              {marca.handle}
            </div>
            <div
              style={{
                fontFamily: '"JetBrains Mono", monospace',
                fontWeight: 500,
                fontSize: 24,
                color: TENUE,
              }}
            >
              código &amp; tecnología
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

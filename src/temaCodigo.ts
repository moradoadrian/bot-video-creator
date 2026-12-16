/** Colores y fuentes del canal código, compartidos por sus plantillas. */
export const FONDO = '#15122A';
export const EDITOR = '#0E0C1E';
export const TINTA = '#F4F1FF';
export const TENUE = '#9C95BF';
export const BORDE = 'rgba(244,241,255,0.12)';
export const TITULO = '"Bricolage Grotesque", system-ui, sans-serif';
export const EDITORIAL = '"Instrument Serif", Georgia, serif';
export const MONO = '"JetBrains Mono", ui-monospace, monospace';
export const TEXTO = '"Plus Jakarta Sans", system-ui, sans-serif';

/** Sin ligaduras: un principiante debe ver <= y ++ tal cual se escriben. */
export const SIN_LIGADURAS = { fontVariantLigatures: 'none' as const, fontFeatureSettings: '"liga" 0, "calt" 0' };

/** Números de ancho fijo para relojes, coordenadas y contadores sin vibración horizontal. */
export const TABULAR = { fontVariantNumeric: 'tabular-nums' as const };

/** Atmósferas oscuras sutiles que mantienen la identidad @devmorado sin repetir siempre el mismo fondo. */
export type ClimaFondo = 'indigo' | 'obsidian' | 'emerald' | 'crimson';
export const ATMOSFERAS: Record<ClimaFondo, { base: string; cenit: string; halo: string }> = {
  indigo: { base: '#120F26', cenit: '#241B4D', halo: '#7A5CFF' },
  obsidian: { base: '#0B0D18', cenit: '#1A2040', halo: '#5D8BFF' },
  emerald: { base: '#0A151A', cenit: '#123134', halo: '#3FC8A8' },
  crimson: { base: '#160D1C', cenit: '#35162B', halo: '#FF5E7E' },
};

export const segAFrames = (s: number, fps: number) => Math.round(s * fps);

/**
 * Música de fondo de las oraciones: piano suave y colchón de cuerdas, lento y en mayor,
 * sintetizado aquí mismo para no depender de pistas con derechos. Guarda public/oracion/musica.wav.
 * Dura 100 s para que una oración de 60–90 s nunca tenga que repetirla.
 * Uso: npm run musica:oracion
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { RAIZ } from './lib';

const SR = 44100;
const DURACION = 100;
const COMPAS = 6.4; // segundos por acorde
const buf = new Float32Array(Math.ceil(SR * DURACION));

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

let semilla = 11;
const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;

/** Nota de piano: fundamental y armónicos que se apagan; los agudos se apagan antes. */
function piano(t0: number, midi: number, vol: number, largo = 5) {
  const f = hz(midi);
  const armonicos: [number, number, number][] = [
    [1, 1, 0.55],
    [2, 0.35, 0.9],
    [3, 0.12, 1.4],
    [4, 0.05, 2],
  ];
  const i0 = Math.floor(t0 * SR);
  const n = Math.floor(largo * SR);
  for (let i = 0; i < n && i0 + i < buf.length; i++) {
    const t = i / SR;
    const ataque = Math.min(1, t / 0.008);
    const cola = Math.min(1, (largo - t) / 0.6);
    let s = 0;
    for (const [m, a, d] of armonicos) s += a * Math.sin(2 * Math.PI * f * m * t * (1 + (m - 1) * 0.0004)) * Math.exp(-d * t);
    buf[i0 + i] += s * vol * ataque * cola;
  }
}

/** Colchón de cuerdas: voces un poco desafinadas entre sí que entran y salen muy despacio. */
function cuerdas(t0: number, notas: number[], dur: number, vol: number) {
  const i0 = Math.floor(t0 * SR);
  const n = Math.floor(dur * SR);
  const fases = notas.map(() => [azar() * 6.28, azar() * 6.28]);
  for (let i = 0; i < n && i0 + i < buf.length; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 2.2) * Math.min(1, (dur - t) / 2.2);
    let s = 0;
    notas.forEach((m, k) => {
      const f = hz(m);
      s += Math.sin(2 * Math.PI * f * 0.998 * t + fases[k][0]) * 0.5 + Math.sin(2 * Math.PI * f * 1.002 * t + fases[k][1]) * 0.5;
      s += Math.sin(2 * Math.PI * f * 2 * t) * 0.08;
    });
    buf[i0 + i] += (s / notas.length) * vol * env * (0.92 + 0.08 * Math.sin(2 * Math.PI * 0.18 * t));
  }
}

// Do – La menor – Fa – Sol, en voces abiertas: sereno, sin tensión.
const progresion = [
  { bajo: 36, acorde: [55, 60, 64], arpegio: [72, 67, 76, 72] },
  { bajo: 33, acorde: [57, 60, 64], arpegio: [69, 72, 76, 72] },
  { bajo: 29, acorde: [57, 60, 65], arpegio: [69, 72, 77, 72] },
  { bajo: 31, acorde: [55, 59, 62], arpegio: [67, 71, 74, 79] },
];

const compases = Math.floor((DURACION - 4) / COMPAS);
for (let c = 0; c < compases; c++) {
  const { bajo, acorde, arpegio } = progresion[c % progresion.length];
  const t = 1 + c * COMPAS;
  cuerdas(t - 1.2, acorde, COMPAS + 2.4, 0.11);
  piano(t, bajo + 12, 0.16, 6);
  // Arpegio espaciado; cada tercer compás descansa para dejar aire
  if (c % 3 !== 2) arpegio.forEach((m, k) => piano(t + 0.6 + k * 1.35 + azar() * 0.05, m, 0.075 + azar() * 0.02, 4.5));
}
piano(1 + compases * COMPAS, 48, 0.14, 6);
piano(1 + compases * COMPAS + 0.3, 72, 0.06, 6);

// Sala grande: varios ecos que se apagan, como reverberación
const ecos: [number, number][] = [
  [0.11, 0.28],
  [0.23, 0.2],
  [0.37, 0.15],
  [0.53, 0.1],
  [0.79, 0.07],
];
const seco = Float32Array.from(buf);
for (const [seg, g] of ecos) {
  const d = Math.floor(seg * SR);
  for (let i = d; i < buf.length; i++) buf[i] += seco[i - d] * g + buf[i - d] * g * 0.25;
}

let pico = 0;
for (const s of buf) pico = Math.max(pico, Math.abs(s));
const ganancia = 0.8 / pico;
const finalFade = buf.length - SR * 3;

const datos = Buffer.alloc(44 + buf.length * 2);
datos.write('RIFF', 0);
datos.writeUInt32LE(36 + buf.length * 2, 4);
datos.write('WAVEfmt ', 8);
datos.writeUInt32LE(16, 16);
datos.writeUInt16LE(1, 20);
datos.writeUInt16LE(1, 22);
datos.writeUInt32LE(SR, 24);
datos.writeUInt32LE(SR * 2, 28);
datos.writeUInt16LE(2, 32);
datos.writeUInt16LE(16, 34);
datos.write('data', 36);
datos.writeUInt32LE(buf.length * 2, 40);
buf.forEach((s, i) => {
  const entrada = Math.min(1, i / (SR * 1.5));
  const fade = i > finalFade ? Math.max(0, 1 - (i - finalFade) / (SR * 3)) : 1;
  datos.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s * ganancia * fade * entrada)) * 32767), 44 + i * 2);
});
const dir = path.join(RAIZ, 'public', 'oracion');
mkdirSync(dir, { recursive: true });
writeFileSync(path.join(dir, 'musica.wav'), datos);
console.log(`✔ Música lista: public/oracion/musica.wav (${DURACION} s)`);

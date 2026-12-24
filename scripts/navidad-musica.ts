/**
 * Música del video de Navidad: "Jingle Bells" (dominio público) como cajita musical con cascabeles,
 * sintetizada aquí mismo para no depender de pistas con derechos. Guarda public/navidad/musica.wav.
 * Uso: npx tsx scripts/navidad-musica.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { RAIZ } from './lib';

const SR = 44100;
const BPM = 126;
const BEAT = 60 / BPM;
const DURACION = 34;
const buf = new Float32Array(Math.ceil(SR * DURACION));

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const N: Record<string, number> = { C4: 60, D4: 62, E4: 64, F4: 65, G4: 67, A4: 69, B4: 71, C5: 72, D5: 74, E5: 76, F5: 77, G5: 79, A5: 81, C6: 84 };

// Campana de cajita musical: parciales inarmónicos que se apagan rápido, con un golpe brillante al inicio
function campana(t0: number, midi: number, vol: number, largo = 1.6) {
  const f = hz(midi);
  const parciales: [number, number, number][] = [
    [1, 1, 2.6],
    [2.0, 0.42, 4.5],
    [3.01, 0.2, 7],
    [4.17, 0.12, 10],
    [5.43, 0.06, 14],
  ];
  const i0 = Math.floor(t0 * SR);
  const n = Math.floor(largo * SR);
  for (let i = 0; i < n && i0 + i < buf.length; i++) {
    const t = i / SR;
    const ataque = Math.min(1, t / 0.003);
    let s = 0;
    for (const [m, a, d] of parciales) s += a * Math.sin(2 * Math.PI * f * m * t) * Math.exp(-d * t);
    buf[i0 + i] += s * vol * ataque;
  }
}

// Colchón suave (acordes) con trémolo lento
function colchon(t0: number, notas: number[], dur: number, vol: number) {
  const i0 = Math.floor(t0 * SR);
  const n = Math.floor(dur * SR);
  for (let i = 0; i < n && i0 + i < buf.length; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.25) * Math.min(1, (dur - t) / 0.35);
    let s = 0;
    for (const m of notas) {
      const f = hz(m);
      s += Math.sin(2 * Math.PI * f * t) * 0.6 + Math.sin(2 * Math.PI * f * 2 * t + 0.3) * 0.12;
    }
    buf[i0 + i] += (s / notas.length) * vol * env * (0.85 + 0.15 * Math.sin(2 * Math.PI * 4.2 * t));
  }
}

// Cascabeles: ruido filtrado agudo con varias "bolitas" desfasadas
let semilla = 7;
const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647) * 2 - 1;
function cascabel(t0: number, vol: number) {
  const i0 = Math.floor(t0 * SR);
  const n = Math.floor(0.16 * SR);
  let prev = 0;
  for (let b = 0; b < 3; b++) {
    const off = Math.floor(b * 0.012 * SR);
    for (let i = 0; i < n && i0 + off + i < buf.length; i++) {
      const t = i / SR;
      const r = azar();
      const hp = r - prev; // pasa-altos sencillo
      prev = r;
      const tono = Math.sin(2 * Math.PI * (5200 + b * 900) * t) * 0.5;
      buf[i0 + off + i] += (hp * 0.6 + tono * r) * Math.exp(-34 * t) * vol;
    }
  }
}

// Melodía del coro: [nota, pulsos]
const coroA: [string, number][] = [
  ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5], ['E5', 4],
  ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5], ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
];
const finalA: [string, number][] = [['E5', 1], ['D5', 1], ['D5', 1], ['E5', 1], ['D5', 2], ['G5', 2]];
const finalB: [string, number][] = [['G5', 1], ['G5', 1], ['F5', 1], ['D5', 1], ['C5', 4]];
const melodia = [...coroA, ...finalA, ...coroA, ...finalB];

// Acordes por compás (4 pulsos)
const acordes = [
  [48, 55, 64], [48, 55, 64], [48, 55, 64], [48, 55, 64],
  [53, 57, 65], [48, 55, 64], [50, 57, 62], [43, 55, 62],
  [48, 55, 64], [48, 55, 64], [48, 55, 64], [48, 55, 64],
  [53, 57, 65], [48, 55, 64], [43, 55, 65], [48, 55, 64],
];

const INICIO = 1.2; // un respiro antes de la primera nota
// Introducción: brillitos ascendentes
[N.C5, N.E5, N.G5, N.C6].forEach((m, i) => campana(0.05 + i * 0.22, m, 0.16, 1.4));

let t = INICIO;
for (const [nota, pulsos] of melodia) {
  campana(t, N[nota], 0.32, 1.8);
  campana(t, N[nota] - 12, 0.08, 1.2); // octava baja, da cuerpo
  t += pulsos * BEAT;
}
const fin = t;
acordes.forEach((ac, c) => colchon(INICIO + c * 4 * BEAT, ac, 4 * BEAT + 0.1, 0.09));
// Bajo en el pulso 1 y 3
acordes.forEach((ac, c) => {
  campana(INICIO + c * 4 * BEAT, ac[0] - 12, 0.12, 1.5);
  campana(INICIO + (c * 4 + 2) * BEAT, ac[0] - 12 + 7, 0.09, 1.3);
});
for (let x = INICIO; x < fin; x += BEAT / 2) cascabel(x, (Math.round((x - INICIO) / (BEAT / 2)) % 2 === 0 ? 0.11 : 0.06));
// Acorde final que se queda sonando
[N.C5, N.E5, N.G5, N.C6].forEach((m) => campana(fin, m, 0.16, 3.5));

// Eco suave tipo sala y normalización
const eco = Math.floor(0.19 * SR);
for (let i = eco; i < buf.length; i++) buf[i] += buf[i - eco] * 0.22;
let pico = 0;
for (const s of buf) pico = Math.max(pico, Math.abs(s));
const ganancia = 0.89 / pico;
const finalFade = buf.length - SR * 1.5;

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
  const fade = i > finalFade ? Math.max(0, 1 - (i - finalFade) / (SR * 1.5)) : 1;
  datos.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s * ganancia * fade)) * 32767), 44 + i * 2);
});
const dir = path.join(RAIZ, 'public', 'navidad');
mkdirSync(dir, { recursive: true });
writeFileSync(path.join(dir, 'musica.wav'), datos);
console.log(`  Música lista: ${DURACION}s, melodía termina en ${fin.toFixed(1)}s`);

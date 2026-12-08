/**
 * Crea los sonidos del editor en public/sfx. Son sintetizados aquí mismo, así que no dependen de ninguna licencia.
 * Uso: npm run sonidos
 * Para usarlos: "sonidos": true en config/marca-codigo.json
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { deflateSync } from 'node:zlib';
import { RAIZ } from './lib';

const MUESTRAS = 44100;

const wav = (muestras: number[]) => {
  const datos = Buffer.alloc(muestras.length * 2);
  muestras.forEach((m, i) => datos.writeInt16LE(Math.round(Math.max(-1, Math.min(1, m)) * 32767), i * 2));
  const cab = Buffer.alloc(44);
  cab.write('RIFF', 0);
  cab.writeUInt32LE(36 + datos.length, 4);
  cab.write('WAVEfmt ', 8);
  cab.writeUInt32LE(16, 16);
  cab.writeUInt16LE(1, 20); // PCM
  cab.writeUInt16LE(1, 22); // mono
  cab.writeUInt32LE(MUESTRAS, 24);
  cab.writeUInt32LE(MUESTRAS * 2, 28);
  cab.writeUInt16LE(2, 32);
  cab.writeUInt16LE(16, 34);
  cab.write('data', 36);
  cab.writeUInt32LE(datos.length, 40);
  return Buffer.concat([cab, datos]);
};

const generar = (seg: number, f: (t: number) => number) => Array.from({ length: Math.round(seg * MUESTRAS) }, (_, i) => f(i / MUESTRAS));

// Semilla fija: el archivo sale idéntico cada vez
let semilla = 1;
const ruido = () => {
  semilla = (semilla * 16807) % 2147483647;
  return semilla / 1073741823.5 - 1;
};

const tecla = generar(0.04, (t) => ruido() * Math.exp(-t * 170));
const resultado = generar(0.13, (t) => {
  const tono = t < 0.055 ? 880 : 1175;
  return Math.sin(2 * Math.PI * tono * t) * Math.exp(-(t < 0.055 ? t : t - 0.055) * 32) * 0.7;
});

// Ruido filtrado que se abre y se cierra: el "fuuush" de las transiciones.
// Va después de los otros para no cambiar la secuencia de ruido de la tecla.
const DUR_WHOOSH = 0.4;
let filtrado = 0;
const whoosh = generar(DUR_WHOOSH, (t) => {
  const p = t / DUR_WHOOSH;
  const forma = Math.sin(Math.PI * p);
  filtrado += (0.03 + 0.3 * forma) * (ruido() - filtrado);
  return filtrado * forma ** 2 * 1.8;
});

// Burbuja: un tono que cae rápido. Para cada elemento que aparece en un diagrama.
const pop = generar(0.09, (t) => {
  const fase = 2 * Math.PI * (650 * t - 2200 * t * t); // de 650 Hz hacia abajo
  return Math.sin(fase) * Math.exp(-t * 45) * 0.8;
});

// Éxito: arpegio do–mi–sol con un brillo encima. Cuando la consola termina.
const NOTAS = [1047, 1319, 1568];
const exito = generar(0.5, (t) =>
  NOTAS.reduce((a, f, i) => {
    const t0 = i * 0.075;
    if (t < t0) return a;
    const dt = t - t0;
    return a + (Math.sin(2 * Math.PI * f * dt) + 0.3 * Math.sin(4 * Math.PI * f * dt)) * Math.exp(-dt * 9) * 0.28;
  }, 0),
);

// ── Sonidos de las animaciones (fase 6). Van al final para no cambiar la secuencia de ruido de los anteriores ──

// Vuelta: un clic de madera corto, para cada revisión de un ciclo
const vuelta = generar(0.06, (t) => (Math.sin(2 * Math.PI * 1900 * t) * 0.6 + ruido() * 0.25) * Math.exp(-t * 90));

// Rama: dos notas que suben (la condición decidió). Para cada evaluación de un if
const rama = generar(0.22, (t) => {
  const f = t < 0.08 ? 660 : 990;
  const dt = t < 0.08 ? t : t - 0.08;
  return Math.sin(2 * Math.PI * f * dt) * Math.exp(-dt * 22) * 0.55;
});

// Caída: un golpe grave y suave, cuando un valor aterriza en su caja o una casilla cae
const caida = generar(0.18, (t) => {
  const fase = 2 * Math.PI * (180 * t - 260 * t * t);
  return (Math.sin(fase) * 0.8 + ruido() * 0.12) * Math.exp(-t * 26);
});

// Morph: un barrido que sube con brillo, para la pieza que viaja entre escenas
const DUR_MORPH = 0.45;
const morph = generar(DUR_MORPH, (t) => {
  const p = t / DUR_MORPH;
  const fase = 2 * Math.PI * (300 * t + (1500 * t * t * t) / (3 * DUR_MORPH * DUR_MORPH));
  const forma = Math.sin(Math.PI * p);
  return (Math.sin(fase) * 0.35 + Math.sin(fase * 2.01) * 0.12) * forma;
});

// Brillo: campanitas agudas al azar (con semilla), para las explosiones de partículas
const NOTAS_BRILLO = [2093, 2637, 3136, 3520, 4186];
const toques = Array.from({ length: 7 }, (_, i) => ({ t0: i * 0.045 + ((ruido() + 1) / 2) * 0.02, f: NOTAS_BRILLO[Math.floor(((ruido() + 1) / 2) * NOTAS_BRILLO.length) % NOTAS_BRILLO.length] }));
const brillo = generar(0.6, (t) =>
  toques.reduce((a, { t0, f }) => (t < t0 ? a : a + Math.sin(2 * Math.PI * f * (t - t0)) * Math.exp(-(t - t0) * 14) * 0.13), 0),
);

// ── Producción de noticias. Al final para no cambiar la secuencia de ruido de los anteriores ──

// Impacto: un bombo grave que cae de tono con un chasquido encima, para cada corte entre escenas
const impacto = generar(0.55, (t) => {
  const fase = 2 * Math.PI * (95 * t - 70 * t * t);
  const cuerpo = Math.sin(fase) * Math.exp(-t * 7) * 0.9;
  const chasquido = ruido() * Math.exp(-t * 60) * 0.35;
  return Math.tanh((cuerpo + chasquido) * 1.6) * 0.8;
});

// Cama ambiental tech (12 s en bucle perfecto: todas las frecuencias son múltiplos exactos de 1/12 Hz)
// Acorde cálido Am9 en graves/medios suaves para no competir con la voz humana
const DUR_AMBIENTE = 12;
const VOCES_PAD: { f: number; amp: number; lfo: number; fase: number }[] = [
  { f: 55, amp: 0.28, lfo: 1 / 12, fase: 0 }, // A1 (sub suave)
  { f: 82.5, amp: 0.2, lfo: 2 / 12, fase: 1.1 }, // E2 (quinta)
  { f: 110, amp: 0.18, lfo: 1 / 12, fase: 2.3 }, // A2
  { f: 165, amp: 0.11, lfo: 3 / 12, fase: 0.7 }, // E3
  { f: 196, amp: 0.08, lfo: 2 / 12, fase: 3.8 }, // G3
  { f: 247, amp: 0.06, lfo: 3 / 12, fase: 5.1 }, // B3 (novena)
];
const ambiente = generar(DUR_AMBIENTE, (t) => {
  let suma = 0;
  for (const v of VOCES_PAD) {
    const respira = 0.72 + 0.28 * Math.sin(2 * Math.PI * v.lfo * t + v.fase);
    const deriva = 0.08 * Math.sin(2 * Math.PI * (1 / DUR_AMBIENTE) * t + v.fase);
    suma += Math.sin(2 * Math.PI * v.f * t + deriva) * v.amp * respira;
  }
  return Math.tanh(suma * 1.15) * 0.65;
});

// Cama tensa/oscura (12 s en bucle perfecto) para noticias de seguridad, fallas o alertas
const VOCES_ALERTA: { f: number; amp: number; lfo: number; fase: number }[] = [
  { f: 45, amp: 0.32, lfo: 1 / 12, fase: 0 }, // sub grave oscuro
  { f: 67.5, amp: 0.2, lfo: 2 / 12, fase: 1.4 }, // quinta grave
  { f: 90, amp: 0.16, lfo: 3 / 12, fase: 2.1 },
  { f: 107, amp: 0.1, lfo: 2 / 12, fase: 0.5 }, // tensión menor
  { f: 135, amp: 0.08, lfo: 4 / 12, fase: 3.3 },
];
const ambienteAlerta = generar(DUR_AMBIENTE, (t) => {
  let suma = 0;
  for (const v of VOCES_ALERTA) {
    const respira = 0.65 + 0.35 * Math.sin(2 * Math.PI * v.lfo * t + v.fase);
    suma += Math.sin(2 * Math.PI * v.f * t) * v.amp * respira;
  }
  // Pulso grave sutil cada 1.5 s (8 ciclos exactos en 12 s)
  const latido = Math.pow(0.5 + 0.5 * Math.sin(2 * Math.PI * (8 / DUR_AMBIENTE) * t), 4);
  return Math.tanh((suma + Math.sin(2 * Math.PI * 55 * t) * 0.14 * latido) * 1.1) * 0.62;
});

// Cama tech con micro-pulso rítmico suave (12 s en bucle perfecto, 24 pulsos = 120 BPM exactos)
const ambientePulso = generar(DUR_AMBIENTE, (t) => {
  let suma = 0;
  for (const v of VOCES_PAD) {
    const respira = 0.78 + 0.22 * Math.sin(2 * Math.PI * v.lfo * t + v.fase);
    suma += Math.sin(2 * Math.PI * v.f * t) * v.amp * respira;
  }
  // Pulso electrónico suave a 2 Hz (120 BPM) que da energía sin estorbar la voz
  const ciclo = (t * 2) % 1;
  const kick = Math.sin(2 * Math.PI * (64 * ciclo - 18 * ciclo * ciclo)) * Math.exp(-ciclo * 14) * 0.24;
  return Math.tanh((suma * 0.85 + kick) * 1.1) * 0.64;
});

/** Genera un PNG 256×256 en escala de grises para grano de película real (mucho más rápido que SVG feTurbulence). */
const crcTabla = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf: Buffer) => {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTabla[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunkPng = (tipo: string, datos: Buffer) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(datos.length, 0);
  const tag = Buffer.from(tipo, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([tag, datos])), 0);
  return Buffer.concat([len, tag, datos, crc]);
};
const crearGranoPng = (tam: number, seedInicial: number) => {
  let s = seedInicial;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const filas = Buffer.alloc((tam + 1) * tam);
  for (let y = 0; y < tam; y++) {
    const off = y * (tam + 1);
    filas[off] = 0; // filtro None
    for (let x = 0; x < tam; x++) {
      // Distribución tipo gaussiana suave centrada en 128 para overlay limpio
      const g = (rnd() + rnd() + rnd()) / 3;
      filas[off + 1 + x] = Math.max(0, Math.min(255, Math.round(g * 255)));
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(tam, 0);
  ihdr.writeUInt32BE(tam, 4);
  ihdr[8] = 8; // 8-bit
  ihdr[9] = 0; // grayscale
  const firma = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([firma, chunkPng('IHDR', ihdr), chunkPng('IDAT', deflateSync(filas)), chunkPng('IEND', Buffer.alloc(0))]);
};

const dir = path.join(RAIZ, 'public', 'sfx');
mkdirSync(dir, { recursive: true });
writeFileSync(path.join(dir, 'tecla.wav'), wav(tecla));
writeFileSync(path.join(dir, 'resultado.wav'), wav(resultado));
writeFileSync(path.join(dir, 'whoosh.wav'), wav(whoosh));
writeFileSync(path.join(dir, 'pop.wav'), wav(pop));
writeFileSync(path.join(dir, 'exito.wav'), wav(exito));
writeFileSync(path.join(dir, 'vuelta.wav'), wav(vuelta));
writeFileSync(path.join(dir, 'rama.wav'), wav(rama));
writeFileSync(path.join(dir, 'caida.wav'), wav(caida));
writeFileSync(path.join(dir, 'morph.wav'), wav(morph));
writeFileSync(path.join(dir, 'brillo.wav'), wav(brillo));
// Riser corto cinematográfico (0.65 s): barrido ascendente suave antes de un impacto o revelación
const riser = generar(0.65, (t) => {
  const p = t / 0.65;
  const f = 180 + p * p * 1120;
  const tono = Math.sin(2 * Math.PI * f * t) * 0.28 + Math.sin(2 * Math.PI * f * 1.5 * t) * 0.12;
  const aire = ruido() * 0.14 * p;
  const env = p ** 1.8 * Math.min(1, (0.65 - t) / 0.04);
  return Math.tanh((tono + aire) * env * 1.6) * 0.42;
});

// Sub-drop limpio (0.55 s): golpe grave cinematográfico (115 → 42 Hz) para el frame 0 del gancho
const subdrop = generar(0.55, (t) => {
  const fase = 2 * Math.PI * (42 * t + (73 / 7.5) * (1 - Math.exp(-7.5 * t)));
  const env = Math.min(1, t / 0.008) * Math.exp(-t * 5.2);
  return Math.tanh(Math.sin(fase) * env * 1.6) * 0.62;
});

writeFileSync(path.join(dir, 'impacto.wav'), wav(impacto));
writeFileSync(path.join(dir, 'riser.wav'), wav(riser));
writeFileSync(path.join(dir, 'subdrop.wav'), wav(subdrop));
writeFileSync(path.join(dir, 'ambiente.wav'), wav(ambiente));
writeFileSync(path.join(dir, 'ambiente-alerta.wav'), wav(ambienteAlerta));
writeFileSync(path.join(dir, 'ambiente-pulso.wav'), wav(ambientePulso));

const dirGrano = path.join(RAIZ, 'public', 'grain');
mkdirSync(dirGrano, { recursive: true });
for (let i = 0; i < 4; i++) {
  writeFileSync(path.join(dirGrano, `grain-${i}.png`), crearGranoPng(256, 101 + i * 7919));
}
// ── Canal terror. Generador de ruido propio: no altera la secuencia de los sonidos de arriba ──
let semillaT = 666;
const ruidoT = () => {
  semillaT = (semillaT * 16807) % 2147483647;
  return semillaT / 1073741823.5 - 1;
};
/** Filtro pasa-bajos de un polo sobre ruido: k chico = más grave y oscuro. */
const ruidoGrave = () => {
  let y = 0;
  return (k: number) => (y += k * (ruidoT() - y));
};

// Cama de terror (16 s en bucle perfecto): dos graves desafinados que "laten" entre sí, un tritono lejano y viento.
// Toda frecuencia completa ciclos enteros en 16 s; el viento se genera 1 s de más y se funde con el inicio.
const DUR_TERROR = 16;
const vientoLargo = (() => {
  const f = ruidoGrave();
  return generar(DUR_TERROR + 1, (t) => f(0.012) * (0.6 + 0.4 * Math.sin((2 * Math.PI * t) / 8)));
})();
const nT = DUR_TERROR * MUESTRAS;
const ambienteTerror = generar(DUR_TERROR, (t) => {
  const i = Math.round(t * MUESTRAS);
  // Fundido del segundo sobrante sobre el primero: el bucle no da salto
  const mezcla = i < MUESTRAS ? (i / MUESTRAS) * vientoLargo[i] + (1 - i / MUESTRAS) * vientoLargo[i + nT] : vientoLargo[i];
  const drone = Math.sin(2 * Math.PI * 41.25 * t) * 0.3 + Math.sin(2 * Math.PI * 43.75 * t) * 0.26 + Math.sin(2 * Math.PI * 82.5 * t) * 0.08;
  const lejano = Math.sin(2 * Math.PI * 233.3125 * t) * 0.035 * (0.5 + 0.5 * Math.sin((2 * Math.PI * t) / 16 - 1.2));
  return Math.tanh((drone + lejano + mezcla * 2.4) * 1.1) * 0.6;
});

// Golpe: un estruendo grave que cae de 90 a 28 Hz, con un crujido de ruido al inicio
const golpeTerror = (() => {
  const f = ruidoGrave();
  return generar(1.6, (t) => {
    const fase = 2 * Math.PI * (28 * t + (62 / 5) * (1 - Math.exp(-5 * t)));
    return Math.tanh((Math.sin(fase) * Math.exp(-t * 2.6) * 1.3 + f(0.2) * Math.exp(-t * 18) * 1.6) * 1.4) * 0.9;
  });
})();

// Susurro: ruido oscuro que crece y se va, como algo que pasa muy cerca (sombra y cortes).
// Suave a propósito (pico ≈ -10 dB): la primera versión pegaba en 0 dB y el barrido tapaba la voz.
const susurro = (() => {
  const f = ruidoGrave();
  return generar(1.3, (t) => f(0.025 + 0.04 * Math.sin((Math.PI * t) / 1.3)) * Math.sin((Math.PI * t) / 1.3) ** 3 * 1.1);
})();

// Chirrido de puerta: un tono áspero que se atora y vuelve a correr
const chirrido = generar(1.5, (t) => {
  const tirones = 0.5 + 0.5 * Math.sin(2 * Math.PI * 7 * t + Math.sin(2 * Math.PI * 1.3 * t) * 3);
  const f0 = 340 + 140 * Math.sin(Math.PI * (t / 1.5)) + 25 * Math.sin(2 * Math.PI * 11 * t);
  const fase = 2 * Math.PI * f0 * t;
  const aspero = Math.sin(fase) + 0.5 * Math.sin(2 * fase + 0.4) + 0.3 * Math.sin(3 * fase + 1.1);
  const env = Math.min(1, t / 0.05) * Math.min(1, (1.5 - t) / 0.3);
  return aspero * tirones ** 2 * env * 0.28;
});

// Latido: dos golpes sordos (para figura y ojos)
const latido = generar(1.0, (t) => {
  const golpe = (t0: number, a: number) => (t < t0 ? 0 : Math.sin(2 * Math.PI * 52 * (t - t0)) * Math.exp(-(t - t0) * 16) * a);
  return Math.tanh((golpe(0, 1) + golpe(0.26, 0.75)) * 1.6) * 0.85;
});

// Zumbido eléctrico que se corta: para parpadeo y apagón
const zumbido = generar(0.9, (t) => {
  const corte = Math.sin(2 * Math.PI * 9 * t) > -0.2 || t > 0.6 ? 1 : 0;
  const zz = Math.sign(Math.sin(2 * Math.PI * 120 * t)) * 0.35 + Math.sin(2 * Math.PI * 240 * t) * 0.2 + ruidoT() * 0.05;
  return zz * corte * Math.min(1, t / 0.02) * Math.exp(-t * 2.2) * 0.45;
});

/** Muestras de un WAV PCM 16 bits mono (los de public/sfx/cc0), de -1 a 1. */
const leerWav = (archivo: string) => {
  const b = readFileSync(archivo);
  for (let i = 12; i < b.length; ) {
    const id = b.toString('ascii', i, i + 4);
    const n = b.readUInt32LE(i + 4);
    if (id === 'data') return Array.from({ length: n / 2 }, (_, k) => b.readInt16LE(i + 8 + 2 * k) / 32768);
    i += 8 + n + (n % 2);
  }
  throw new Error(`${archivo}: no tiene datos de audio`);
};
/** Más lento y más grave a la vez (como bajar las revoluciones de una cinta): velocidad 0.75 = 25 % más lento. */
const aVelocidad = (m: number[], velocidad: number) =>
  Array.from({ length: Math.floor(m.length / velocidad) }, (_, i) => {
    const x = i * velocidad;
    const k = Math.floor(x);
    return m[k] + (x - k) * ((m[k + 1] ?? 0) - m[k]);
  });

// Puerta de terror: una puerta de madera real (Kenney, CC0) al 75 % de velocidad, con un crujido al 65 % que entra a 0.25 s.
// Reemplaza al chirrido sintetizado, que sonaba caricaturesco. Si faltan los originales, se queda el chirrido.
const dirCc0 = path.join(dir, 'cc0');
const fuentesPuerta = ['doorOpen_2.wav', 'creak2.wav'].map((f) => path.join(dirCc0, f));
if (fuentesPuerta.every(existsSync)) {
  const [puertaOriginal, crujidoOriginal] = fuentesPuerta.map(leerWav);
  const puerta = aVelocidad(puertaOriginal, 0.75);
  const crujido = aVelocidad(crujidoOriginal, 0.65);
  const desfase = Math.round(0.25 * MUESTRAS);
  const largo = Math.max(puerta.length, desfase + crujido.length);
  const mezcla = Array.from({ length: largo }, (_, i) => (puerta[i] ?? 0) + 0.8 * (crujido[i - desfase] ?? 0));
  const pico = Math.max(...mezcla.map(Math.abs));
  const fundido = Math.round(0.4 * MUESTRAS);
  // Pico a -3 dB y un fundido al final para que no corte en seco
  writeFileSync(path.join(dir, 'terror-puerta.wav'), wav(mezcla.map((v, i) => (v / pico) * 0.7 * Math.min(1, (largo - i) / fundido))));
}

writeFileSync(path.join(dir, 'terror-ambiente.wav'), wav(ambienteTerror));
writeFileSync(path.join(dir, 'terror-golpe.wav'), wav(golpeTerror));
writeFileSync(path.join(dir, 'terror-susurro.wav'), wav(susurro));
writeFileSync(path.join(dir, 'terror-chirrido.wav'), wav(chirrido));
writeFileSync(path.join(dir, 'terror-latido.wav'), wav(latido));
writeFileSync(path.join(dir, 'terror-zumbido.wav'), wav(zumbido));

console.log('✔ Sonidos en public/sfx. Actívalos con "sonidos": true en config/marca-codigo.json (o marca-terror.json)');

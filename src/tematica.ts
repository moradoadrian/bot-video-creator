/**
 * Temática de una noticia: decide el acabado visual (colores de acento, símbolos del fondo,
 * etiqueta y familia de transiciones) sin tocar el contenido. Sin React, para poder probarlo.
 *
 * Se detecta del propio guion (tema, títulos, narración, hashtags y tipos de visual) con palabras
 * clave ponderadas; el guion puede fijarla a mano con `"tematica"`.
 */
import type { ClimaFondo } from './temaCodigo';
import type { GuionCodigo, Visual } from './types';

export const TEMATICAS = ['ia', 'ciberseguridad', 'programacion', 'videojuegos', 'tecnologia'] as const;
export type Tematica = (typeof TEMATICAS)[number];

/** Colores de la marca @devmorado: morado principal, verde y naranja complementarios. */
export const MARCA = {
  morado: '#B79CFF',
  verde: '#7FD1B9',
  naranja: '#FFB454',
  coral: '#FF7A8A',
  azul: '#6CC4FF',
} as const;

/** Cortes disponibles entre bloques (ver src/components/TransicionesCine.tsx). */
export type TipoCorteCine = 'zoom' | 'slide-right' | 'wipe-diag' | 'slide-up' | 'desenfoque' | 'tarjeta' | 'glitch' | 'iris' | 'persiana' | 'cubo' | 'luz';

export type PerfilTematica = {
  /** Texto corto para la etiqueta del gancho y el renglón de cada escena. */
  etiqueta: string;
  /** Acentos de escena, en orden: se alternan los dos primeros; el tercero apoya diagramas. */
  colores: [string, string, string];
  /** Símbolos muy tenues que flotan en el fondo (solo texto ASCII: se leen igual en cualquier fuente). */
  glifos: string[];
  /** Atmósfera del fondo cuando ninguna escena es de alarma. */
  clima: ClimaFondo;
  /** Cortes que van con el tema, en orden de preferencia. */
  cortes: TipoCorteCine[];
};

export const PERFILES: Record<Tematica, PerfilTematica> = {
  ia: {
    etiqueta: 'Inteligencia artificial',
    colores: [MARCA.morado, MARCA.verde, MARCA.naranja],
    glifos: ['AI', 'LLM', '</>', '01', 'GPU', '{ }', 'API'],
    clima: 'indigo',
    cortes: ['desenfoque', 'iris', 'zoom', 'luz', 'tarjeta', 'slide-right'],
  },
  ciberseguridad: {
    etiqueta: 'Ciberseguridad',
    colores: [MARCA.coral, MARCA.morado, MARCA.naranja],
    glifos: ['CVE', '0x7F', '***', 'SSL', '#!', 'ERR', '2FA'],
    clima: 'crimson',
    cortes: ['glitch', 'persiana', 'wipe-diag', 'luz', 'tarjeta', 'slide-up'],
  },
  programacion: {
    etiqueta: 'Programación',
    colores: [MARCA.verde, MARCA.morado, MARCA.naranja],
    glifos: ['</>', '=>', '{ }', 'fn()', '[ ]', '>_', '&&'],
    clima: 'emerald',
    cortes: ['wipe-diag', 'cubo', 'slide-right', 'persiana', 'tarjeta', 'desenfoque'],
  },
  videojuegos: {
    etiqueta: 'Videojuegos',
    colores: [MARCA.naranja, MARCA.morado, MARCA.verde],
    glifos: ['1UP', 'XP', 'HP', 'FPS', 'A', 'B', 'GG'],
    clima: 'obsidian',
    cortes: ['slide-right', 'cubo', 'zoom', 'iris', 'slide-up', 'tarjeta'],
  },
  tecnologia: {
    etiqueta: 'Tecnología',
    colores: [MARCA.morado, MARCA.naranja, MARCA.verde],
    glifos: ['5G', 'GPU', 'USB-C', 'Wi-Fi', 'CPU', 'OS', 'GHz'],
    clima: 'indigo',
    cortes: ['tarjeta', 'iris', 'desenfoque', 'luz', 'slide-right', 'cubo'],
  },
};

/** Minúsculas, sin acentos y con espacios en los bordes para buscar palabras completas. */
export const normalizarTema = (s: string) =>
  ` ${s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9#]+/g, ' ')
    .trim()} `;

/** Palabras clave por tema con su peso. Se buscan como palabras completas (o frases) en el texto normalizado. */
const CLAVES: Record<Exclude<Tematica, 'tecnologia'>, [string, number][]> = {
  ia: [
    ['ia', 3], ['inteligencia artificial', 4], ['chatgpt', 4], ['openai', 3], ['claude', 3], ['anthropic', 3], ['gemini', 3],
    ['llm', 4], ['modelo de lenguaje', 4], ['modelos de lenguaje', 4], ['agente', 2], ['agentes', 2], ['deepseek', 4],
    ['copilot', 3], ['chatbot', 3], ['chatbots', 3], ['nano banana', 4], ['machine learning', 4], ['aprendizaje automatico', 4],
    ['red neuronal', 4], ['redes neuronales', 4], ['prompt', 3], ['grok', 3], ['llama', 2], ['mistral', 3], ['ia generativa', 4],
    ['#ia', 3], ['#inteligenciaartificial', 4],
  ],
  ciberseguridad: [
    ['ciberseguridad', 5], ['ciberataque', 5], ['hackeo', 4], ['hackers', 4], ['hacker', 4], ['filtracion', 4], ['filtra', 3],
    ['vulnerabilidad', 4], ['vulnerabilidades', 4], ['malware', 5], ['ransomware', 5], ['phishing', 5], ['estafa', 3],
    ['estafas', 3], ['fraude', 3], ['contrasena', 3], ['contrasenas', 3], ['cifrado', 3], ['criptografia', 3], ['espionaje', 4],
    ['espia', 3], ['exploit', 5], ['cve', 5], ['parche', 3], ['parches', 3], ['robo de datos', 5], ['datos robados', 5],
    ['privacidad', 2], ['seguridad', 2], ['ataque', 2], ['brecha', 3], ['#ciberseguridad', 5],
  ],
  programacion: [
    ['programacion', 4], ['programador', 4], ['programadores', 4], ['desarrollador', 3], ['desarrolladores', 3], ['codigo', 2],
    ['codigo abierto', 4], ['open source', 4], ['github', 4], ['repositorio', 3], ['php', 4], ['javascript', 4], ['typescript', 4],
    ['python', 4], ['rust', 4], ['laravel', 4], ['framework', 3], ['npm', 4], ['compilador', 4], ['lenguaje de programacion', 5],
    ['api', 2], ['terminal', 2], ['linux', 2], ['#programacion', 5], ['#desarrolloweb', 4],
  ],
  videojuegos: [
    ['videojuego', 5], ['videojuegos', 5], ['gamer', 4], ['gamers', 4], ['gaming', 4], ['gta', 5], ['gta vi', 5],
    ['playstation', 5], ['ps5', 5], ['xbox', 5], ['nintendo', 5], ['switch 2', 5], ['steam', 4], ['game awards', 5],
    ['jugadores', 2], ['consola', 3], ['rockstar', 4], ['fortnite', 5], ['minecraft', 5], ['#videojuegos', 5], ['#gaming', 5],
  ],
};

/** Los tipos de visual también delatan el tema (una terminal casi siempre es de programación). */
const PISTAS_VISUAL: Partial<Record<Visual['tipo'], [Exclude<Tematica, 'tecnologia'>, number]>> = {
  'chat-ia': ['ia', 5],
  terminal: ['programacion', 4],
  repo: ['programacion', 5],
  diff: ['programacion', 5],
  morph: ['programacion', 5],
  gala: ['videojuegos', 2],
};

const cuenta = (texto: string, frase: string) => {
  let n = 0;
  let i = texto.indexOf(` ${frase} `);
  while (i >= 0) {
    n++;
    i = texto.indexOf(` ${frase} `, i + frase.length + 1);
  }
  return n;
};

/** Puntaje de cada tema; el título y el tema pesan el doble que la narración. */
export const puntajesTematica = (g: Pick<GuionCodigo, 'tema' | 'gancho' | 'escenas' | 'cierre' | 'hashtags'> & { descripcion?: string }) => {
  const fuerte = normalizarTema([g.tema, g.gancho.titulo, ...g.escenas.map((e) => e.titulo)].join(' '));
  const debil = normalizarTema(
    [g.gancho.narracion, ...g.escenas.map((e) => e.narracion), g.descripcion ?? '', (g.hashtags ?? []).join(' ')].join(' '),
  );
  const puntos: Record<Tematica, number> = { ia: 0, ciberseguridad: 0, programacion: 0, videojuegos: 0, tecnologia: 0 };
  for (const [tema, claves] of Object.entries(CLAVES) as [Exclude<Tematica, 'tecnologia'>, [string, number][]][]) {
    for (const [frase, peso] of claves) {
      // Con tope por palabra: una palabra repetida diez veces no debe ganarle a varias distintas
      puntos[tema] += Math.min(2, cuenta(fuerte, frase)) * peso * 2 + Math.min(3, cuenta(debil, frase)) * peso;
    }
  }
  for (const v of [g.gancho.visual, ...g.escenas.map((e) => e.visual)]) {
    const pista = v ? PISTAS_VISUAL[v.tipo] : undefined;
    if (pista) puntos[pista[0]] += pista[1];
  }
  return puntos;
};

/** Menos que esto y la noticia se queda como tecnología general. */
const UMBRAL = 10;

/** Tema de un guion de noticias; respeta `tematica` si el guion la trae escrita. */
export const detectarTematica = (g: GuionCodigo): Tematica => {
  if (g.tematica && (TEMATICAS as readonly string[]).includes(g.tematica)) return g.tematica;
  const puntos = puntajesTematica(g);
  const [mejor, valor] = (Object.entries(puntos) as [Tematica, number][]).sort((a, b) => b[1] - a[1])[0];
  return valor >= UMBRAL ? mejor : 'tecnologia';
};

/**
 * Acento de cada bloque (gancho, escenas…, cierre): alterna los dos colores del tema para que el video
 * se sienta de una sola pieza, en lugar de recorrer los cinco colores de la marca.
 */
export const acentosDeBloques = (perfil: PerfilTematica, nBloques: number) =>
  Array.from({ length: nBloques }, (_, i) => (i === 0 || i === nBloques - 1 ? perfil.colores[0] : perfil.colores[(i - 1) % 2]));

/** Paleta de apoyo de un bloque: primero los colores del tema y luego el resto de la marca, sin repetir. */
export const paletaDeBloque = (perfil: PerfilTematica, acento: string, colores: string[]) => {
  const orden = [...perfil.colores, ...colores];
  const sinAcento = orden.filter((c, i) => c !== acento && orden.indexOf(c) === i);
  return sinAcento;
};

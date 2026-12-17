import { clavesDe, normalizar } from './momentos';
import { Palabra, Visual } from './types';

/** Tiempos por carácter tal como los devuelve ElevenLabs en /with-timestamps. */
export type Alineacion = {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
};

export const palabrasDeAlineacion = (a: Alineacion): Palabra[] => {
  const palabras: Palabra[] = [];
  let actual: Palabra | null = null;
  a.characters.forEach((c, i) => {
    if (/\s/.test(c)) {
      actual = null;
      return;
    }
    if (!actual) {
      actual = { texto: '', inicio: a.character_start_times_seconds[i], fin: a.character_end_times_seconds[i] };
      palabras.push(actual);
    }
    actual.texto += c;
    actual.fin = a.character_end_times_seconds[i];
  });
  return palabras;
};

/** Mismo criterio que trozos(): máximo 6 palabras, y corta en la puntuación. */
export const agruparPalabras = (palabras: Palabra[], max = 6): Palabra[][] => {
  const grupos: Palabra[][] = [];
  let cur: Palabra[] = [];
  for (const p of palabras) {
    cur.push(p);
    if (cur.length >= max || (/[.,;:!?]$/.test(p.texto) && cur.length >= 2)) {
      grupos.push(cur);
      cur = [];
    }
  }
  if (cur.length) grupos.push(cur);
  return grupos;
};

/** Palabras que no deben cerrar un grupo: dejarlas al final corta la frase a la mitad ("la venta de" / "datos"). */
const ENLACES = new Set([
  'de', 'del', 'la', 'el', 'los', 'las', 'un', 'una', 'unos', 'unas', 'y', 'o', 'a', 'al', 'en', 'con', 'por', 'para',
  'que', 'su', 'sus', 'tu', 'tus', 'mi', 'se', 'lo', 'le', 'no', 'es', 'muy', 'mas', 'más', 'sin', 'sobre', 'entre', 'como',
]);
const esEnlace = (texto: string) => ENLACES.has(texto.toLowerCase().replace(/[^\p{L}]/gu, ''));

/**
 * Grupos de subtítulo pensados para leerse de un vistazo (noticias): corta en la puntuación, respeta un
 * máximo de palabras y de caracteres, y nunca deja colgando un artículo o preposición al final del grupo.
 */
export const agruparParaLeer = <T extends { texto: string }>(palabras: T[], maxPalabras = 5, maxCaracteres = 26): T[][] => {
  const grupos: T[][] = [];
  let cur: T[] = [];
  const largo = (g: T[]) => g.reduce((a, p) => a + p.texto.length, 0) + Math.max(0, g.length - 1);
  const cerrar = (enPuntuacion = false) => {
    // Pasa los enlaces del final al grupo siguiente, siempre que el grupo conserve al menos una palabra
    const pasan: T[] = [];
    while (!enPuntuacion && cur.length > 1 && esEnlace(cur[cur.length - 1].texto)) pasan.unshift(cur.pop()!);
    if (cur.length) grupos.push(cur);
    cur = pasan;
  };
  for (const p of palabras) {
    if (cur.length && (cur.length >= maxPalabras || largo([...cur, p]) > maxCaracteres)) cerrar();
    cur.push(p);
    if (/[.,;:!?]$/.test(p.texto) && cur.length >= 2) cerrar(true);
  }
  if (cur.length) grupos.push(cur);
  return grupos;
};

/** Índice del último elemento que ya empezó en el segundo t; 0 si aún no empieza ninguno. */
export const indiceActual = <T>(elementos: T[], inicioDe: (e: T) => number, t: number) => {
  let idx = 0;
  elementos.forEach((e, i) => {
    if (inicioDe(e) <= t) idx = i;
  });
  return idx;
};

/** Palabras comunes y conectores que no vale la pena marcar aunque aparezcan en títulos o claves. */
const COMUNES = new Set([
  'con', 'por', 'para', 'del', 'las', 'los', 'una', 'uno', 'unas', 'unos', 'que', 'sus', 'sin', 'mas', 'muy',
  'pero', 'solo', 'asi', 'son', 'fue', 'ser', 'hay', 'eso', 'esa', 'ese', 'nos', 'les', 'era', 'dos', 'tres',
  'cuando', 'donde', 'desde', 'hasta', 'entre', 'sobre', 'porque', 'como', 'cada', 'todo', 'todos', 'toda',
  'todas', 'nada', 'esto', 'este', 'esta', 'estos', 'estas', 'tiene', 'tienen', 'hace', 'hacen', 'sirve',
  'puede', 'pueden', 'ahora', 'aqui', 'tambien', 'cual', 'quien', 'algo', 'explicado', 'facil', 'parte',
  'partes', 'primero', 'segundo', 'segundos', 'minuto', 'the', 'and', 'for', 'with', 'from', 'that', 'this',
]);

/**
 * Palabras que el subtítulo marca con el color de acento: los nombres del código
 * (variables, funciones, palabras reservadas), los elementos del diagrama y las palabras largas del título.
 */
export const palabrasClave = (b: { titulo: string; codigo?: string; visual?: Visual }) => {
  const claves = new Set<string>();
  const de = (texto: string, minimo: number) =>
    normalizar(texto)
      .split(' ')
      .filter((w) => w.length >= minimo && !COMUNES.has(w) && !/^\d+$/.test(w))
      .forEach((w) => claves.add(w));
  // Solo nombres del código, no el texto de comentarios ni de cadenas
  if (b.codigo) de(b.codigo.replace(/\/\/.*$/gm, '').replace(/(["'`]).*?\1/g, ' '), 3);
  if (b.visual) clavesDe(b.visual).forEach((c) => de(c, 3));
  de(b.titulo, 5);
  return claves;
};

/** ¿La palabra dicha es clave? Tolera acentos, signos y el plural, pero ignora conectores comunes. */
export const esClave = (palabra: string, claves: Set<string>) => {
  const w = normalizar(palabra);
  if (!w || COMUNES.has(w)) return false;
  return claves.has(w) || (w.endsWith('s') && claves.has(w.slice(0, -1)));
};

/**
 * Detecta "Power Words" de alto impacto en los subtítulos (números, dinero, porcentajes y palabras
 * de alerta/novedad) para darles un pop de escala y color coral/ámbar estilo Fireship/Vox.
 */
const PALABRAS_FUERTES = new Set([
  'gratis', 'gratuito', 'millones', 'billones', 'prohibido', 'prohibe', 'falla', 'fallas', 'ataque',
  'peligro', 'nunca', 'error', 'errores', 'secreto', 'secretos', 'filtra', 'filtraron', 'alerta',
  'hack', 'hackeo', 'record', 'critico', 'elimina', 'elimino', 'destruye', 'demanda', 'demando',
  'caida', 'exactamente', 'imposible', 'cuidado', 'riesgo', 'rompe', 'oficial', 'falso', 'viral',
  'masivo', 'masiva', 'nuevo', 'nueva', 'cambia', 'cambio', 'nativo', 'nativa',
]);

export const esPalabraFuerte = (texto: string): boolean => {
  if (/[\d$€%]/.test(texto)) return true;
  const limpia = normalizar(texto).replace(/\s+/g, '');
  return limpia.length >= 4 && PALABRAS_FUERTES.has(limpia);
};

import { Palabra, Visual } from './types';

/** Minúsculas, sin acentos ni signos: "¿Node.js?" → "node js". */
export const normalizar = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const tokens = (s: string) => normalizar(s).split(' ').filter(Boolean);

/** Igual, o la palabra dicha empieza con la clave ("valida" ≈ "validan") si la clave no es muy corta. */
const coincide = (dicha: string, clave: string) => dicha === clave || (clave.length >= 4 && dicha.startsWith(clave));

/** Claves de un diagrama, en el orden en que aparecen sus elementos. */
export const clavesDe = (v: Visual): string[] => {
  switch (v.tipo) {
    case 'tarjetas':
      return [...v.items.map((i) => i.clave ?? i.texto), ...(v.etiquetas ? [v.etiquetas.clave ?? v.etiquetas.lista[0]] : [])];
    case 'flujo':
    case 'recorrido':
      return [
        ...v.pasos.map((i) => i.clave ?? i.texto),
        ...(v.regreso ? [v.regreso.clave ?? v.regreso.texto] : []),
        ...(v.final ? [v.final.clave ?? v.final.texto] : []),
      ];
    case 'suma':
      return [...v.partes, v.resultado].map((i) => i.clave ?? i.texto);
    case 'versus':
      return v.lados.map((i) => i.clave ?? i.texto);
    case 'red':
      return [...[v.centro, ...v.nodos].map((i) => i.clave ?? i.texto), ...(v.falla ? [v.falla.clave ?? v.falla.texto] : [])];
    case 'cascada':
      return [...v.fichas, ...(v.final ? [v.final] : [])].map((i) => i.clave ?? i.texto);
    case 'verificar':
      // Cada afirmación aporta dos momentos: cuando aparece y cuando recibe su sello
      return v.items.flatMap((i) => [i.clave ?? i.texto, i.claveVeredicto]);
    case 'imagen':
      // La primera foto ya está al empezar; el logo solo cuenta si trae clave
      return [...v.imagenes.slice(1).map((i) => (i.clave ?? i.texto)!), ...(v.logo?.clave ? [v.logo.clave] : [])];
    case 'gala':
      return v.tomas.slice(1).map((x) => x.clave ?? x.ganador);
    case 'celular':
      return v.notificaciones.map((n) => n.clave ?? n.titulo);
    case 'cifra':
      return [v.clave ?? v.texto];
    case 'titular':
      // La ventana entra cuando se nombra el medio; el marcador, cuando se dice lo subrayado
      return [v.clave ?? v.medio, ...(v.subrayar ? [v.claveSubrayar ?? v.subrayar] : [])];
    case 'grafica':
      return v.barras.map((b) => b.clave ?? b.etiqueta);
    case 'alerta':
      return [v.clave ?? v.titulo];
    case 'terminal':
      return [v.clave];
    case 'tendencia':
      return v.puntos.map((p) => p.clave ?? p.etiqueta);
    case 'escala':
      return v.items.map((x) => x.clave ?? x.etiqueta);
    case 'dispositivo3d':
      return v.clave ? [v.clave] : v.titulo ? [v.titulo] : [];
    case 'diff':
      return v.clave ? [v.clave] : [];
    case 'timeline':
      return v.hitos.map((h) => h.clave ?? h.fecha);
    case 'mapa3d':
      return v.puntos.map((p) => p.clave ?? p.nombre);
    case 'chat-ia':
      return [...(v.clavePrompt ? [v.clavePrompt] : []), ...(v.claveRespuesta ? [v.claveRespuesta] : [])];
    case 'repo':
      return v.clave ? [v.clave] : [];
    case 'cita':
      return v.clave ? [v.clave] : [];
    case 'morph':
      return v.pasos
        .slice(1)
        .map((p) => p.clave)
        .filter((x): x is string => Boolean(x));
  }
};

/**
 * Segundo en que empieza cada palabra de `frase`, que debe venir tal cual de la narración.
 * Con tiempos reales busca la frase completa en lo que dijo la voz; sin ellos, estima por su
 * posición en el texto. null si la frase no está. Las palabras sin letras ("—") toman el tiempo de la anterior.
 */
export const tiemposFrase = (frase: string, narracion: string, duracion: number, palabras?: Palabra[]): number[] | null => {
  const vista = frase.split(/\s+/).filter(Boolean);
  const porVista = vista.map((w) => tokens(w).length);
  const cs = vista.flatMap(tokens);
  if (!cs.length) return null;
  let ts: number[] | null = null;
  if (palabras?.length) {
    const dichas = palabras.flatMap((p) => tokens(p.texto).map((tok) => ({ tok, inicio: p.inicio })));
    for (let k = 0; k + cs.length <= dichas.length && !ts; k++) {
      if (cs.every((x, j) => coincide(dichas[k + j].tok, x))) ts = cs.map((_, j) => dichas[k + j].inicio);
    }
  } else {
    const texto = normalizar(narracion);
    const buscado = cs.join(' ');
    let k = texto.indexOf(buscado);
    while (k > 0 && texto[k - 1] !== ' ') k = texto.indexOf(buscado, k + 1);
    if (k >= 0) {
      let pos = k;
      ts = cs.map((c) => {
        const t = (pos / Math.max(1, texto.length)) * duracion;
        pos += c.length + 1;
        return t;
      });
    }
  }
  if (!ts) return null;
  let i = 0;
  let previo = ts[0];
  return porVista.map((n) => {
    const t = n ? ts![i] : previo;
    i += n;
    previo = t;
    return t;
  });
};

/** Cuánto dura en pantalla el golpe de texto: entra un poco antes de la primera palabra y se queda medio segundo después de la última. */
export const ventanaImpacto = (ts: number[], palabras?: Palabra[]) => {
  const ultima = ts[ts.length - 1];
  // Fin real de la última palabra si hay voz; si no, un tercio de segundo
  const finUltima = palabras?.find((p) => Math.abs(p.inicio - ultima) < 0.001)?.fin ?? ultima + 0.35;
  return { desde: ts[0] - 0.15, hasta: finUltima + 0.55 };
};

/**
 * Segundo en que se dice cada clave. Con tiempos reales de la voz usa las palabras;
 * sin ellos, estima por la posición de la clave en el texto. Las claves se buscan en orden,
 * así que nunca retroceden. Si una no aparece, sale un poco después de la anterior (ok = false).
 */
export const momentosClave = (claves: string[], narracion: string, duracion: number, palabras?: Palabra[]) => {
  const dichas = palabras?.length ? palabras.flatMap((p) => tokens(p.texto).map((tok) => ({ tok, inicio: p.inicio }))) : null;
  const texto = normalizar(narracion);
  const tope = Math.max(0, duracion - 0.4);
  let pos = 0;
  let prev = 0.1;
  return claves.map((c) => {
    const cs = tokens(c);
    let t: number | null = null;
    if (cs.length && dichas) {
      for (let k = pos; k + cs.length <= dichas.length; k++) {
        if (cs.every((x, j) => coincide(dichas[k + j].tok, x))) {
          t = dichas[k].inicio;
          pos = k + cs.length;
          break;
        }
      }
    } else if (cs.length) {
      const buscado = cs.join(' ');
      let k = texto.indexOf(buscado, pos);
      while (k > 0 && texto[k - 1] !== ' ') k = texto.indexOf(buscado, k + 1);
      if (k >= 0) {
        t = (k / Math.max(1, texto.length)) * duracion;
        pos = k + buscado.length;
      }
    }
    const final = Math.min(Math.max(t ?? prev + 0.6, prev), tope);
    prev = final;
    return { t: final, ok: t !== null };
  });
};

/** Momentos en que aparece cada elemento de un visual, un poco antes de que la voz lo diga (igual que VisualVista). */
export const tiemposDeVisual = (v: Visual, narracion: string, duracion: number, palabras?: Palabra[]) =>
  momentosClave(clavesDe(v), narracion, duracion, palabras).map((m) => Math.max(0.05, m.t - 0.15));

/**
 * Cuándo cae el golpe de texto de una escena (noticias), o null si no se muestra:
 * no se dice, o cae encima de un elemento del visual que está apareciendo (taparía lo que la voz señala).
 */
export const ventanaDeImpacto = (
  b: { narracion: string; impacto?: { frase: string; resaltar?: string }; visual?: Visual },
  duracion: number,
  palabras?: Palabra[],
) => {
  if (!b.impacto) return null;
  const ts = tiemposFrase(b.impacto.frase, b.narracion, duracion, palabras);
  if (!ts) return null;
  const { desde, hasta } = ventanaImpacto(ts, palabras);
  if (b.visual && tiemposDeVisual(b.visual, b.narracion, duracion, palabras).some((m) => m > desde && m < hasta)) return null;
  // Nunca encima de la salida hacia la escena siguiente
  return { ...b.impacto, ts, desde, hasta: Math.min(hasta, duracion - 0.35) };
};

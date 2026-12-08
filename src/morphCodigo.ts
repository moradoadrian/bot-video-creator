import { Prism } from 'prism-react-renderer';
import { SINTAXIS, TEMA_DEVMORADO, lenguajeDeArchivo } from './components/Resaltado';

export type TokenPos = {
  id: string;
  texto: string;
  linea: number;
  col: number;
  color: string;
  cursiva?: boolean;
};

export type TransicionToken =
  | { tipo: 'mover'; key: string; texto: string; desde: TokenPos; hasta: TokenPos }
  | { tipo: 'salir'; key: string; texto: string; desde: TokenPos }
  | { tipo: 'entrar'; key: string; texto: string; hasta: TokenPos };

export type PlanMorph = {
  transiciones: TransicionToken[];
  lineasA: number;
  lineasB: number;
  lineasCambiadas: number[];
};

const estiloDeTipos = (tipos: string[], texto: string, lang: string): { color: string; cursiva?: boolean } => {
  if (lang === 'javascript' && (texto === 'console' || texto === 'Math')) {
    return { color: SINTAXIS.objeto };
  }
  let color = SINTAXIS.texto;
  let cursiva = false;
  for (const regla of TEMA_DEVMORADO.styles) {
    if (regla.types.some((t) => tipos.includes(t))) {
      if (regla.style.color) color = regla.style.color;
      if (regla.style.fontStyle === 'italic') cursiva = true;
    }
  }
  return cursiva ? { color, cursiva } : { color };
};

const normalizarCodigo = (codigo: string) => codigo.replace(/\r\n/g, '\n').replace(/\t/g, '  ');

const esBloqueAtomico = (tipos: string[]) =>
  tipos.some((t) => t === 'string' || t === 'char' || t === 'regex' || t === 'comment' || t === 'template-string');

/**
 * Convierte un bloque de código en tokens atómicos con posición exacta (linea, col) y color de sintaxis DevMorado.
 * 100% síncrono y determinista (sin WASM ni medición DOM): ideal para renders frame-by-frame en Remotion.
 */
export const tokenizarCodigo = (codigo: string, lenguaje?: string): TokenPos[] => {
  const limpio = normalizarCodigo(codigo);
  const lang = lenguaje && Prism.languages[lenguaje] ? lenguaje : lenguajeDeArchivo(lenguaje, 'javascript');
  const gramatica = Prism.languages[lang] ?? Prism.languages.javascript;
  const crudos = Prism.tokenize(limpio, gramatica);

  const salida: TokenPos[] = [];
  let linea = 0;
  let col = 0;
  let seq = 0;

  const emitirSegmento = (texto: string, tipos: string[]) => {
    const partes = texto.split('\n');
    for (let p = 0; p < partes.length; p++) {
      if (p > 0) {
        linea++;
        col = 0;
      }
      const seg = partes[p];
      if (!seg) continue;

      // En strings/comentarios conservamos la pieza completa (recortando espacios extremos);
      // en código normal separamos identificadores, números y símbolos para que cada token vuele solo.
      const piezas = esBloqueAtomico(tipos)
        ? seg.match(/\s+|\S+/g) ?? []
        : seg.match(/\s+|[A-Za-z0-9_$]+|=>|===|!==|==|!=|<=|>=|\?\?|\.\.\.|->|::|&&|\|\||[^\sA-Za-z0-9_$]/g) ?? [];

      for (const pieza of piezas) {
        if (/^\s+$/.test(pieza)) {
          col += pieza.length;
          continue;
        }
        const estilo = estiloDeTipos(tipos, pieza, lang);
        salida.push({
          id: `t${seq++}`,
          texto: pieza,
          linea,
          col,
          ...estilo,
        });
        col += pieza.length;
      }
    }
  };

  const caminar = (nodo: string | Prism.Token, tiposPadre: string[]) => {
    if (typeof nodo === 'string') {
      emitirSegmento(nodo, tiposPadre);
      return;
    }
    const alias = Array.isArray(nodo.alias) ? nodo.alias : nodo.alias ? [nodo.alias] : [];
    const tipos = [...tiposPadre, nodo.type, ...alias];
    if (typeof nodo.content === 'string') {
      emitirSegmento(nodo.content, tipos);
    } else if (Array.isArray(nodo.content)) {
      for (const hijo of nodo.content) caminar(hijo, tipos);
    } else if (nodo.content) {
      caminar(nodo.content, tipos);
    }
  };

  for (const n of crudos) caminar(n, []);
  return salida;
};

const esRescatable = (texto: string) => texto.length >= 2 || /^[A-Za-z_$]$/.test(texto);

/**
 * Calcula la transformación óptima token-por-token de `codigoA` a `codigoB`:
 * 1) LCS ponderado por cercanía espacial (maximiza tokens conservados y evita saltos innecesarios de signos).
 * 2) Rescate de identificadores reordenados (si una variable/llamada cambia de línea, vuela a su nuevo lugar).
 */
export const planearMorph = (codigoA: string, codigoB: string, lenguaje?: string): PlanMorph => {
  const A = tokenizarCodigo(codigoA, lenguaje);
  const B = tokenizarCodigo(codigoB, lenguaje);
  const m = A.length;
  const n = B.length;

  const dp = new Int32Array((m + 1) * (n + 1));
  const idx = (i: number, j: number) => i * (n + 1) + j;

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      let mejor = Math.max(dp[idx(i + 1, j)], dp[idx(i, j + 1)]);
      if (A[i].texto === B[j].texto) {
        const dist = Math.abs(A[i].linea - B[j].linea) * 18 + Math.abs(A[i].col - B[j].col) * 2;
        const puntual = 1000 - Math.min(260, dist) + dp[idx(i + 1, j + 1)];
        if (puntual > mejor) mejor = puntual;
      }
      dp[idx(i, j)] = mejor;
    }
  }

  const emparejadoA = new Int32Array(m).fill(-1);
  const emparejadoB = new Int32Array(n).fill(-1);

  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (A[i].texto === B[j].texto) {
      const dist = Math.abs(A[i].linea - B[j].linea) * 18 + Math.abs(A[i].col - B[j].col) * 2;
      const puntual = 1000 - Math.min(260, dist) + dp[idx(i + 1, j + 1)];
      if (dp[idx(i, j)] === puntual) {
        emparejadoA[i] = j;
        emparejadoB[j] = i;
        i++;
        j++;
        continue;
      }
    }
    if (dp[idx(i + 1, j)] >= dp[idx(i, j + 1)]) i++;
    else j++;
  }

  // Paso 2: rescatar identificadores/tokens significativos que cambiaron de orden entre líneas
  const candidatos: { ia: number; ib: number; dist: number }[] = [];
  for (let ia = 0; ia < m; ia++) {
    if (emparejadoA[ia] !== -1 || !esRescatable(A[ia].texto)) continue;
    for (let ib = 0; ib < n; ib++) {
      if (emparejadoB[ib] !== -1 || A[ia].texto !== B[ib].texto) continue;
      const dist = Math.abs(A[ia].linea - B[ib].linea) * 12 + Math.abs(A[ia].col - B[ib].col);
      candidatos.push({ ia, ib, dist });
    }
  }
  candidatos.sort((x, y) => x.dist - y.dist);
  for (const c of candidatos) {
    if (emparejadoA[c.ia] !== -1 || emparejadoB[c.ib] !== -1) continue;
    emparejadoA[c.ia] = c.ib;
    emparejadoB[c.ib] = c.ia;
  }

  const transiciones: TransicionToken[] = [];
  const lineasTocadas = new Set<number>();

  for (let ia = 0; ia < m; ia++) {
    const ib = emparejadoA[ia];
    if (ib !== -1) {
      const desde = A[ia];
      const hasta = B[ib];
      transiciones.push({ tipo: 'mover', key: `m-${ia}-${ib}`, texto: hasta.texto, desde, hasta });
      if (desde.linea !== hasta.linea) lineasTocadas.add(hasta.linea + 1);
    } else {
      transiciones.push({ tipo: 'salir', key: `s-${ia}`, texto: A[ia].texto, desde: A[ia] });
    }
  }

  for (let ib = 0; ib < n; ib++) {
    if (emparejadoB[ib] === -1) {
      transiciones.push({ tipo: 'entrar', key: `e-${ib}`, texto: B[ib].texto, hasta: B[ib] });
      lineasTocadas.add(B[ib].linea + 1);
    }
  }

  const lineasA = normalizarCodigo(codigoA).split('\n').length;
  const lineasB = normalizarCodigo(codigoB).split('\n').length;

  return {
    transiciones,
    lineasA,
    lineasB,
    lineasCambiadas: [...lineasTocadas].sort((a, b) => a - b),
  };
};

/** Calcula el tamaño óptimo de fuente y altura de línea para que todos los pasos quepan sin desbordar. */
export const medidasMorph = (pasos: { codigo: string }[], anchoDisponible: number, altoDisponible: number) => {
  let maxLineas = 1;
  let maxCols = 1;
  for (const p of pasos) {
    const lineas = normalizarCodigo(p.codigo).split('\n');
    maxLineas = Math.max(maxLineas, lineas.length);
    for (const l of lineas) maxCols = Math.max(maxCols, l.length);
  }
  const anchoCodigo = Math.max(300, anchoDisponible - 110);
  const altoCodigo = Math.max(180, altoDisponible);
  // 1ch en JetBrains Mono ≈ 0.605 * fontSize
  const porAncho = Math.floor(anchoCodigo / (Math.max(18, maxCols) * 0.615));
  const porAlto = Math.floor(altoCodigo / (Math.max(3, maxLineas) * 1.54));
  const tamFuente = Math.max(21, Math.min(36, porAncho, porAlto));
  const altoLinea = Math.round(tamFuente * 1.52);
  return { tamFuente, altoLinea, maxLineas, maxCols };
};

/**
 * Calcula los segundos de inicio de cada transición (0→1, 1→2, ...), respetando claves cuando existen
 * y garantizando separación mínima para que cada transformación se disfrute sin atropellarse.
 */
export const tiemposMorph = (pasos: { clave?: string }[], ms: number[], duracionSeg: number): number[] => {
  const numTrans = Math.max(0, pasos.length - 1);
  if (numTrans === 0) return [];
  const res: number[] = [];
  let idxMs = 0;
  for (let k = 1; k < pasos.length; k++) {
    const porDefecto = duracionSeg * (k / pasos.length);
    let t = pasos[k].clave && idxMs < ms.length ? ms[idxMs++] : porDefecto;
    const minT = k === 1 ? 0.6 : res[res.length - 1] + 1.35;
    const maxT = Math.max(minT, duracionSeg - 1.1 * (pasos.length - k));
    t = Math.min(Math.max(t, minT), maxT);
    res.push(t);
  }
  return res;
};

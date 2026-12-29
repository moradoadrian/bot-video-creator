/** Pruebas sin red ni créditos. Uso: npm test */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parsearFeed } from './noticias';
import { inicioDePasos, pasoActual, recortar, tiemposDePasos } from '../src/depurador';
import { anguloMarcador, momentosPartes, valorVisible, vueltasDeConsola } from '../src/animaciones/ciclo';
import { planAnimacion, planCiclo, ritmoConAnimacion } from '../src/animaciones/plan';
import { anclasDeClaves, lineasDeConsola, tiemposPorPasos } from '../src/animaciones/pasos';
import {
  calcularArreglo,
  calcularCiclo,
  calcularCondicion,
  calcularFuncion,
  calcularObjeto,
  calcularVariable,
  elementosDe,
  partesDeNivel,
  propiedadesDe,
} from './animaciones';
import { medidasEditor } from '../src/medidas';
import { squash } from '../src/components/Movimiento';
import { Gesto, limpiarGestos, parpadeo, poseEn } from '../src/personaje';
import { botonSeguir, insignia, piezaLlegada, piezaSalida, rayaGancho } from '../src/transiciones';
import { ALTO_VENTANA, TRANSICION, camaraEscenario, encuadre, limpiarTomas, mundoDe, pesoFoco, viaja } from '../src/escenario';
import { agruparPalabras, indiceActual, palabrasDeAlineacion } from '../src/subtitulos';
import { clavesDe, momentosClave } from '../src/momentos';
import { duracionTecleo, iniciosDeLinea, lineaDelCursor, momentosDeTecla, visiblesPorLinea } from '../src/tecleo';
import { esClave, palabrasClave } from '../src/subtitulos';
import { golpesDeCamara, SEPARACION_MIN, ZOOM_ENTRADA, ZOOM_GOLPE, ZOOM_LENTO, zoomCamara } from '../src/camara';
import { CicloCalculado, EscenaCodigo, FuncionCalculada, GuionCodigo, PasoTraza, Traza } from '../src/types';
import { efectosEleven } from './lib';
import { EFECTOS_TERROR } from './efectos';
import { agregarTrazas, canalDe, choquesDeImpacto, conReintentos, ejecutar, leerGuion, palabrasNarracion, parsearGuion, problemaDeLargoTerror, slugify, verificarCodigo, verificarOracion, verificarTerror, verificarVisuales, vozDeCanal, COMPOSICION } from './lib';
import { formatoValor, trazar } from './traza';
import { camaraEn, geometria, llavesCamara, paqueteEn, planoCerrado, planoGeneral, tiemposRecorrido } from '../src/recorrido';

const escena = (e: Partial<EscenaCodigo>): EscenaCodigo => ({ titulo: 'Prueba', narracion: 'Texto', ...e });
const contiene = (avisos: string[], texto: string) => avisos.some((a) => a.includes(texto));

test('slugify quita acentos y signos', () => {
  assert.equal(slugify('¿Qué pasa en cada vuelta de un ciclo for?'), 'que-pasa-en-cada-vuelta-de-un-ciclo-for');
});

test('ejecutar captura console.log y detecta bucles infinitos', () => {
  assert.equal(ejecutar('for (let i = 0; i < 2; i++) console.log(i);').salida, '0\n1');
  assert.equal(ejecutar('while (true) {}').timeout, true);
});

test('verificarCodigo acepta una salida correcta', () => {
  assert.deepEqual(verificarCodigo([escena({ codigo: 'console.log(1);', salida: '1' })], false), []);
});

test('verificarCodigo corrige una salida equivocada', () => {
  const e = escena({ codigo: 'console.log(1);', salida: '2' });
  assert.ok(contiene(verificarCodigo([e], true), 'no coincide'));
  assert.equal(e.salida, '1');
});

test('verificarCodigo avisa si hay salida escrita pero el código no imprime', () => {
  assert.ok(contiene(verificarCodigo([escena({ codigo: 'let a = 1;', salida: '1' })], false), 'no coincide'));
});

test('verificarCodigo respeta la salida escrita de un bucle infinito', () => {
  assert.deepEqual(verificarCodigo([escena({ codigo: 'while (true) {}', salida: '... nunca termina' })], false), []);
});

test('verificarCodigo avisa si la consola taparía el subtítulo', () => {
  const codigo = Array.from({ length: 10 }, (_, i) => `console.log(${i});`).join('\n');
  const salida = Array.from({ length: 10 }, (_, i) => i).join('\n');
  assert.ok(contiene(verificarCodigo([escena({ codigo, salida })], false), 'tapan el subtítulo'));
});

test('verificarCodigo avisa si resaltar apunta a una línea inexistente', () => {
  assert.ok(contiene(verificarCodigo([escena({ codigo: 'let a = 1;', resaltar: [5] })], false), 'no existen'));
});

test('verificarCodigo no ejecuta el código ilustrativo, pero sí revisa que quepa', () => {
  assert.deepEqual(verificarCodigo([escena({ codigo: '<button>{{ n }}</button>', archivo: 'Contador.vue' })], false), []);
  assert.ok(contiene(verificarCodigo([escena({ codigo: '<a>', archivo: 'a.vue', resaltar: [5] })], false), 'no existen'));
});

test('medidasEditor agranda el código corto y respeta el mínimo en el largo', () => {
  assert.ok(medidasEditor(['let a = 1;'], 0).fs > 38);
  assert.equal(medidasEditor(['x'.repeat(35)], 0).fs, 38);
});

test('palabrasDeAlineacion arma palabras con sus tiempos', () => {
  const texto = 'Hola mundo';
  const palabras = palabrasDeAlineacion({
    characters: [...texto],
    character_start_times_seconds: [...texto].map((_, i) => i / 10),
    character_end_times_seconds: [...texto].map((_, i) => (i + 1) / 10),
  });
  assert.deepEqual(palabras.map((p) => p.texto), ['Hola', 'mundo']);
  assert.equal(palabras[1].inicio, 0.5);
  assert.equal(palabras[1].fin, 1);
});

test('agruparPalabras corta en la puntuación y a las 6 palabras', () => {
  const p = (texto: string) => ({ texto, inicio: 0, fin: 0 });
  const grupos = agruparPalabras(['Hola', 'mundo.', 'a', 'b', 'c', 'd', 'e', 'f', 'g'].map(p));
  assert.deepEqual(grupos.map((g) => g.length), [2, 6, 1]);
});

test('indiceActual elige lo último que ya empezó', () => {
  const inicios = [0, 1, 2];
  assert.equal(indiceActual(inicios, (x) => x, -1), 0);
  assert.equal(indiceActual(inicios, (x) => x, 1.5), 1);
  assert.equal(indiceActual(inicios, (x) => x, 9), 2);
});

test('conReintentos reintenta lo temporal y se detiene en lo definitivo', async () => {
  let veces = 0;
  const ok = await conReintentos(
    async () => {
      if (++veces < 3) throw new Error('temporal');
      return 'listo';
    },
    () => true,
    { esperaMs: 1 },
  );
  assert.equal(ok, 'listo');
  assert.equal(veces, 3);

  veces = 0;
  await assert.rejects(
    conReintentos(
      async () => {
        veces++;
        throw new Error('definitivo');
      },
      () => false,
      { esperaMs: 1 },
    ),
  );
  assert.equal(veces, 1);
});

const trazaDe = (codigo: string): Traza => {
  const { traza, error } = trazar(codigo);
  if (!traza) throw new Error(`${error} en:\n${codigo}`);
  return traza;
};
const lineasDe = (t: Traza) => t.pasos.map((p) => p.linea);
const variable = (p: PasoTraza, nombre: string) => p.grupos.flatMap((g) => g.variables).find((v) => v.nombre === nombre)?.valor;

test('trazar sigue un for e incluye la revisión que lo termina', () => {
  const t = trazaDe('for (let i = 0; i < 2; i++) {\n  console.log(i);\n}');
  assert.deepEqual(lineasDe(t), [1, 2, 1, 2, 1, 0]);
  assert.equal(variable(t.pasos[4], 'i'), '2');
  assert.deepEqual(t.salida, ['0', '1']);
  assert.equal(t.pasos[t.pasos.length - 1].nSalida, 2);
});

test('cada paso ya muestra el efecto de su línea', () => {
  const t = trazaDe('let a = 1;\na++;\nconsole.log(a);');
  assert.deepEqual(lineasDe(t), [1, 2, 3, 0]);
  assert.equal(variable(t.pasos[0], 'a'), '1');
  assert.equal(variable(t.pasos[1], 'a'), '2');
  assert.equal(t.pasos[2].nSalida, 1);
});

test('una línea que llama a una función vuelve a resaltarse cuando regresa', () => {
  const t = trazaDe('function f() {\n  return 1;\n}\nconsole.log(f());\nconsole.log(2);');
  assert.deepEqual(lineasDe(t), [4, 2, 4, 5, 0]);
  assert.deepEqual(t.pasos.map((p) => p.nSalida), [0, 0, 1, 2, 2]);
});

test('una llamada recursiva en la misma línea no se confunde con su efecto', () => {
  const t = trazaDe('function f(n) {\n  if (n === 0) return;\n  f(n - 1);\n}\nf(1);');
  assert.deepEqual(lineasDe(t), [5, 2, 3, 2, 3, 5, 0]);
});

test('trazar marca como recordada la variable de una función que ya terminó', () => {
  const t = trazaDe(`function crear() {
  let cuenta = 0;
  return function () {
    cuenta++;
    return cuenta;
  };
}
const contar = crear();
contar();
contar();`);
  const dentro = t.pasos.filter((p) => p.linea === 5);
  assert.deepEqual(dentro.map((p) => variable(p, 'cuenta')), ['1', '2']);
  assert.ok(dentro.every((p) => p.grupos.some((g) => g.recordada && g.etiqueta === 'crear')));
  // Mientras crear() corre, la variable todavía no es un recuerdo.
  const creando = t.pasos.find((p) => p.linea === 3) as PasoTraza;
  assert.ok(creando.grupos.every((g) => !g.recordada));
  // Afuera no se ve: solo reaparece dentro de la función que la recuerda.
  assert.equal(variable(t.pasos[t.pasos.length - 1], 'cuenta'), undefined);
});

test('trazar distingue var y let en un closure dentro de un ciclo', () => {
  const codigo = (tipo: string) => `const f = [];\nfor (${tipo} i = 0; i < 2; i++) {\n  f.push(() => i);\n}\nconsole.log(f[0]());\nconsole.log(f[1]());`;
  assert.deepEqual(trazaDe(codigo('var')).salida, ['2', '2']);
  const conLet = trazaDe(codigo('let'));
  assert.deepEqual(conLet.salida, ['0', '1']);
  assert.ok(conLet.pasos.some((p) => p.grupos.some((g) => g.etiqueta === 'for' && g.recordada)));
});

test('trazar conserva la salida de ejemplos con sintaxis variada', () => {
  const ejemplos = [
    'for (let i = 0; i < 2; i++) console.log(i);',
    'if (1 > 2) console.log("a"); else console.log("b");',
    'const f = () => ({ a: 1 });\nconsole.log(f());',
    'const g = (x) => (x, x + 1);\nconsole.log(g(1));',
    'for (const x of [1, 2]) console.log(x);',
    'for (const k in { a: 1 }) { console.log(k); }',
    'let n = 0;\nwhile (n < 2) n++;\ndo { n--; } while (n > 0);\nconsole.log(n);',
    'switch (1) {\n  case 1: { console.log("uno"); break; }\n  default: console.log("otro");\n}',
    'try { throw new Error("x"); } catch (e) { console.log(e.message); } finally { console.log("fin"); }',
    'class A {\n  constructor(n) { this.n = n; }\n  doble() { return this.n * 2; }\n}\nconsole.log(new A(2).doble());',
    'class B extends Array {\n  constructor() { super(); this.push(1); }\n}\nconsole.log(new B().length);',
    'function h(){return 1}console.log(h());',
    'const { a, b: [c] } = { a: 1, b: [2] };\nconsole.log(a, c);',
    'fuera: for (let i = 0; i < 3; i++) {\n  for (;;) { if (i === 1) break fuera; continue fuera; }\n}\nconsole.log("fin");',
    'function r(n) { return n <= 1 ? 1 : n * r(n - 1); }\nconsole.log(r(4));',
    'console.log(1); // comentario final',
  ];
  for (const codigo of ejemplos) assert.equal(trazaDe(codigo).salida.join('\n'), ejecutar(codigo).salida, codigo);
});

test('trazar conserva la salida de los guiones reales del canal', () => {
  const slugs = ['el-ciclo-for-en-javascript-explicado-facil', 'por-que-tu-for-da-una-vuelta-de-mas-o-de-menos', 'que-pasa-en-cada-vuelta-de-un-ciclo-for', 'closures-sin-misterio'];
  for (const slug of slugs) {
    for (const e of (leerGuion(slug) as any).escenas as EscenaCodigo[]) {
      const real = e.codigo ? ejecutar(e.codigo) : null;
      if (real && !real.timeout && !real.error) assert.equal(trazaDe(e.codigo as string).salida.join('\n'), real.salida);
    }
  }
});

test('trazar reporta lo que no puede seguir sin romperse', () => {
  assert.match(trazar('while (true) {}').error ?? '', /no termina|pasos/);
  assert.match(trazar('let i = 0;\nwhile (true) {\n  i++;\n}').error ?? '', /pasos/);
  assert.match(trazar('async function f() {}').error ?? '', /async/);
  assert.match(trazar('esto no es javascript').error ?? '', /SyntaxError/);
});

test('formatoValor nombra las funciones y resume objetos', () => {
  assert.equal(formatoValor(() => 1), 'función');
  assert.equal(formatoValor([() => 1, 2]), '[ƒ, 2]');
  assert.equal(formatoValor({ a: 'x' }), '{a: "x"}');
  const ciclo: any[] = [];
  ciclo.push(ciclo);
  assert.ok(formatoValor(ciclo).includes('…'));
  assert.equal(recortar('abc', 'x'.repeat(30)).length, 16);
});

const trazaSimple: Traza = { salida: [], pasos: [1, 2, 3, 2, 0].map((linea) => ({ linea, en: 'programa', grupos: [], nSalida: 0 })) };

test('tiemposDePasos reparte parejo sin marcas y siempre avanza', () => {
  const { tiempos, problemas } = tiemposDePasos(trazaSimple, [], 'Texto', 10, 1);
  assert.deepEqual(problemas, []);
  assert.equal(tiempos.length, 5);
  assert.equal(tiempos[0], 1);
  assert.ok(Math.abs(tiempos[4] - 9.6) < 1e-9);
  assert.ok(tiempos.every((t, i) => i === 0 || t > tiempos[i - 1]));
  assert.equal(pasoActual(tiempos, 0.5), -1);
  assert.equal(pasoActual(tiempos, 99), 4);
});

test('tiemposDePasos fija el paso cuando la voz dice la frase', () => {
  const narracion = 'uno dos tres cuatro';
  const palabras = narracion.split(' ').map((texto, i) => ({ texto, inicio: i * 2, fin: i * 2 + 1 }));
  const { tiempos, problemas } = tiemposDePasos(trazaSimple, [{ frase: 'tres', linea: 2, vez: 2 }], narracion, 8, 0, palabras);
  assert.deepEqual(problemas, []);
  assert.equal(tiempos[3], 4); // la segunda vez que corre la línea 2
});

test('tiemposDePasos reporta marcas que no sirven y no se rompe', () => {
  const { tiempos, problemas } = tiemposDePasos(
    trazaSimple,
    [
      { frase: 'no existe', linea: 1 },
      { frase: 'cuatro', linea: 9 },
      { frase: 'cuatro', linea: 3 },
      { frase: 'uno', linea: 2, vez: 2 },
    ],
    'uno dos tres cuatro',
    8,
    0,
  );
  assert.equal(problemas.length, 3);
  assert.ok(contiene(problemas, 'no está en la narración'));
  assert.ok(contiene(problemas, 'no se ejecuta'));
  assert.ok(contiene(problemas, 'fuera de orden'));
  assert.equal(tiempos.length, 5);
  assert.ok(tiempos.every((t) => Number.isFinite(t)));
});

test('verificarCodigo avisa sobre una marca rota en una escena animada', () => {
  const avisos = verificarCodigo([escena({ codigo: 'console.log(1);', salida: '1', depurar: { marcas: [{ frase: 'nada', linea: 1 }] } })], false, [5]);
  assert.ok(contiene(avisos, 'no está en la narración'));
});

test('parsearGuion conserva la portada opcional', () => {
  const g: any = parsearGuion({
    canal: 'codigo',
    lenguaje: 'javascript',
    slug: 'prueba',
    tema: 'Prueba',
    gancho: { titulo: 'a', narracion: 'b' },
    cierre: { titulo: 'a', narracion: 'b' },
    descripcion: '',
    hashtags: [],
    escenas: [1, 2, 3].map(() => ({ titulo: 'a', narracion: 'b' })),
    portada: { frase: 'Entiéndelo de una vez' },
  });
  assert.equal(g.portada.frase, 'Entiéndelo de una vez');
});

const guionCodigo = (extra: any = {}) => ({
  canal: 'codigo',
  lenguaje: 'javascript',
  slug: 'prueba',
  tema: 'Prueba',
  gancho: { titulo: 'a', narracion: 'b' },
  cierre: { titulo: 'a', narracion: 'b' },
  descripcion: '',
  hashtags: [],
  escenas: [1, 2, 3].map(() => ({ titulo: 'a', narracion: 'b' })),
  ...extra,
});

test('momentosClave estima por posición en el texto y respeta el orden', () => {
  const m = momentosClave(['Frontend', 'Backend', 'nada'], 'Primero el Frontend y luego el Backend.', 10);
  assert.ok(m[0].ok && m[1].ok && !m[2].ok);
  assert.ok(m[0].t < m[1].t && m[1].t <= m[2].t);
});

test('momentosClave usa los tiempos reales de la voz y tolera acentos y signos', () => {
  const palabras = ['Usa', 'Node.js', 'y', 'después', 'Imágenes.'].map((texto, i) => ({ texto, inicio: i, fin: i + 0.5 }));
  const m = momentosClave(['node', 'imagenes'], 'Usa Node.js y después Imágenes.', 5, palabras);
  assert.deepEqual(m.map((x) => x.t), [1, 4]);
});

test('parsearGuion acepta un visual y rechaza codigo y visual en la misma escena', () => {
  const visual = { tipo: 'suma', partes: [{ texto: 'A' }, { texto: 'B' }], resultado: { texto: 'C', icono: 'capas' } };
  const ok: any = parsearGuion(guionCodigo({ escenas: [1, 2, 3].map(() => ({ titulo: 'a', narracion: 'A B C', visual })) }));
  assert.equal(ok.escenas[0].visual.tipo, 'suma');
  assert.throws(() => parsearGuion(guionCodigo({ escenas: [1, 2, 3].map(() => ({ titulo: 'a', narracion: 'b', codigo: 'let a;', visual })) })));
});

test('verificarVisuales avisa si un elemento no se nombra en la narración', () => {
  const g: any = parsearGuion(
    guionCodigo({ gancho: { titulo: 'a', narracion: 'Solo Frontend', visual: { tipo: 'versus', lados: [{ texto: 'Frontend' }, { texto: 'Backend' }] } } }),
  );
  const avisos = verificarVisuales(g);
  assert.equal(avisos.length, 1);
  assert.ok(contiene(avisos, '"Backend"'));
});

test('golpesDeCamara ordena, descarta los de fuera y los demasiado juntos', () => {
  assert.deepEqual(golpesDeCamara([3, 1, 1.5, 0.1, 9.9, Infinity], 10), [1, 3]);
  assert.deepEqual(golpesDeCamara([1, 1 + SEPARACION_MIN], 10), [1, 1 + SEPARACION_MIN]);
});

test('zoomCamara entra acercada, se asienta, avanza lento y golpea en los momentos clave', () => {
  const cerca = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≈ ${b}`);
  cerca(zoomCamara(0, 10, []), 1 + ZOOM_ENTRADA);
  cerca(zoomCamara(10, 10, []), 1 + ZOOM_LENTO);
  cerca(zoomCamara(5.12, 10, [5]) - zoomCamara(5.12, 10, []), ZOOM_GOLPE);
  cerca(zoomCamara(7, 10, [5]), zoomCamara(7, 10, []));
});

test('visiblesPorLinea teclea en orden y lineaDelCursor sigue al tecleo', () => {
  const lineas = ['abcd', '', 'ef'];
  assert.deepEqual(visiblesPorLinea(lineas, 0, 0, 6), [0, 0, 0]);
  assert.deepEqual(visiblesPorLinea(lineas, 3, 0, 6), [3, 0, 0]);
  assert.deepEqual(visiblesPorLinea(lineas, 5, 0, 6), [4, 0, 1]);
  assert.deepEqual(visiblesPorLinea(lineas, 99, 0, 6), [4, 0, 2]);
  assert.equal(lineaDelCursor(lineas, [3, 0, 0]), 0);
  assert.equal(lineaDelCursor(lineas, [4, 0, 1]), 2);
  assert.equal(lineaDelCursor(lineas, [4, 0, 2]), 2);
  assert.deepEqual(iniciosDeLinea(lineas, 1, 6), [1, 5, 5]);
  assert.equal(momentosDeTecla(lineas, 0, 6).length, 2);
});

test('duracionTecleo crece con el código pero respeta el máximo', () => {
  assert.ok(duracionTecleo(10, 2.5) < duracionTecleo(60, 2.5));
  assert.equal(duracionTecleo(1000, 2.5), 2.5);
});

test('palabrasClave toma nombres del código, del diagrama y del título, sin comentarios ni cadenas', () => {
  const claves = palabrasClave({ titulo: 'Cuándo usar while', codigo: ['let total = 0; // suma', 'console.log("hola mundo");'].join('\n') });
  assert.ok(esClave('total,', claves));
  assert.ok(esClave('While', claves));
  assert.ok(esClave('console', claves));
  assert.ok(!esClave('suma', claves));
  assert.ok(!esClave('hola', claves));
  assert.ok(!esClave('cuándo', claves));
  const visual = palabrasClave({ titulo: 'x', visual: { tipo: 'versus', lados: [{ texto: 'Frontend' }, { texto: 'Backend' }] } });
  assert.ok(esClave('frontends', visual));
});

test('recorrido: la cámara abre en plano general, llega a cada paso al nombrarlo y cierra en general', () => {
  const g = geometria(3, false, true);
  const tm = tiemposRecorrido([1, 3, 5, 6], 3, false, true);
  const llaves = llavesCamara(g, tm, 8, 1080, 940);
  for (let k = 1; k < llaves.length; k++) assert.ok(llaves[k].t > llaves[k - 1].t, 'llaves en orden');
  assert.deepEqual(camaraEn(llaves, 0), planoGeneral(g, 1080, 940));
  assert.deepEqual(camaraEn(llaves, tm.llegadas[1]), planoCerrado(g, 1, 940));
  assert.deepEqual(camaraEn(llaves, 7.9), planoGeneral(g, 1080, 940));
  // El paquete llega al final del tramo justo cuando se nombra el paso
  const p = paqueteEn(g, tm, tm.llegadas[2]);
  assert.equal(p?.p, 1);
  assert.equal(paqueteEn(g, tm, 0.5), null);
});

test('recorrido: momentos repetidos o fuera de orden no rompen los tiempos', () => {
  const tm = tiemposRecorrido([2, 2, 2], 3, false, false);
  assert.ok(tm.llegadas[1] > tm.llegadas[0] && tm.llegadas[2] > tm.llegadas[1]);
  assert.ok(tm.salidas.slice(1).every((s: number, i: number) => s < tm.llegadas[i + 1] && Number.isFinite(s)));
  const ok: any = parsearGuion(
    guionCodigo({ escenas: [1, 2, 3].map(() => ({ titulo: 'a', narracion: 'A B', visual: { tipo: 'recorrido', pasos: [{ texto: 'A' }, { texto: 'B' }] } })) }),
  );
  assert.equal(ok.escenas[0].visual.tipo, 'recorrido');
});

test('red, cascada y verificar: se validan y dan sus claves en orden', () => {
  const red = { tipo: 'red', centro: { texto: 'Centro' }, nodos: [{ texto: 'A' }, { texto: 'B' }], falla: { texto: 'Cae', clave: 'se cae' } };
  const cascada = { tipo: 'cascada', fichas: [{ texto: 'Uno' }, { texto: 'Dos' }], final: { texto: 'Fin' } };
  const verificar = {
    tipo: 'verificar',
    items: [
      { texto: 'Rumor', veredicto: 'falso', claveVeredicto: 'mentira' },
      { texto: 'Hecho', veredicto: 'confirmado', claveVeredicto: 'cierto' },
    ],
  };
  const g: any = parsearGuion(
    guionCodigo({
      escenas: [
        { titulo: 'a', narracion: 'El Centro llama a A y a B, y luego se cae.', visual: red },
        { titulo: 'a', narracion: 'Uno empuja a Dos y al Fin.', visual: cascada },
        { titulo: 'a', narracion: 'Rumor: mentira. Hecho: cierto.', visual: verificar },
      ],
    }),
  );
  assert.deepEqual(clavesDe(g.escenas[0].visual), ['Centro', 'A', 'B', 'se cae']);
  assert.deepEqual(clavesDe(g.escenas[1].visual), ['Uno', 'Dos', 'Fin']);
  assert.deepEqual(clavesDe(g.escenas[2].visual), ['Rumor', 'mentira', 'Hecho', 'cierto']);
  assert.deepEqual(verificarVisuales(g), []);
  const malo = { ...verificar, items: [{ texto: 'X', veredicto: 'quizas', claveVeredicto: 'x' }, verificar.items[0]] };
  assert.throws(() => parsearGuion(guionCodigo({ escenas: [1, 2, 3].map(() => ({ titulo: 'a', narracion: 'b', visual: malo })) })));
});

// ── Animaciones por concepto: ciclo ──

test('calcularCiclo sigue un for: valor en cada revisión, cuándo entra y qué imprime', () => {
  const { calculado } = calcularCiclo('for (let i = 3; i > 0; i--) {\n  console.log(i);\n}\nconsole.log("fin");');
  assert.ok(calculado);
  assert.equal(calculado.variable, 'i');
  assert.deepEqual(calculado.partes, { inicio: 'let i = 3', condicion: 'i > 0', cambio: 'i--' });
  assert.deepEqual(calculado.vueltas.map((v) => v.valor), ['3', '2', '1', '0']);
  assert.deepEqual(calculado.vueltas.map((v) => v.entra), [true, true, true, false]);
  assert.deepEqual(calculado.vueltas.map((v) => v.salidas), [[0], [1], [2], []]);
  assert.equal(calculado.infinito, false);
});

test('calcularCiclo entiende cuerpos vacíos, while, otras variables y break', () => {
  const vacio = calcularCiclo('for (let i = 0; i < 3; i++) {\n  // nada\n}').calculado!;
  assert.deepEqual(vacio.vueltas.map((v) => v.entra), [true, true, true, false]);
  const mientras = calcularCiclo('let n = 2;\nwhile (n > 0) {\n  n--;\n}').calculado!;
  assert.equal(mientras.tipo, 'while');
  assert.equal(mientras.variable, 'n');
  assert.deepEqual(mientras.vueltas.map((v) => v.valor), ['2', '1', '0']);
  const suma = calcularCiclo('let suma = 0;\nfor (let i = 1; i <= 2; i++) {\n  suma += i;\n}').calculado!;
  assert.deepEqual(suma.vueltas[1].otras, [{ nombre: 'suma', valor: '3' }]);
  const corte = calcularCiclo('for (let i = 0; i < 9; i++) {\n  if (i === 1) break;\n}').calculado!;
  assert.equal(corte.vueltas.length, 2);
  assert.ok(corte.vueltas.every((v) => v.entra));
});

test('calcularCiclo anima las primeras vueltas de un bucle infinito', () => {
  const { calculado } = calcularCiclo('for (let i = 0; i < 5; i--) {\n  console.log(i);\n}');
  assert.ok(calculado?.infinito);
  assert.deepEqual(calculado!.vueltas.slice(0, 3).map((v) => v.valor), ['0', '-1', '-2']);
  assert.ok(calculado!.vueltas.every((v) => v.entra));
});

test('calcularCiclo explica por qué no puede animar', () => {
  assert.match(calcularCiclo('console.log(1);').error!, /no tiene un ciclo/);
  assert.match(calcularCiclo('for (let i = 0; i < 2; i++) console.log(i);').error!, /misma línea/);
});

test('trazar con parcial devuelve los pasos de un código que no termina', () => {
  assert.equal(trazar('for (let i = 0; i < 5; i--) {}').traza, undefined);
  const r = trazar('for (let i = 0; i < 5; i--) {}', { parcial: true });
  assert.ok(r.incompleta && r.traza!.pasos.length > 10);
});

test('verificarCodigo compara los datos de la animación con el código', () => {
  const codigo = 'for (let i = 1; i <= 3; i++) {\n  console.log(i);\n}';
  const bien = escena({ codigo, salida: '1\n2\n3', animacion: { tipo: 'ciclo', datos: { variable: 'i', vueltas: 3 } } });
  assert.deepEqual(verificarCodigo([bien], false), []);
  const mal = escena({ codigo, salida: '1\n2\n3', animacion: { tipo: 'ciclo', datos: { variable: 'j', vueltas: 4 } } });
  const avisos = verificarCodigo([mal], false);
  assert.ok(contiene(avisos, 'usa "i"'));
  assert.ok(contiene(avisos, 'el código da 3'));
  const clave = escena({ codigo, salida: '1\n2\n3', narracion: 'Empieza en uno.', animacion: { tipo: 'ciclo', datos: { claves: { cambio: 'aumenta' } } } });
  assert.ok(contiene(verificarCodigo([clave], false), 'la clave "aumenta"'));
  const sinCiclo = escena({ codigo: 'console.log(1);', salida: '1', animacion: { tipo: 'ciclo' } });
  assert.ok(contiene(verificarCodigo([sinCiclo], false), 'no se puede animar'));
});

test('con animación, el código largo hace viajar a la cámara en vez de encogerse o desbordar', () => {
  const largo = Array.from({ length: 7 }, (_, k) => `let v${k} = ${k};`).join('\n') + '\nfor (let i = 0; i < 2; i++) {\n  v0++;\n}';
  assert.deepEqual(verificarCodigo([escena({ codigo: largo, animacion: { tipo: 'ciclo' } })], false), []);
  const m = medidasEditor(largo.split('\n'), 0, true);
  assert.ok(m.viaja && !m.desborda && m.fs >= 38);
  const corto = medidasEditor(['for (let i = 0; i < 3; i++) {', '  x++;', '}'], 0, true);
  assert.equal(corto.viaja, false);
});

test('la cámara del escenario se queda quieta si todo cabe y viaja si no', () => {
  const cabe = mundoDe(400, 380, 26);
  assert.equal(viaja(cabe), false);
  assert.equal(encuadre(cabe, 'abajo').dy, 0);
  assert.ok(encuadre(cabe, 'abajo').escala > 1);
  const largo = mundoDe(760, 380, 26);
  assert.ok(viaja(largo));
  assert.equal(encuadre(largo, 'editor').dy, 0);
  assert.equal(encuadre(largo, 'abajo').dy, ALTO_VENTANA - largo.alto);
  const tomas = limpiarTomas([{ t: 0, foco: 'editor' }, { t: 3, foco: 'abajo' }, { t: 3.4, foco: 'todo' }, { t: 9, foco: 'abajo' }], 10);
  assert.deepEqual(tomas.map((x) => [x.t, x.foco]), [[0, 'editor'], [3, 'todo'], [9, 'abajo']]);
  const medio = camaraEscenario(largo, [{ t: 0, foco: 'editor' }, { t: 2, foco: 'abajo' }], 2 + TRANSICION / 2);
  assert.ok(medio.dy < 0 && medio.dy > encuadre(largo, 'abajo').dy);
  assert.equal(pesoFoco([{ t: 0, foco: 'editor' }, { t: 2, foco: 'abajo' }], 5, 'editor'), 0);
});

test('parsearGuion acepta la animación opcional y la rechaza sin código', () => {
  const base = leerGuion('el-ciclo-for-en-javascript-explicado-facil') as GuionCodigo;
  const con = parsearGuion({ ...base, escenas: base.escenas.map((e, i) => (i === 0 ? { ...e, animacion: { tipo: 'ciclo' } } : e)) });
  assert.equal((con as GuionCodigo).escenas[0].animacion?.tipo, 'ciclo');
  const sinCodigo = { ...base, escenas: base.escenas.map((e, i) => (i === 0 ? { titulo: e.titulo, narracion: e.narracion, animacion: { tipo: 'ciclo' } } : e)) };
  assert.throws(() => parsearGuion(sinCodigo));
});

test('momentosPartes usa las palabras de la voz, respeta el orden y escalona lo que no se dice', () => {
  const narracion = 'Empiezas en cinco. La condición dice mayor que cero. Y le resta uno en cada vuelta.';
  const palabras = narracion.split(' ').map((texto, k) => ({ texto, inicio: k * 0.5, fin: k * 0.5 + 0.4 }));
  const p = momentosPartes(undefined, narracion, 10, palabras, 0);
  assert.equal(p.inicio, 0.1); // momentosClave nunca da menos de 0.1 s
  assert.equal(p.condicion, 2);
  assert.equal(p.cambio, 5.5);
  const nada = momentosPartes(undefined, 'Mira esto.', 10, undefined, 1);
  assert.deepEqual(nada, { inicio: 1, condicion: 1.35, cambio: 1.7 });
});

test('vueltasDeConsola ancla cada vuelta a su línea de consola y sale después de la última', () => {
  const c = calcularCiclo('for (let i = 1; i <= 3; i++) {\n  console.log(i);\n}').calculado!;
  const tc = vueltasDeConsola(c, (i) => 4 + i, 3, 3, 9);
  assert.deepEqual(tc.vueltas.slice(0, 3).map((v) => v.cuerpo), [4, 5, 6]);
  assert.ok(tc.vueltas.every((v, k) => k === 0 || v.revision > tc.vueltas[k - 1].revision));
  assert.ok(tc.salida! > 6 && tc.salida! < 7);
  assert.equal(tc.desboque, null);
});

test('el marcador da una vuelta completa por iteración y el valor cambia con la variable', () => {
  const c = calcularCiclo('for (let i = 1; i <= 2; i++) {\n  console.log(i);\n}').calculado!;
  const tc = { partes: { inicio: 0, condicion: 0, cambio: 0 }, ...vueltasDeConsola(c, (i) => 2 + i * 2, 2, 1, 8) };
  const v0 = tc.vueltas[0];
  assert.equal(anguloMarcador(tc, v0.revision).angulo, 0);
  assert.equal(Math.round(anguloMarcador(tc, v0.cuerpo!).angulo), 90);
  const casiFin = anguloMarcador(tc, tc.vueltas[1].revision - 0.01).angulo;
  assert.ok(casiFin > 300 && casiFin <= 360);
  assert.equal(valorVisible(tc, v0.cambio! - 0.01), 0);
  assert.equal(valorVisible(tc, v0.cambio! + 0.01), 1);
});

test('planCiclo usa los pasos reales del depurador cuando la escena tiene depurar', () => {
  const g = agregarTrazas(leerGuion('el-ciclo-for-animado') as GuionCodigo);
  const e = g.escenas[1];
  assert.ok(e.traza && e.animacion?.calculado);
  const plan = planCiclo(e, 19.15)!;
  const { tiempos } = tiemposDePasos(e.traza!, e.depurar!.marcas!, e.narracion, 19.15, inicioDePasos(3));
  assert.deepEqual(plan.vueltas.map((v) => v.revision), (e.animacion!.calculado as CicloCalculado).vueltas.map((v) => tiempos[v.revision]));
  assert.ok(plan.partes.cambio <= plan.vueltas[0].revision);
});

test('los guiones de muestra con animación no dan avisos', () => {
  for (const slug of ['el-ciclo-for-animado', 'contar-hacia-atras-animado']) {
    const g = leerGuion(slug) as GuionCodigo;
    assert.deepEqual(verificarCodigo(g.escenas, false), [], slug);
  }
});

// ── Animaciones paso a paso: variable, arreglo, condición, función y objeto ──

test('partesDeNivel, elementosDe y propiedadesDe leen los valores de la traza sin cortar dentro de comillas', () => {
  assert.deepEqual(partesDeNivel('1, [2, 3], "a, b"'), ['1', '[2, 3]', '"a, b"']);
  assert.deepEqual(elementosDe('["pan", "té"]'), ['"pan"', '"té"']);
  assert.equal(elementosDe('3'), null);
  assert.deepEqual(propiedadesDe('{a: 1, b: {c: 2}}'), [
    { clave: 'a', valor: '1' },
    { clave: 'b', valor: '{c: 2}' },
  ]);
});

test('calcularVariable registra cuándo entra y cambia cada valor, y cuándo sale', () => {
  const c = calcularVariable('let edad = 20;\nedad = edad + 1;\nconst nombre = "Ana";').calculado!;
  assert.deepEqual(
    c.cajas.map((x) => [x.nombre, x.declaracion, x.cambios.map((k) => k.valor)]),
    [
      ['edad', 'let', ['20', '21']],
      ['nombre', 'const', ['"Ana"']],
    ],
  );
  const bloque = calcularVariable('{\n  let x = 1;\n}\nconsole.log("fuera");', { variables: ['x'] }).calculado!;
  assert.ok(bloque.cajas[0].sale !== undefined);
  assert.match(calcularVariable('let a = 1;', { variables: ['b'] }).error!, /no declara "b"/);
});

test('calcularArreglo conserva cada casilla en push, pop, shift y unshift, y sigue la casilla que se lee', () => {
  const c = calcularArreglo('const f = ["a", "b"];\nf.push("c");\nf.shift();\nf.unshift("z");\nf.pop();\nconsole.log(f[1]);').calculado!;
  assert.deepEqual(c.estados.map((e) => e.accion), ['crea', 'push', 'shift', 'unshift', 'pop']);
  assert.deepEqual(c.estados[2].celdas.map((x) => x.id), [1, 2]);
  assert.deepEqual(c.estados[4].celdas.map((x) => x.valor), ['"z"', '"b"']);
  assert.equal(c.foco[c.foco.length - 2], 1);
  const deOf = calcularArreglo('const n = [3, 5];\nfor (const x of n) {\n  console.log(x);\n}\nconsole.log("fin");').calculado!;
  assert.deepEqual(deOf.foco, [null, 0, 0, 1, 1, null, null]);
});

test('calcularCondicion registra cada evaluación con su rama y sus valores', () => {
  const c = calcularCondicion('for (let i = 0; i < 3; i++) {\n  if (i % 2 === 0) {\n    console.log(i);\n  }\n}').calculado!;
  assert.deepEqual(c.evaluaciones.map((e) => [e.rama, e.sustituida]), [
    ['si', '0 % 2 === 0'],
    ['no', '1 % 2 === 0'],
    ['si', '2 % 2 === 0'],
  ]);
  assert.equal(c.si, 'imprime i');
  assert.equal(c.no, null);
  const conElse = calcularCondicion('const e = 15;\nif (e >= 18) {\n  console.log("sí");\n} else {\n  console.log("no");\n}').calculado!;
  assert.equal(conElse.evaluaciones[0].rama, 'no');
  assert.equal(conElse.no, 'imprime "no"');
});

test('calcularFuncion registra argumentos y resultado de cada llamada', () => {
  const c = calcularFuncion('function sumar(a, b) {\n  return a + b;\n}\nconsole.log(sumar(2, 3));\nconst r = sumar(10, 5);').calculado!;
  assert.deepEqual(c.parametros, ['a', 'b']);
  assert.deepEqual(c.llamadas.map((l) => [l.argumentos, l.resultado]), [
    [['2', '3'], '5'],
    [['10', '5'], '15'],
  ]);
  assert.ok(c.llamadas.every((l) => l.sale > l.entra));
  const flecha = calcularFuncion('const doble = (n) => n * 2;\nconsole.log(doble(4));').calculado!;
  assert.equal(flecha.llamadas[0].resultado, '8');
  assert.match(calcularFuncion('function f() {}').error!, /nunca se llama/);
});

test('calcularObjeto sigue propiedades nuevas, cambios y lecturas (no escrituras)', () => {
  const c = calcularObjeto('const p = { nombre: "Rex", edad: 3 };\np.edad = 4;\np.raza = "pug";\nconsole.log(p.nombre);').calculado!;
  assert.deepEqual(c.estados.map((e) => e.props.map((x) => `${x.clave}=${x.valor}`).join(' ')), [
    'nombre="Rex" edad=3',
    'nombre="Rex" edad=4',
    'nombre="Rex" edad=4 raza="pug"',
  ]);
  assert.deepEqual(c.accesos.slice(0, 4), [null, null, null, 'nombre']);
});

test('verificarCodigo compara los datos escritos de cada tipo con la ejecución', () => {
  const avisos = (codigo: string, animacion: EscenaCodigo['animacion'], salida?: string) =>
    verificarCodigo([escena({ codigo, salida, animacion, narracion: 'Mira esto.' })], false);
  assert.ok(contiene(avisos('const e = 15;\nif (e >= 18) {\n  e;\n}', { tipo: 'condicion', datos: { rama: 'si' } }), 'toma "no"'));
  assert.ok(contiene(avisos('const f = (n) => n * 2;\nf(2);', { tipo: 'funcion', datos: { resultado: '5' } }), 'devuelve 4'));
  assert.ok(contiene(avisos('const p = { a: 1 };', { tipo: 'objeto', datos: { propiedades: ['b'] } }), 'nunca tiene "b"'));
  assert.ok(contiene(avisos('let n = 1;', { tipo: 'arreglo' }), 'no tiene un arreglo'));
  assert.ok(contiene(avisos('let n = 1;', { tipo: 'variable', datos: { claves: ['ausente'] } }), 'la clave "ausente"'));
});

test('tiemposPorPasos reparte por peso, respeta las anclas y nunca retrocede', () => {
  const pasos = [0, 0, 0, 1, 1, 2].map((s, i) => ({ l: i + 1, s }));
  const libre = tiemposPorPasos(pasos, [3], [], 1, 6);
  assert.equal(libre[0], 1);
  assert.equal(libre[5], 6);
  assert.ok(libre.every((t, i) => i === 0 || t >= libre[i - 1]));
  // El evento y las líneas impresas pesan más que los pasos de trámite
  assert.ok(libre[4] - libre[3] > libre[2] - libre[1]);
  // Un ancla que retrocede en el tiempo se ignora
  const anclado = tiemposPorPasos(pasos, [3], [{ paso: 3, t: 5 }, { paso: 4, t: 4 }], 1, 6);
  assert.equal(anclado[3], 5);
  assert.ok(anclado[2] < 5 && anclado[4] > 5);
  assert.deepEqual(lineasDeConsola(pasos, libre, 2), [libre[3], libre[5]]);
});

test('anclasDeClaves une cada clave con su evento cuando la voz la dice', () => {
  const narracion = 'Primero guardas veinte y luego cambia a veinticinco.';
  const palabras = narracion.split(' ').map((texto, k) => ({ texto, inicio: k, fin: k + 0.5 }));
  assert.deepEqual(anclasDeClaves([0, 1], ['veinte', 'cambia a'], narracion, 10, palabras), [
    { paso: 0, t: 2 },
    { paso: 1, t: 5 },
  ]);
  assert.deepEqual(anclasDeClaves([0], ['no aparece'], narracion, 10, palabras), []);
});

test('planAnimacion arma los tiempos de un tipo paso a paso y la consola sale en el paso que imprime', () => {
  const g = agregarTrazas(leerGuion('animaciones-muestra') as GuionCodigo);
  const e = g.escenas[3];
  const plan = planAnimacion(e, 8)!;
  assert.ok(plan.tiempos && !plan.ciclo);
  const c = (e.animacion!.calculado as FuncionCalculada);
  const ritmo = ritmoConAnimacion(e, 8)!;
  const primeraImpresion = c.pasos.findIndex((p) => p.s > 0);
  assert.equal(ritmo.lineas![0], plan.tiempos![primeraImpresion]);
  assert.ok(plan.aparece <= plan.tiempos![0]);
});

test('parsearGuion acepta los seis tipos y rechaza datos mal formados', () => {
  const g = leerGuion('animaciones-muestra') as GuionCodigo;
  assert.deepEqual(g.escenas.map((e) => e.animacion?.tipo), ['variable', 'arreglo', 'condicion', 'funcion', 'objeto']);
  const malo = { ...g, escenas: g.escenas.map((e, i) => (i === 2 ? { ...e, animacion: { tipo: 'condicion', datos: { rama: 'quizas' } } } : e)) };
  assert.throws(() => parsearGuion(malo));
});

test('los guiones de muestra de la fase 2 no dan avisos', () => {
  for (const slug of ['animaciones-muestra', '5-conceptos-animado', 'api-animado']) {
    const g = leerGuion(slug) as GuionCodigo;
    assert.deepEqual(verificarCodigo(g.escenas, false), [], slug);
  }
});

// ── Transiciones ──

test('las piezas de las transiciones caen donde está la pieza real y fuera de la zona de TikTok', () => {
  const corta = insignia(1, 4, 'Sus 3 partes');
  const larga = insignia(4, 4, 'Cuidado: bucle infinito');
  assert.equal(corta.y + corta.alto / 2, 205 + 70 / 2);
  assert.ok(larga.y > corta.y, 'un título de dos líneas baja la insignia');
  for (const p of [corta, larga, rayaGancho('El ciclo for en 60 segundos'), botonSeguir()]) {
    assert.ok(p.x >= 0 && p.x + p.ancho <= 1080 - 160, 'respeta los 160 px de la derecha');
    assert.ok(p.y > 150 && p.y + p.alto < 1310, 'no toca la barra de progreso ni el subtítulo');
  }
  // La cámara del bloque acerca un poco la pieza al llegar y al salir
  const llega = piezaLlegada(corta, 0.37, 15);
  assert.ok(llega.ancho >= corta.ancho && llega.x <= corta.x);
  assert.ok(piezaSalida(corta, 15).ancho > corta.ancho);
});

// ── Personaje animado ──

test('poseEn sostiene cada pose un rato y vuelve a la neutral', () => {
  const gestos: Gesto[] = [
    { t: 2, pose: 'senala' },
    { t: 8, pose: 'celebra' },
  ];
  assert.equal(poseEn(gestos, 1).pose, 'neutral');
  assert.deepEqual(poseEn(gestos, 2.5), { pose: 'senala', previa: 'neutral', desde: 2 });
  assert.equal(poseEn(gestos, 5).pose, 'neutral');
  assert.equal(poseEn(gestos, 5).previa, 'senala');
  assert.equal(poseEn(gestos, 9).pose, 'celebra');
});

test('limpiarGestos quita los gestos amontonados y deja ganar a celebrar o sorprenderse', () => {
  const g = limpiarGestos(
    [
      { t: 3, pose: 'senala' },
      { t: 3.5, pose: 'celebra' },
      { t: 3.8, pose: 'senala' },
      { t: 9.9, pose: 'saluda' },
    ],
    10,
  );
  assert.deepEqual(g, [{ t: 3.5, pose: 'celebra' }]);
});

test('parpadeo es determinista, breve y no se queda con los ojos cerrados', () => {
  const muestras = Array.from({ length: 600 }, (_, i) => parpadeo(i / 30, 'prueba'));
  assert.deepEqual(muestras, Array.from({ length: 600 }, (_, i) => parpadeo(i / 30, 'prueba')));
  const cerrados = muestras.filter((x) => x > 0.5).length;
  assert.ok(cerrados > 0 && cerrados < 600 * 0.08);
});

// ── Detalle de movimiento ──

test('squash aplasta al impactar, rebota amortiguado y vuelve a 1', () => {
  assert.deepEqual(squash(1, 2), { sx: 1, sy: 1 }, 'antes del impacto');
  assert.deepEqual(squash(3, 2), { sx: 1, sy: 1 }, 'ya pasó');
  assert.deepEqual(squash(2.1, null), { sx: 1, sy: 1 });
  const golpe = squash(2.03, 2);
  assert.ok(golpe.sx > 1 && golpe.sy < 1, 'se ensancha y se aplasta');
  assert.ok(Math.abs(golpe.sx - 1 - (1 - golpe.sy)) < 1e-9, 'lo que pierde de alto lo gana de ancho');
  const despues = Math.max(...Array.from({ length: 10 }, (_, i) => Math.abs(squash(2.4 + i * 0.02, 2).sx - 1)));
  assert.ok(despues < Math.abs(golpe.sx - 1), 'se amortigua');
});

test('visual imagen: solo acepta fotos que existen en public/ y sus claves empiezan en la segunda', () => {
  const imagen = {
    tipo: 'imagen',
    imagenes: [{ src: 'gta-vi/vice-city.jpg' }, { src: 'gta-vi/Jason.webp', junto: 'gta-vi/lucia.jpg', texto: 'Jason', clave: 'pareja' }],
    logo: { src: 'gta-vi/logo-gta-vi.png', clave: 'Fin' },
  };
  const g: any = parsearGuion(guionCodigo({ escenas: [1, 2, 3].map(() => ({ titulo: 'a', narracion: 'Una pareja. Fin', visual: imagen })) }));
  assert.deepEqual(clavesDe(g.escenas[0].visual), ['pareja', 'Fin']);
  const falsa = { tipo: 'imagen', imagenes: [{ src: 'gta-vi/no-existe.jpg' }] };
  assert.throws(() => parsearGuion(guionCodigo({ escenas: [1, 2, 3].map(() => ({ titulo: 'a', narracion: 'b', visual: falsa })) })));
  const sinClave = { tipo: 'imagen', imagenes: [{ src: 'gta-vi/vice-city.jpg' }, { src: 'gta-vi/playa.webp' }] };
  assert.throws(() => parsearGuion(guionCodigo({ escenas: [1, 2, 3].map(() => ({ titulo: 'a', narracion: 'b', visual: sinClave })) })));
});

test('parsearFeed lee RSS y Atom', () => {
  const rss = `<rss><channel><item><title><![CDATA[Apple lanza &quot;algo&quot;]]></title><link>https://a.com/x?utm=1</link>
    <pubDate>Mon, 30 Nov 2026 10:00:00 GMT</pubDate><description>&lt;p&gt;Hola &amp;amp; adiós&lt;/p&gt;</description></item></channel></rss>`;
  const [r] = parsearFeed(rss, 'Medio');
  assert.equal(r.titulo, 'Apple lanza "algo"');
  assert.equal(r.link, 'https://a.com/x?utm=1');
  assert.equal(r.resumen, 'Hola & adiós');
  assert.equal(r.fecha?.toISOString(), '2026-11-30T10:00:00.000Z');

  const atom = `<feed><entry><title type="html">Nueva IA</title><link rel="alternate" type="text/html" href="https://b.com/y"/>
    <published>2026-11-30T09:00:00Z</published><summary>Resumen</summary></entry></feed>`;
  const [a] = parsearFeed(atom, 'Otro');
  assert.equal(a.link, 'https://b.com/y');
  assert.equal(a.titulo, 'Nueva IA');
  assert.equal(a.medio, 'Otro');
});

test('conRelleno: nunca deja más de 3 s sin cambio de toma y respeta los golpes reales', async () => {
  const { conRelleno, HUECO_MAX } = await import('../src/camara');
  const { golpes, relleno } = conRelleno([2, 10.5], 15);
  assert.ok(golpes.includes(2) && golpes.includes(10.5));
  const puntos = [0, ...golpes, 15 - 0.8];
  for (let i = 1; i < puntos.length; i++) assert.ok(puntos[i] - puntos[i - 1] <= HUECO_MAX, `hueco de ${puntos[i] - puntos[i - 1]} s`);
  assert.ok(relleno.every((t) => t > 0.6 && t < 14.2));
  // Bloque corto: no inventa golpes
  assert.deepEqual(conRelleno([], 2.5).relleno, []);
});

test('reencuadre: arranca en la toma base, llega a la siguiente y solo desenfoca al saltar', async () => {
  const { reencuadre, TOMAS, CAMBIO_TOMA } = await import('../src/camara');
  assert.deepEqual(reencuadre(0.5, [1]), { ...TOMAS[0], desenfoque: 0 });
  const justo = reencuadre(1.01, [1]);
  assert.ok(justo.desenfoque > 1);
  const llegada = reencuadre(1 + CAMBIO_TOMA * 2, [1]);
  assert.ok(Math.abs(llegada.x - TOMAS[1].x) < 0.1 && Math.abs(llegada.zoom - TOMAS[1].zoom) < 0.001);
  assert.equal(llegada.desenfoque, 0);
  // Desplazamientos chicos: las tarjetas no se salen del cuadro
  for (const t of TOMAS) assert.ok(Math.abs(t.x) <= 16 && t.zoom <= 0.035);
});

const conVisual = (visual: any) => ({
  canal: 'codigo',
  lenguaje: 'javascript',
  slug: 'prueba',
  tema: 'Prueba',
  gancho: { titulo: 'a', narracion: 'b' },
  cierre: { titulo: 'a', narracion: 'b' },
  descripcion: '',
  hashtags: [],
  escenas: [{ titulo: 'a', narracion: 'b', visual }, { titulo: 'a', narracion: 'b' }, { titulo: 'a', narracion: 'b' }],
});

test('escenas animadas: acepta las seis y rechaza lo que no cabe o no cuadra', () => {
  const buenas = [
    { tipo: 'celular', app: 'Banco', notificaciones: [{ titulo: 'Aviso', texto: 'Cambió la app' }] },
    { tipo: 'cifra', valor: 2500, prefijo: '$', sufijo: ' M', texto: 'Inversión' },
    { tipo: 'titular', medio: 'Xataka', titular: 'Apple lanza algo nuevo', subrayar: 'algo nuevo' },
    { tipo: 'grafica', barras: [{ etiqueta: 'A', valor: 1 }, { etiqueta: 'B', valor: 2 }], destacar: 1 },
    { tipo: 'alerta', nivel: 'peligro', titulo: 'Falla', texto: 'Actualiza ya' },
    { tipo: 'terminal', clave: 'escribe', lineas: [{ texto: 'npm i', tipo: 'comando' }, { texto: 'listo', tipo: 'ok' }] },
  ];
  for (const v of buenas) assert.doesNotThrow(() => parsearGuion(conVisual(v)), v.tipo);
  const malas: [string, any][] = [
    ['cifra demasiado larga', { tipo: 'cifra', valor: 2_500_000_000 / 10, prefijo: '$', sufijo: ' dólares', texto: 'x' }],
    ['subrayado que no está en el titular', { tipo: 'titular', medio: 'X', titular: 'Algo pasó', subrayar: 'otra cosa' }],
    ['destacar fuera de rango', { tipo: 'grafica', barras: [{ etiqueta: 'A', valor: 1 }, { etiqueta: 'B', valor: 2 }], destacar: 2 }],
    ['gráfica en ceros', { tipo: 'grafica', barras: [{ etiqueta: 'A', valor: 0 }, { etiqueta: 'B', valor: 0 }] }],
    ['terminal sin clave', { tipo: 'terminal', lineas: [{ texto: 'a' }, { texto: 'b' }] }],
    ['nivel inventado', { tipo: 'alerta', nivel: 'grave', titulo: 'a', texto: 'b' }],
  ];
  for (const [nombre, v] of malas) assert.throws(() => parsearGuion(conVisual(v)), Error, nombre);
});

test('escenas animadas: claves en orden y tiempos de la terminal', async () => {
  const { clavesDe } = await import('../src/momentos');
  assert.deepEqual(clavesDe({ tipo: 'titular', medio: 'Xataka', titular: 't', subrayar: 'x', claveSubrayar: 'lo clave' }), ['Xataka', 'lo clave']);
  assert.deepEqual(clavesDe({ tipo: 'grafica', barras: [{ etiqueta: 'A', valor: 1, clave: 'la a' }, { etiqueta: 'B', valor: 2 }] }), ['la a', 'B']);
  const { tiemposTerminal } = await import('../src/components/Escenas');
  const ts = tiemposTerminal([{ texto: 'npm install', tipo: 'comando' }, { texto: 'listo', tipo: 'ok' }], 1);
  assert.equal(ts[0].desde, 1);
  assert.ok(ts[0].hasta > ts[0].desde, 'un comando se teclea');
  assert.equal(ts[1].desde, ts[1].hasta, 'la salida aparece de golpe');
  assert.ok(ts[1].desde > ts[0].hasta);
});

test('textoCifra usa comas de México y respeta los decimales', async () => {
  const { textoCifra } = await import('../src/cifras');
  assert.equal(textoCifra({ valor: 2500, prefijo: '$', sufijo: ' M' }), '$2,500 M');
  assert.equal(textoCifra({ valor: 12.5, decimales: 1, sufijo: '%' }), '12.5%');
});

test('tiemposFrase: con voz usa los tiempos reales de la frase completa, no la primera coincidencia suelta', async () => {
  const { tiemposFrase, ventanaImpacto } = await import('../src/momentos');
  const palabras = 'Esto es una guerra y esto ya es una guerra legal.'.split(' ').map((texto, i) => ({ texto, inicio: i * 0.5, fin: i * 0.5 + 0.4 }));
  // "una guerra legal" está al final; "una guerra" sola aparece antes y no debe confundirlo
  assert.deepEqual(tiemposFrase('una guerra legal', '', 10, palabras), [4, 4.5, 5]);
  assert.equal(tiemposFrase('una guerra fría', '', 10, palabras), null);
  const v = ventanaImpacto([4, 4.5, 5], palabras);
  assert.ok(Math.abs(v.desde - 3.85) < 1e-9 && Math.abs(v.hasta - 5.95) < 1e-9);
  // Sin voz: estima por posición en el texto, en orden
  const est = tiemposFrase('guerra legal', 'Esto ya es una guerra legal', 6)!;
  assert.ok(est[0] > 2 && est[1] > est[0]);
});

test('impacto: valida resaltar, la frase en la narración y que no tape una clave del visual', () => {
  const escena = (impacto: any, visual?: any) => ({
    ...conVisual(visual),
    escenas: [
      { titulo: 'a', narracion: 'Apple demandó primero. Y OpenAI contraataca ahora. Esto ya es una guerra legal.', visual, impacto },
      { titulo: 'a', narracion: 'b' },
      { titulo: 'a', narracion: 'b' },
    ],
  });
  assert.throws(() => parsearGuion(escena({ frase: 'una guerra legal', resaltar: 'paz' })), Error);
  assert.throws(() => parsearGuion(escena({ frase: 'esto es una frase de seis palabras' })), Error);
  const versus = { tipo: 'versus', lados: [{ texto: 'Apple', clave: 'Apple demandó' }, { texto: 'OpenAI', clave: 'OpenAI contraataca' }] };
  assert.deepEqual(verificarVisuales(parsearGuion(escena({ frase: 'una guerra legal', resaltar: 'guerra' }, versus)) as any), []);
  assert.match(verificarVisuales(parsearGuion(escena({ frase: 'una guerra ilegal' }, versus)) as any)[0], /no está tal cual/);
  // Encima de una clave del visual no es error: solo se avisa (y el video no lo muestra)
  const choca = parsearGuion(escena({ frase: 'Y OpenAI contraataca' }, versus)) as any;
  assert.deepEqual(verificarVisuales(choca), []);
  assert.match(choquesDeImpacto(choca)[0], /no se mostrará/);
});

test('largo de noticias: pide recortar si se pasa y el ejemplo del prompt está dentro del rango', async () => {
  const { LARGO_NOTICIA, palabrasNarracion, problemaDeLargo } = await import('./lib');
  const { readFileSync } = await import('node:fs');
  const conPalabras = (n: number) => {
    const g: any = conVisual(undefined);
    g.escenas[0].narracion = Array.from({ length: n - 4 }, () => 'palabra').join(' ');
    return parsearGuion(g);
  };
  // conVisual trae 4 bloques más con una palabra cada uno (gancho, cierre y dos escenas)
  assert.equal(palabrasNarracion(conPalabras(200)), 200);
  assert.equal(problemaDeLargo(conPalabras(200)), undefined);
  assert.equal(problemaDeLargo(conPalabras(LARGO_NOTICIA.max)), undefined);
  assert.match(problemaDeLargo(conPalabras(320))!, /suma 320 palabras.*Recorta unas 95/);
  assert.match(problemaDeLargo(conPalabras(120))!, /Agrega/);
  // Claude imita el largo del ejemplo: si el ejemplo crece, los videos también
  const ejemplo = parsearGuion(JSON.parse(readFileSync(new URL('../config/ejemplo-noticia.json', import.meta.url), 'utf8')));
  assert.equal(problemaDeLargo(ejemplo), undefined);
  assert.deepEqual(verificarVisuales(ejemplo as any), []);
});

test('sonidos de noticias: cada archivo existe, alterna variantes y cae en el momento de su acción', async () => {
  const { existsSync } = await import('node:fs');
  const { BANCO, efectos, sonidosDeImpacto, sonidosDeVisual } = await import('../src/sonidosNoticia');
  for (const [nombre, s] of Object.entries(BANCO)) {
    for (const a of s.archivos) assert.ok(existsSync(new URL(`../public/sfx/${a}`, import.meta.url)), `${nombre}: falta public/sfx/${a}`);
    assert.ok(s.volumen > 0 && s.volumen <= 1, `${nombre}: volumen fuera de rango`);
  }
  // Tres barras seguidas no repiten la misma grabación
  const barras = efectos(BANCO.barra, [1, 2, 3]);
  assert.equal(new Set(barras.map((e) => e.archivo)).size, 3);
  // La cifra suena al empezar a contar; el confeti del final sale sin sonido
  const cifra = sonidosDeVisual({ tipo: 'cifra', valor: 5, texto: 'x' }, [2]);
  assert.deepEqual(cifra.flatMap((e) => e.en), [2]);
  // Repo: la tarjeta cae y luego el clic en la estrella, sin remate
  const repo = sonidosDeVisual({ tipo: 'repo', nombre: 'a/b', estrellas: 10 } as never, [1]);
  assert.ok(repo.some((e) => e.archivo.includes('select_002') && Math.abs(e.en[0] - 2.32) < 1e-9));
  assert.ok(!repo.some((e) => e.archivo.includes('jingles')));
  // Terminal: tecla en los comandos, campanita solo en la línea "ok"
  const term = sonidosDeVisual({ tipo: 'terminal', clave: 'x', lineas: [{ texto: 'npm i' }, { texto: 'listo', tipo: 'ok' }] }, [1]);
  assert.equal(term.find((e) => e.archivo.includes('confirmation'))!.en.length, 1);
  // Golpe de texto: la palabra resaltada lleva el golpe fuerte y no se duplica con el normal
  const imp = sonidosDeImpacto('son acusaciones de OpenAI', [1, 1.3, 1.8, 2], 'acusaciones');
  assert.deepEqual(imp.find((e) => e.archivo.includes('heavy'))!.en, [1.3]);
  assert.equal(imp.filter((e) => !e.archivo.includes('heavy')).flatMap((e) => e.en).length, 3);
});

test('escenas nuevas de estudio y recursos pre-generados (grano + atmósferas)', async () => {
  const { existsSync } = await import('node:fs');
  const nuevas = [
    {
      tipo: 'tendencia',
      titulo: 'Estrellas',
      puntos: [
        { etiqueta: 'Ene', valor: 10 },
        { etiqueta: 'Feb', valor: 25 },
        { etiqueta: 'Mar', valor: 50 },
      ],
      destacar: 2,
    },
    {
      tipo: 'escala',
      titulo: 'RAM',
      unidad: 'MB',
      items: [
        { etiqueta: 'Rust', valor: 130 },
        { etiqueta: 'Chrome', valor: 496 },
      ],
      destacar: 0,
    },
    { tipo: 'dispositivo3d', forma: 'laptop', imagen: 'ytm-rs/hero.jpg', titulo: 'App' },
    {
      tipo: 'diff',
      archivo: 'app.ts',
      lineas: [
        { tipo: 'antes', texto: 'const a = 1;' },
        { tipo: 'despues', texto: 'const a = 2;' },
      ],
    },
    {
      tipo: 'timeline',
      titulo: 'Historia',
      hitos: [
        { fecha: '2024', texto: 'Inicio' },
        { fecha: '2026', texto: 'v2.0' },
      ],
      destacar: 1,
    },
    {
      tipo: 'imagen',
      imagenes: [{ src: 'ytm-rs/hero.jpg', texto: 'Vista', foco: { x: 45, y: 50, zoom: 1.5, etiqueta: 'Clave' } }],
    },
  ];
  for (const v of nuevas) assert.doesNotThrow(() => parsearGuion(conVisual(v)), v.tipo);
  for (let i = 0; i < 4; i++) {
    assert.ok(existsSync(new URL(`../public/grain/grain-${i}.png`, import.meta.url)), `falta public/grain/grain-${i}.png`);
  }
  for (const a of ['ambiente.wav', 'ambiente-alerta.wav', 'ambiente-pulso.wav']) {
    assert.ok(existsSync(new URL(`../public/sfx/${a}`, import.meta.url)), `falta public/sfx/${a}`);
  }
});

test('voz por canal: terror solo usa su voz y programación nunca la usa', () => {
  const env = { ELEVENLABS_VOICE_ID: 'general', ELEVENLABS_VOICE_ID_CODIGO: 'codigo', ELEVENLABS_VOICE_ID_TERROR: 'https://elevenlabs.io/voices/misteriosa?x=1' };
  assert.equal(vozDeCanal('terror', env), 'misteriosa');
  assert.equal(vozDeCanal('codigo', env), 'codigo');
  assert.equal(vozDeCanal('fiestas', env), 'general');
  // Sin voz de código, programación cae a la general, nunca a la de terror
  assert.equal(vozDeCanal('codigo', { ELEVENLABS_VOICE_ID: 'general', ELEVENLABS_VOICE_ID_TERROR: 'misteriosa' }), 'general');
  // Sin voz de terror, el canal de terror se detiene en lugar de usar otra
  assert.throws(() => vozDeCanal('terror', { ELEVENLABS_VOICE_ID: 'general', ELEVENLABS_VOICE_ID_CODIGO: 'codigo' }), /ELEVENLABS_VOICE_ID_TERROR/);
});

test('voz por canal: la oración solo usa su voz y nunca cae a la de DevMorado', () => {
  assert.equal(vozDeCanal('oracion', { ELEVENLABS_VOICE_ID: 'general', ELEVENLABS_VOICE_ID_ORACION: 'serena' }), 'serena');
  assert.throws(() => vozDeCanal('oracion', { ELEVENLABS_VOICE_ID: 'general', ELEVENLABS_VOICE_ID_CODIGO: 'codigo' }), /ELEVENLABS_VOICE_ID_ORACION/);
});

test('guion de oración: el ejemplo es válido y sus palabras resaltadas se dicen', () => {
  const g = leerGuion('demo-oracion');
  assert.equal(g.canal, 'oracion');
  assert.equal(canalDe(g), 'oracion');
  assert.equal(COMPOSICION.oracion, 'OracionVideo');
  if (g.canal === 'oracion') assert.deepEqual(verificarOracion(g), []);
});

test('guion de terror: el ejemplo es válido, de buen largo y sus claves se dicen', () => {
  const g = leerGuion('demo-terror');
  assert.equal(canalDe(g), 'terror');
  assert.equal(COMPOSICION[canalDe(g)], 'TerrorVideo');
  assert.equal(g.canal === 'terror' ? verificarTerror(g).length : -1, 0, g.canal === 'terror' ? verificarTerror(g).join('\n') : '');
  assert.equal(problemaDeLargoTerror(g), undefined, `palabras: ${palabrasNarracion(g)}`);
});

test('guion de terror: rechaza la puerta fuera de interiores y avisa claves que no se dicen', async () => {
  const { existsSync } = await import('node:fs');
  const base = JSON.parse(JSON.stringify(leerGuion('demo-terror')));
  base.escenas[0].eventos = [{ tipo: 'puerta', clave: 'carretera' }];
  assert.throws(() => parsearGuion(base), /puerta/);
  base.escenas[0].eventos = [{ tipo: 'golpe', clave: 'una frase que no está' }];
  const g = parsearGuion(base);
  assert.ok(g.canal === 'terror' && verificarTerror(g).some((a) => a.includes('una frase que no está')));
  for (const a of ['terror-ambiente.wav', 'terror-golpe.wav', 'terror-susurro.wav', 'terror-chirrido.wav', 'terror-latido.wav', 'terror-zumbido.wav', 'terror-puerta.wav']) {
    assert.ok(existsSync(new URL(`../public/sfx/${a}`, import.meta.url)), `falta public/sfx/${a} (npm run sonidos)`);
  }
});

test('efectos de ElevenLabs: la plantilla solo recibe los que ya se generaron', async () => {
  const { mkdtempSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const path = await import('node:path');
  const dir = mkdtempSync(path.join(tmpdir(), 'efectos-'));
  assert.deepEqual(efectosEleven(path.join(dir, 'no-existe')), {});
  writeFileSync(path.join(dir, 'puerta.wav'), '');
  writeFileSync(path.join(dir, 'puerta.mp3'), '');
  assert.deepEqual(efectosEleven(dir), { puerta: 'sfx/eleven/puerta.wav' });
  // Cada efecto cabe en los límites de la API (0.5–30 s)
  for (const [n, e] of Object.entries(EFECTOS_TERROR)) assert.ok(e.segundos >= 0.5 && e.segundos <= 30, n);
});

test('terror fotorrealista: valida estiloVisual/tomas, calcula tiempos y silencio antes de golpe', async () => {
  const { tiemposTomas, volumenAmbienteTerror } = await import('../src/components/TerrorCine');
  const { huellaToma, promptCompleto, promptEdicion } = await import('./visuales-terror');

  const base = JSON.parse(JSON.stringify(leerGuion('demo-terror')));
  base.estiloVisual = {
    estetica: 'vhs',
    biblia: 'Dark Mexican house at night, handheld camcorder grain, cool bluish shadows, worn plaster walls',
    camaraEtiqueta: 'REC · 03:14',
  };
  // Toma 2 sin clave debe fallar
  base.escenas[0].tomas = [
    { prompt: 'Lonely foggy Mexican rural highway at night lit by dim car headlights' },
    { prompt: 'Same highway with a dark motionless silhouette standing near a pole', editarAnterior: true },
  ];
  assert.throws(() => parsearGuion(base), /clave/);

  // Toma 1 con editarAnterior debe fallar
  base.escenas[0].tomas[0].editarAnterior = true;
  base.escenas[0].tomas[1].clave = 'de pie';
  assert.throws(() => parsearGuion(base), /editarAnterior/);

  // Válido con claves reales
  delete base.escenas[0].tomas[0].editarAnterior;
  base.escenas[0].tomas[0].imagen = 'terror/demo-terror/b1-t0.webp';
  base.escenas[0].tomas[1].imagen = 'terror/demo-terror/b1-t1.webp';
  const valido = parsearGuion(base);
  assert.equal(valido.canal, 'terror');
  if (valido.canal === 'terror') {
    assert.deepEqual(verificarTerror(valido, false), []);
    // Con verificarArchivos = true avisa que faltan los archivos en public/
    assert.ok(verificarTerror(valido, true).some((a) => a.includes('terror/demo-terror/b1-t0.webp')));
  }

  // tiemposTomas programa las tomas con imagen y respeta la anticipación sobre la clave
  const programadas = tiemposTomas(
    [
      { prompt: 'Base shot in dark hallway', imagen: 'a.webp' },
      { prompt: 'Reveal shot in dark hallway', clave: 'sombra', imagen: 'b.webp' },
    ],
    'Caminé despacio por el pasillo y vi una sombra al fondo',
    10,
  );
  assert.equal(programadas.length, 2);
  assert.equal(programadas[0].desde, 0);
  assert.ok(programadas[1].desde > 2 && programadas[1].desde < 9);
  assert.equal(programadas[0].hasta, programadas[1].desde);
  assert.equal(programadas[1].hasta, 10);

  // Silencio previo al golpe: baja antes del impacto y vuelve a subir después
  const vNormal = volumenAmbienteTerror(2, [5], 0.2);
  const vAntes = volumenAmbienteTerror(4.9, [5], 0.2);
  const vDespues = volumenAmbienteTerror(6.2, [5], 0.2);
  assert.equal(vNormal, 0.2);
  assert.ok(vAntes < 0.03, `esperaba silencio previo (<0.03), salió ${vAntes}`);
  assert.equal(vDespues, 0.2);

  // Prompts, huella, selector de proveedor y detección de formato por bytes mágicos
  const { formatoDeImagen, proveedorImagenes, usaMultipartCloudflare } = await import('./visuales-terror');
  const p1 = promptCompleto({ prompt: 'Dark hallway lit by one candle' }, base.estiloVisual);
  const pEdit = promptEdicion({ prompt: 'Add a faint silhouette standing at the far end' }, base.estiloVisual);
  assert.match(p1, /found-footage/);
  assert.match(pEdit, /Edit this exact photograph/);
  assert.notEqual(huellaToma('gpt-image-2.6-flare', 'openai:medium', p1), huellaToma('gpt-image-2.6-flare', 'openai:high', p1));
  assert.notEqual(huellaToma('flux-2-klein-4b', 'cloudflare:576x1024', pEdit, 'h1'), huellaToma('flux-2-klein-4b', 'cloudflare:576x1024', pEdit, 'h2'));

  assert.equal(proveedorImagenes(undefined, { CLOUDFLARE_ACCOUNT_ID: 'acc', CLOUDFLARE_API_TOKEN: 'tok' }), 'cloudflare');
  assert.equal(proveedorImagenes(undefined, { OPENAI_API_KEY: 'sk-1' }), 'openai');
  assert.equal(proveedorImagenes('openai', { CLOUDFLARE_ACCOUNT_ID: 'acc', CLOUDFLARE_API_TOKEN: 'tok' }), 'openai');
  assert.equal(usaMultipartCloudflare('@cf/black-forest-labs/flux-2-klein-4b'), true);
  assert.equal(usaMultipartCloudflare('@cf/black-forest-labs/flux-1-schnell'), false);
  assert.equal(formatoDeImagen(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])).ext, 'png');
  assert.equal(formatoDeImagen(Buffer.from('RIFF\x00\x00\x00\x00WEBP', 'binary')).ext, 'webp');
  assert.equal(formatoDeImagen(Buffer.from([0xff, 0xd8, 0xff, 0xe0])).ext, 'jpg');
});

test('creatividad de terror: bloquea clichés repetidos (tierra mojada, frío en la nuca) y exige al menos un golpe', async () => {
  const { problemasCreatividadTerror } = await import('./lib');
  const g = JSON.parse(JSON.stringify(leerGuion('demo-terror')));
  g.escenas[0].narracion = 'La sala tenía olor a tierra mojada y sentí frío en la nuca.';
  g.escenas.forEach((e: any) => {
    e.eventos = [];
  });
  g.gancho.eventos = [];
  const p = problemasCreatividadTerror(g);
  assert.ok(p.some((m) => m.includes('olor a tierra mojada')), `faltó aviso de tierra mojada: ${p.join(' | ')}`);
  assert.ok(p.some((m) => m.includes('frío en la nuca')), `faltó aviso de frío en la nuca: ${p.join(' | ')}`);
  assert.ok(p.some((m) => m.includes('golpe')), `faltó aviso de golpe obligatorio: ${p.join(' | ')}`);

  // Sin clichés y con al menos un golpe inesperado pasa limpio
  g.escenas[0].narracion = 'El refrigerador dejó de zumbar de golpe y la pantalla marcó un audio nuevo.';
  g.escenas[0].eventos = [{ tipo: 'golpe', clave: 'audio nuevo' }];
  assert.deepEqual(problemasCreatividadTerror(g), []);
});

test('terror cine avanzado: relámpago y pulso son acotados, y GuionTerror acepta portada opcional', async () => {
  const { pulsoLatido, relampagoEn } = await import('../src/components/TerrorCine');
  const muestrasRayo = Array.from({ length: 600 }, (_, i) => relampagoEn(i / 30, 1));
  assert.ok(muestrasRayo.every((v) => v >= 0 && v <= 1));
  assert.ok(muestrasRayo.some((v) => v > 0.5), 'debe disparar al menos un destello');
  const muestrasLatido = Array.from({ length: 90 }, (_, i) => pulsoLatido(i / 30, 72));
  assert.ok(muestrasLatido.every((v) => v >= 0 && v <= 1));
  assert.ok(muestrasLatido.some((v) => v > 0.8), 'debe alcanzar un pico de latido');

  const g = JSON.parse(JSON.stringify(leerGuion('demo-terror')));
  g.portada = { titulo: 'Nadie tocó la puerta', frase: 'Pero alguien abrió desde adentro.' };
  const parsed = parsearGuion(g);
  assert.equal(parsed.canal, 'terror');
  if (parsed.canal === 'terror') assert.equal(parsed.portada?.titulo, 'Nadie tocó la puerta');
});

test('terror bloque 5: overlays diegéticos, resolución HD Cloudflare y continuidad de escenario', async () => {
  const { promptContinuidad, resolucionCloudflare } = await import('./visuales-terror');
  assert.deepEqual(resolucionCloudflare(undefined, {}), { nombre: 'hd', ancho: 768, alto: 1344 });
  assert.deepEqual(resolucionCloudflare('rapida', {}), { nombre: 'rapida', ancho: 576, alto: 1024 });
  assert.deepEqual(resolucionCloudflare('full', {}), { nombre: 'full', ancho: 1088, alto: 1920 });
  assert.throws(() => resolucionCloudflare('4k', {}));

  const pc = promptContinuidad({ prompt: 'Close view of the hallway door', referenciaEscenario: true }, { estetica: 'cine', biblia: '35mm dark mood' });
  assert.match(pc, /location continuity/i);
  assert.match(pc, /Close view of the hallway door/);

  const g = JSON.parse(JSON.stringify(leerGuion('demo-terror')));
  g.escenas[0].overlay = { tipo: 'nota-voz', remitente: 'Desconocido', hora: '03:07 AM', duracion: '0:11', grabando: true };
  g.escenas[1].overlay = { tipo: 'notificacion', app: 'Mensajes', remitente: 'Lucía', mensaje: 'No voltees', hora: '03:08 AM' };
  g.escenas[2].overlay = { tipo: 'expediente', titulo: 'BITÁCORA', texto: '02:47 AM — Parada piso 13', sello: 'PISO 13', clave: 'frase inexistente' };
  const parsed = parsearGuion(g);
  assert.equal(parsed.canal, 'terror');
  if (parsed.canal === 'terror') {
    const avisos = verificarTerror(parsed, false);
    assert.ok(avisos.some((a) => a.includes('overlay.clave')));
  }
});

test('escenas tech pro (Bloque 1 + 4): mapa3d, chat-ia, repo, cita, Power-Words y riser/subdrop', async () => {
  const { existsSync } = await import('node:fs');
  const { esPalabraFuerte } = await import('../src/subtitulos');
  const { coordAAngulos } = await import('../src/components/EscenasTech');

  assert.equal(esPalabraFuerte('70%'), true);
  assert.equal(esPalabraFuerte('$299'), true);
  assert.equal(esPalabraFuerte('millones'), true);
  assert.equal(esPalabraFuerte('gratis!'), true);
  assert.equal(esPalabraFuerte('porque'), false);

  const [phi, theta] = coordAAngulos(19.43, -99.13);
  assert.ok(Number.isFinite(phi) && Number.isFinite(theta));

  const demo = leerGuion('demo-tech-pro');
  assert.equal(demo.canal, 'codigo');
  assert.deepEqual(verificarVisuales(demo as any), []);
  for (const a of ['riser.wav', 'subdrop.wav']) {
    assert.ok(existsSync(new URL(`../public/sfx/${a}`, import.meta.url)), `falta public/sfx/${a}`);
  }
});

test('noticias bloque 2: extrae og:image limpias, detecta repos GitHub y lee dimensiones reales de PNG/JPG', async () => {
  const { readFileSync } = await import('node:fs');
  const { extraerImagenesHtml, extraerRepoGithub, medidasImagen } = await import('./noticias');

  const html = `
    <html><head>
      <meta property="og:image" content="/img/hero-noticia.jpg" />
      <meta name="twitter:image" content="https://cdn.example.com/logo.svg" />
    </head><body><article>
      <img src="/avatars/autor.png" />
      <img src="/img/hero-noticia-640x360.jpg?w=640" width="640" />
      <img src="/img/tiny.jpg" width="120" />
      <img data-src="https://cdn.example.com/captura-app.webp" width="1200" />
      <a href="https://github.com/topics/rust">Rust</a>
      <a href="https://github.com/shuding/cobe">Cobe</a>
    </article></body></html>`;

  assert.deepEqual(extraerImagenesHtml(html, 'https://tech.example.com/nota/1'), [
    'https://tech.example.com/img/hero-noticia.jpg',
    'https://cdn.example.com/captura-app.webp',
  ]);
  assert.equal(extraerRepoGithub('https://tech.example.com/nota/1', html), 'shuding/cobe');
  assert.equal(extraerRepoGithub('https://github.com/remotion-dev/remotion/releases'), 'remotion-dev/remotion');

  const png = medidasImagen(readFileSync(new URL('../public/grain/grain-0.png', import.meta.url)));
  assert.deepEqual(png, { ext: 'png', ancho: 256, alto: 256 });
  const jpg = medidasImagen(readFileSync(new URL('../public/ytm-rs/hero.jpg', import.meta.url)));
  assert.ok(jpg && jpg.ext === 'jpg' && jpg.ancho > 400 && jpg.alto > 200);
  assert.equal(medidasImagen(Buffer.from('<html>404</html>')), null);
});

test('code morphing (Bloque 3): tokeniza con Prism, empareja LCS + reordenados y calcula tiempos/medidas', async () => {
  const { medidasMorph, planearMorph, tiemposMorph, tokenizarCodigo } = await import('../src/morphCodigo');
  const { clavesDe } = await import('../src/momentos');
  const { sonidosDeVisual } = await import('../src/sonidosNoticia');

  const toks = tokenizarCodigo('const total = precio * 2;\nconsole.log(total);', 'javascript');
  assert.ok(toks.some((t) => t.texto === 'const' && t.linea === 0 && t.col === 0));
  assert.ok(toks.some((t) => t.texto === 'console' && t.linea === 1 && t.col === 0));
  assert.ok(toks.every((t) => t.texto.trim().length > 0));

  const plan = planearMorph(
    'const a = 1;\nconst total = a + 2;',
    'const total = a + 2;\nconst a = 10;',
    'javascript',
  );
  // "total" cambió de línea 1 a línea 0 y debe viajar como 'mover' (no desaparecer y reaparecer)
  const totalMov = plan.transiciones.find((t) => t.tipo === 'mover' && t.texto === 'total');
  assert.ok(totalMov && totalMov.tipo === 'mover' && totalMov.desde.linea === 1 && totalMov.hasta.linea === 0);
  assert.ok(plan.transiciones.some((t) => t.tipo === 'salir' && t.texto === '1'));
  assert.ok(plan.transiciones.some((t) => t.tipo === 'entrar' && t.texto === '10'));
  assert.ok(plan.lineasCambiadas.includes(1) && plan.lineasCambiadas.includes(2));

  const med = medidasMorph(
    [{ codigo: 'const x = 1;' }, { codigo: 'const resultado: string[] = items.filter((p) => p.precio > 100);' }],
    885,
    540,
  );
  assert.ok(med.tamFuente >= 21 && med.tamFuente <= 36 && med.altoLinea > med.tamFuente);

  const ts = tiemposMorph([{ codigo: 'a' }, { codigo: 'b', clave: 'b' }, { codigo: 'c' }] as any, [3.2], 12);
  assert.equal(ts.length, 2);
  assert.ok(ts[0] >= 0.6 && ts[1] >= ts[0] + 1.35);

  const visualMorph = {
    tipo: 'morph' as const,
    archivo: 'precios.ts',
    pasos: [
      { titulo: 'Antes', codigo: 'let x = 1;' },
      { titulo: 'Mejor', codigo: 'const x = 2;', clave: 'mejor' },
    ],
    salida: 'ok',
  };
  assert.deepEqual(clavesDe(visualMorph), ['mejor']);
  assert.ok(sonidosDeVisual(visualMorph, [2.5]).length >= 2);
});

test('transiciones cine + light leaks + Lottie (Bloque 5): conserva frames exactos y assets Lottie válidos', async () => {
  const { readFileSync } = await import('node:fs');
  const { MITAD_TRANS, TRANS_CINE_FRAMES, duracionSecuenciaTransicion, tipoCorteCine, totalFramesConTransiciones } = await import('../src/transicionesCine');

  assert.equal(MITAD_TRANS * 2, TRANS_CINE_FRAMES);
  for (const bloques of [[90], [90, 120], [180, 240, 210, 300, 150], [120, 150, 180, 140, 160, 190, 130]]) {
    const suma = bloques.reduce((a, b) => a + b, 0);
    assert.equal(totalFramesConTransiciones(bloques), suma);
  }
  assert.equal(duracionSecuenciaTransicion(100, 0, 3), 100 + MITAD_TRANS);
  assert.equal(duracionSecuenciaTransicion(100, 1, 3), 100 + TRANS_CINE_FRAMES);
  assert.equal(duracionSecuenciaTransicion(100, 2, 3), 100 + MITAD_TRANS);
  assert.equal(tipoCorteCine(0, 5), 'zoom');
  assert.equal(tipoCorteCine(4, 5), 'zoom');
  assert.equal(tipoCorteCine(1, 5), 'slide-right');
  assert.equal(tipoCorteCine(2, 5), 'wipe-diag');

  for (const archivo of ['spark-burst.json', 'pulse-live.json', 'check-morph.json']) {
    const data = JSON.parse(readFileSync(new URL(`../src/lottie/${archivo}`, import.meta.url), 'utf8'));
    assert.ok(data.v && Array.isArray(data.layers) && data.layers.length > 0, `Lottie inválido: ${archivo}`);
  }
});

test('sidechain ducking: baja bajo la voz real y respira en pausas y cortes sin pumping entre palabras seguidas', async () => {
  const { tramosDeVoz, volumenAmbienteSidechain } = await import('../src/sonidosNoticia');
  const tramos = tramosDeVoz(
    [0, 5],
    [4.5, 4.5],
    [
      [
        { texto: 'Hola', inicio: 1.0, fin: 1.3 },
        { texto: 'mundo', inicio: 1.38, fin: 1.8 },
        { texto: 'pausa', inicio: 2.8, fin: 3.3 },
      ],
      undefined,
    ],
  );
  // "Hola" y "mundo" se fusionan en un solo tramo (hueco 0.08 s < 0.24 s); "pausa" abre otro tramo
  assert.equal(tramos.length, 3);
  assert.deepEqual(tramos[0], [1.0, 1.8]);
  const vHablando = volumenAmbienteSidechain(1.5, 10, true, tramos, [5]);
  const vPausa = volumenAmbienteSidechain(2.35, 10, true, tramos, [5]);
  const vInicio = volumenAmbienteSidechain(0, 10, true, tramos, [5]);
  const vFin = volumenAmbienteSidechain(10, 10, true, tramos, [5]);
  assert.ok(vHablando < 0.055, `debe atenuar bajo la voz: ${vHablando}`);
  assert.ok(vPausa > 0.1, `debe subir en la pausa real: ${vPausa}`);
  assert.equal(vInicio, 0);
  assert.equal(vFin, 0);
});




// ── Rediseño de noticias: temática, maquetación, subtítulos, cortes y cierre ──
import { PERFILES, acentosDeBloques, detectarTematica } from '../src/tematica';
import { RECORTE_MAX, SUBTITULOS, ZONA, altoPanelFoto, disposicionEscena, encuadrarFoto, opcionesEncuesta } from '../src/composicion';
import { agruparParaLeer } from '../src/subtitulos';
import { planDeCortes } from '../src/transicionesCine';
import { insigniaNoticia } from '../src/transiciones';
import { agregarMedidas } from './lib';

const guionNoticia = (titulo: string, narraciones: string[], tematica?: GuionCodigo['tematica']): GuionCodigo =>
  ({
    slug: 'prueba',
    tema: titulo,
    gancho: { titulo, narracion: narraciones[0] ?? titulo },
    escenas: narraciones.slice(1).map((n, i) => ({ titulo: `Escena ${i + 1}`, narracion: n })),
    cierre: { titulo: '¿Qué opinas?', narracion: 'Te leo.' },
    ...(tematica ? { tematica } : {}),
  }) as unknown as GuionCodigo;

test('detectarTematica clasifica por palabras clave y respeta la temática fijada', () => {
  assert.equal(detectarTematica(guionNoticia('Filtran datos de DoorDash', ['Hackers robaron contraseñas con un ransomware y una vulnerabilidad'])), 'ciberseguridad');
  assert.equal(detectarTematica(guionNoticia('Gemini Live: la IA que ve y habla', ['El nuevo modelo de inteligencia artificial de Google', 'El LLM responde en tiempo real'])), 'ia');
  assert.equal(detectarTematica(guionNoticia('GTA VI gana el Juego del Año', ['Rockstar arrasa en The Game Awards con su videojuego'])), 'videojuegos');
  // Sin señales claras, cae en tecnología general
  assert.equal(detectarTematica(guionNoticia('Una noticia', ['Pasó algo hoy'])), 'tecnologia');
  // La temática del guion manda sobre la detección
  assert.equal(detectarTematica(guionNoticia('Filtran datos', ['ransomware y contraseñas'], 'programacion')), 'programacion');
});

test('acentosDeBloques solo usa los dos colores de la temática y abre y cierra con el principal', () => {
  const p = PERFILES.ciberseguridad;
  const a = acentosDeBloques(p, 7);
  assert.equal(a.length, 7);
  assert.equal(a[0], p.colores[0]);
  assert.equal(a[6], p.colores[0]);
  for (const c of a) assert.ok(c === p.colores[0] || c === p.colores[1]);
});

test('disposicionEscena deja el visual entre el titular y la zona de subtítulos', () => {
  const visuales = [
    { tipo: 'tarjetas', items: [{ titulo: 'a' }, { titulo: 'b' }] },
    { tipo: 'cifra', valor: 14, sufijo: '%', etiqueta: 'x' },
    { tipo: 'imagen', imagenes: [{ src: 'a.png' }] },
    { tipo: 'titular', fuente: 'x', titular: 'y' },
  ] as unknown as EscenaCodigo['visual'][];
  // El titular de escena más largo de las noticias publicadas tiene 28 caracteres; aquí se prueba con 46
  for (const titulo of ['¿Qué pasó?', 'Mismo precio, pesos abiertos', 'Un titular largo que pide dos renglones enteros']) {
    for (const v of visuales) {
      const d = disposicionEscena(titulo, v);
      assert.ok(d.titulo.top >= ZONA.arriba, 'titular dentro de la zona segura');
      assert.ok(d.titulo.lineas <= 2, 'el titular no pasa de dos renglones');
      const finTitulo = d.titulo.top + d.titulo.lineas * d.titulo.fs;
      assert.ok(d.visual.top >= finTitulo, 'el visual no tapa el titular');
      assert.ok(d.visual.top + d.visual.alto <= SUBTITULOS.arriba, 'el visual no invade los subtítulos');
      assert.ok(d.visual.left >= ZONA.izquierda - 10 && d.visual.left + d.visual.ancho <= 1080 - 40);
    }
  }
});

test('altoPanelFoto y encuadrarFoto llenan el panel sin deformar ni dejar huecos', () => {
  // Panorámica 16:9 en un panel de 900: alto ≈ natural × recorte, nunca más del máximo
  const alto = altoPanelFoto({ ancho: 1600, alto: 900 }, 900, 800);
  assert.ok(alto <= 800 && alto >= Math.min(800, 470));
  assert.ok(alto <= Math.ceil(900 * (900 / 1600) * RECORTE_MAX) || alto === 470);
  // Captura vertical: usa todo el alto disponible
  assert.equal(altoPanelFoto({ ancho: 800, alto: 2400 }, 900, 760), 760);
  assert.equal(altoPanelFoto(undefined, 900, 640), 640);
  for (const [fx, fy, zoom] of [[50, 50, 1], [0, 0, 1.2], [100, 100, 1.1], [30, 80, 1.35]]) {
    const e = encuadrarFoto({ ancho: 1600, alto: 900 }, { ancho: 900, alto: 620 }, fx, fy, zoom);
    // Proporción intacta
    assert.ok(Math.abs(e.ancho / e.alto - 1600 / 900) < 0.01);
    // Cubre el panel entero
    assert.ok(e.x <= 0.5 && e.y <= 0.5 && e.x + e.ancho >= 899.5 && e.y + e.alto >= 619.5);
  }
});

test('agruparParaLeer arma renglones cortos que no terminan en artículo o preposición', () => {
  const palabras = 'Más de veinticinco millones de líneas quedaron suspendidas por no vincular su número con el registro.'
    .split(' ')
    .map((texto) => ({ texto }));
  const grupos = agruparParaLeer(palabras, 4, 18);
  assert.equal(grupos.flat().length, palabras.length, 'no se pierde ninguna palabra');
  for (const g of grupos) {
    assert.ok(g.length <= 4 + 1);
    const ultima = g[g.length - 1].texto.toLowerCase();
    if (g !== grupos[grupos.length - 1] && !/[.,;:!?]$/.test(ultima)) assert.ok(!['de', 'el', 'la', 'con', 'por', 'su'].includes(ultima), `renglón termina en "${ultima}"`);
  }
});

test('planDeCortes no repite el mismo corte dos veces seguidas', () => {
  for (const p of Object.values(PERFILES)) {
    const cortes = planDeCortes(p.cortes, ['medio', 'medio', 'lista', 'lista', 'dato', 'documento', null]);
    assert.equal(cortes.length, 7);
    assert.equal(cortes[0], p.cortes[0]);
    for (let i = 1; i < cortes.length; i++) assert.notEqual(cortes[i], cortes[i - 1]);
  }
});

test('opcionesEncuesta detecta preguntas A o B cortas', () => {
  assert.deepEqual(opcionesEncuesta('¿PHP o Rust?'), ['PHP', 'Rust']);
  assert.deepEqual(opcionesEncuesta('¿Merecido o robado?'), ['Merecido', 'Robado']);
  assert.equal(opcionesEncuesta('¿Ya vinculaste tu línea?'), null);
  assert.equal(opcionesEncuesta('¿Prefieres pagar la suscripción completa o seguir con la versión gratuita?'), null);
});

test('insigniaNoticia aterriza en el renglón del encabezado', () => {
  const p = insigniaNoticia(2, 5);
  assert.equal(p.y, 198);
  assert.ok(p.ancho > 40 && p.ancho < 140);
});

test('agregarMedidas añade el tamaño real de las imágenes y deja intactos los videos', () => {
  const g = {
    ...guionNoticia('x', ['a', 'b']),
    escenas: [
      { titulo: 'e', narracion: 'n', visual: { tipo: 'imagen', imagenes: [{ src: 'mexico/no-existe.png' }, { src: 'clip.mp4' }] } },
    ],
  } as unknown as GuionCodigo;
  const out = agregarMedidas(g);
  const ims = (out.escenas[0].visual as { imagenes: { medidas?: unknown }[] }).imagenes;
  // Un archivo inexistente no rompe nada: simplemente queda sin medidas
  assert.equal(ims[0].medidas, undefined);
  assert.equal(ims[1].medidas, undefined);
});

// ── Cuerpo completo, cortes nuevos, efectos de fotos y clips, tarjetas de noticias ──
import { efectoDeMedio, estiloEfecto } from '../src/components/noticia/efectosMedio';
import { formatoTarjetas } from '../src/components/noticia/TarjetasNoticia';
import { medidasDeArchivo, problemaDeLargoComedia, vozDePersonaje } from './lib';

test('planDeCortes reparte los cortes: en 6 cortes no repite ninguno si el tema tiene seis', () => {
  for (const p of Object.values(PERFILES)) {
    const cortes = planDeCortes(p.cortes, ['medio', 'lista', 'dato', 'medio', 'documento', null]);
    assert.equal(new Set(cortes).size, cortes.length, `${p.etiqueta}: ${cortes.join(', ')}`);
  }
});

test('efectoDeMedio no repite efecto en fotos seguidas y usa encendido o enfoque en clips', () => {
  for (const semilla of [0, 1, 7, 12345]) {
    for (let i = 1; i < 6; i++) assert.notEqual(efectoDeMedio(semilla, i, false), efectoDeMedio(semilla, i - 1, false));
    assert.ok(['encendido', 'enfoque'].includes(efectoDeMedio(semilla, 0, true)));
  }
  // Al terminar la entrada, la imagen queda sin filtros ni recortes
  for (const e of ['obturador', 'enfoque', 'franjas', 'revelado', 'encendido'] as const) assert.deepEqual(estiloEfecto(e, 1, 900, 500), {});
});

test('altoPanelFoto con recorte 1 respeta la proporción exacta (clips)', () => {
  assert.equal(altoPanelFoto({ ancho: 1280, alto: 720 }, 885, 800, 1), Math.round(885 * (720 / 1280)));
});

test('formatoTarjetas: lista y mazo se alternan, mosaico para 4 a 6, etiquetas siguen igual', () => {
  assert.equal(formatoTarjetas(3, false, 1), 'lista');
  assert.equal(formatoTarjetas(3, false, 2), 'mazo');
  assert.equal(formatoTarjetas(5, false, 3), 'mosaico');
  assert.equal(formatoTarjetas(3, true, 2), null);
  assert.equal(formatoTarjetas(1, false, 2), null);
});

test('medidasDeArchivo lee el tamaño de los clips de video', () => {
  assert.deepEqual(medidasDeArchivo('gemini-live/arbol.mp4'), { ancho: 1280, alto: 720 });
  assert.equal(medidasDeArchivo('no-existe.mp4'), undefined);
});

test('canal comedia: valida demo-comedia, composición y voces por personaje', () => {
  const g = leerGuion('demo-comedia');
  assert.equal(canalDe(g), 'comedia');
  assert.equal(COMPOSICION.comedia, 'ComediaVideo');
  assert.equal(g.canal, 'comedia');
  assert.equal(problemaDeLargoComedia(g), undefined);
  assert.deepEqual(vozDePersonaje('senior', { ELEVENLABS_VOICE_ID_SENIOR: 'voz-rafa', ELEVENLABS_VOICE_ID: 'voz-gen' }), {
    id: 'voz-rafa',
    propia: true,
  });
  assert.deepEqual(vozDePersonaje('junior', { ELEVENLABS_VOICE_ID: 'voz-gen' }), {
    id: 'voz-gen',
    propia: false,
  });
});

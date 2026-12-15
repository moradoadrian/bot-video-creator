/**
 * Qué campos tiene cada visual. Es la forma que dibuja el formulario: '' es texto, 0 es número,
 * y una lista trae un elemento de muestra. Lo que se deja vacío no se guarda.
 * Los límites (largos, mínimos) no se repiten aquí: los revisa el servidor con los esquemas de scripts/lib.ts.
 */
type Forma = Record<string, any>;

const item = { texto: '', detalle: '', icono: '', clave: '' };

export const VISUALES: Record<string, { nombre: string; forma: Forma; inicial: Forma }> = {
  imagen: {
    nombre: 'Imágenes o clips reales',
    forma: { imagenes: [{ src: '', texto: '', detalle: '', clave: '' }] },
    inicial: { imagenes: [{ src: '' }] },
  },
  tarjetas: { nombre: 'Tarjetas', forma: { items: [item] }, inicial: { items: [{ texto: 'Primera' }, { texto: 'Segunda' }] } },
  flujo: { nombre: 'Flujo de pasos', forma: { pasos: [item] }, inicial: { pasos: [{ texto: 'Inicio' }, { texto: 'Fin' }] } },
  recorrido: { nombre: 'Recorrido con cámara', forma: { pasos: [item] }, inicial: { pasos: [{ texto: 'Inicio' }, { texto: 'Fin' }] } },
  versus: { nombre: 'Uno contra otro', forma: { lados: [item] }, inicial: { lados: [{ texto: 'Este' }, { texto: 'El otro' }] } },
  suma: { nombre: 'Suma: A + B = C', forma: { partes: [item], resultado: item }, inicial: { partes: [{ texto: 'A' }, { texto: 'B' }], resultado: { texto: 'C' } } },
  red: { nombre: 'Red: un centro y sus nodos', forma: { centro: item, nodos: [item] }, inicial: { centro: { texto: 'Centro' }, nodos: [{ texto: 'Nodo' }, { texto: 'Otro' }] } },
  cascada: { nombre: 'Efecto dominó', forma: { fichas: [item] }, inicial: { fichas: [{ texto: 'Primero' }, { texto: 'Después' }] } },
  verificar: {
    nombre: 'Verdadero o falso',
    forma: { items: [{ texto: '', clave: '', veredicto: '', claveVeredicto: '' }] },
    inicial: { items: [{ texto: 'Dicen que', veredicto: 'confirmado', claveVeredicto: 'cierto' }, { texto: 'También', veredicto: 'falso', claveVeredicto: 'falso' }] },
  },
  titular: {
    nombre: 'Titular de noticia',
    forma: { medio: '', titular: '', resumen: '', clave: '', subrayar: '', claveSubrayar: '' },
    inicial: { medio: 'Medio', titular: 'Escribe el titular' },
  },
  cifra: {
    nombre: 'Una cifra grande',
    forma: { valor: 0, prefijo: '', sufijo: '', texto: '', detalle: '', maximo: 0, clave: '' },
    inicial: { valor: 100, texto: 'Qué significa' },
  },
  grafica: {
    nombre: 'Gráfica de barras',
    forma: { titulo: '', unidad: '', barras: [{ etiqueta: '', valor: 0, clave: '' }], destacar: 0 },
    inicial: { barras: [{ etiqueta: 'Uno', valor: 10 }, { etiqueta: 'Otro', valor: 25 }] },
  },
  tendencia: {
    nombre: 'Gráfica de línea',
    forma: { titulo: '', unidad: '', puntos: [{ etiqueta: '', valor: 0, clave: '' }], destacar: 0 },
    inicial: { puntos: [{ etiqueta: '2024', valor: 10 }, { etiqueta: '2025', valor: 18 }, { etiqueta: '2026', valor: 30 }] },
  },
  escala: {
    nombre: 'Comparar tamaños',
    forma: { titulo: '', unidad: '', items: [{ etiqueta: '', valor: 0, detalle: '', clave: '' }], destacar: 0 },
    inicial: { items: [{ etiqueta: 'Chico', valor: 10 }, { etiqueta: 'Grande', valor: 50 }] },
  },
  timeline: {
    nombre: 'Línea de tiempo',
    forma: { titulo: '', hitos: [{ fecha: '', texto: '', detalle: '', clave: '' }], destacar: 0 },
    inicial: { hitos: [{ fecha: '2025', texto: 'Empezó' }, { fecha: '2026', texto: 'Cambió' }] },
  },
  terminal: {
    nombre: 'Terminal',
    forma: { clave: '', lineas: [{ texto: '', tipo: '' }] },
    inicial: { clave: 'terminal', lineas: [{ texto: 'npm install', tipo: 'comando' }, { texto: 'listo', tipo: 'ok' }] },
  },
  'chat-ia': {
    nombre: 'Chat con IA',
    forma: { modelo: '', prompt: '', respuesta: '', destacar: '', clavePrompt: '', claveRespuesta: '' },
    inicial: { modelo: 'Claude', prompt: 'Lo que pides', respuesta: 'Lo que contesta' },
  },
  repo: {
    nombre: 'Repositorio de GitHub',
    forma: { nombre: '', descripcion: '', lenguaje: '', estrellas: 0, tags: [''], clave: '' },
    inicial: { nombre: 'dueño/proyecto', descripcion: 'Qué hace', estrellas: 1000 },
  },
  diff: {
    nombre: 'Código: antes y después',
    forma: { archivo: '', titulo: '', clave: '', lineas: [{ tipo: '', texto: '' }] },
    inicial: { archivo: 'app.js', lineas: [{ tipo: 'antes', texto: 'var x = 1' }, { tipo: 'despues', texto: 'const x = 1' }] },
  },
  morph: {
    nombre: 'Código que se transforma',
    forma: { archivo: '', lenguaje: '', pasos: [{ titulo: '', codigo: '', clave: '' }], salida: '' },
    inicial: { archivo: 'app.js', pasos: [{ titulo: 'Antes', codigo: 'var x = 1' }, { titulo: 'Después', codigo: 'const x = 1' }] },
  },
  celular: {
    nombre: 'Celular con notificaciones',
    forma: { app: '', notificaciones: [{ titulo: '', texto: '', clave: '' }] },
    inicial: { app: 'App', notificaciones: [{ titulo: 'Aviso', texto: 'Qué dice la notificación' }] },
  },
  alerta: {
    nombre: 'Alerta del sistema',
    forma: { nivel: '', titulo: '', texto: '', boton: '', clave: '' },
    inicial: { nivel: 'aviso', titulo: 'Atención', texto: 'Qué está pasando' },
  },
  cita: {
    nombre: 'Cita textual',
    forma: { autor: '', cargo: '', texto: '', resaltar: '', fuente: '', clave: '' },
    inicial: { autor: 'Quién lo dijo', texto: 'Lo que dijo' },
  },
  mapa3d: {
    nombre: 'Globo terráqueo',
    forma: { titulo: '', puntos: [{ nombre: '', lat: 0, lon: 0, detalle: '', clave: '' }], destacar: 0 },
    inicial: { puntos: [{ nombre: 'México', lat: 19.4, lon: -99.1 }] },
  },
  dispositivo3d: {
    nombre: 'Captura en un dispositivo 3D',
    forma: { forma: '', imagen: '', titulo: '', detalle: '', clave: '' },
    inicial: { forma: 'laptop', imagen: '' },
  },
};

/** Campos que se eligen de una lista. */
export const OPCIONES: Record<string, string[]> = {
  nivel: ['peligro', 'aviso', 'info'],
  veredicto: ['confirmado', 'sin-pruebas', 'falso'],
  forma: ['laptop', 'tablet', 'celular'],
  icono: [
    'pantalla', 'servidor', 'base-datos', 'api', 'cursor', 'imagen', 'formulario', 'menu', 'engrane', 'escudo', 'lista', 'capas', 'check',
    'carrito', 'codigo', 'rayo', 'gota', 'usuario', 'nube', 'candado', 'avion', 'torre', 'alerta', 'reloj', 'antena',
  ],
  escenario: ['bosque', 'casa', 'pasillo', 'cuarto', 'carretera', 'cementerio'],
  luz: ['luna', 'linterna', 'vela'],
};
export const TIPOS_LINEA: Record<string, string[]> = { terminal: ['comando', 'salida', 'error', 'ok'], diff: ['contexto', 'antes', 'despues'] };

export const NOMBRES: Record<string, string> = {
  src: 'Archivo',
  imagen: 'Imagen',
  junto: 'Segunda imagen',
  clave: 'Entra cuando la voz dice',
  claveVeredicto: 'El sello cae cuando la voz dice',
  clavePrompt: 'La pregunta entra cuando la voz dice',
  claveRespuesta: 'La respuesta entra cuando la voz dice',
  claveSubrayar: 'Se subraya cuando la voz dice',
  subrayar: 'Qué subrayar (copiado del titular)',
  imagenes: 'Imágenes',
  items: 'Elementos',
  lineas: 'Líneas',
  destacar: 'Destacar',
  maximo: 'De un total de',
  prefijo: 'Antes del número',
  sufijo: 'Después del número',
  detalle: 'Detalle',
  icono: 'Ícono',
  codigo: 'Código',
  descripcion: 'Descripción',
  boton: 'Botón',
  titulo: 'Título',
  prompt: 'Lo que pides',
  tags: 'Etiquetas',
  lat: 'Latitud',
  lon: 'Longitud',
  centro: 'Centro',
};
export const nombreDe = (k: string) => NOMBRES[k] ?? k[0].toUpperCase() + k.slice(1).replace(/([A-Z])/g, (m) => ' ' + m.toLowerCase());

/** Quita lo que quedó vacío para que el guion no guarde campos sin contenido. */
export const sinVacios = (v: any): any => {
  if (Array.isArray(v)) return v.map(sinVacios).filter((x) => x !== undefined && x !== '');
  if (v && typeof v === 'object') {
    const pares = Object.entries(v)
      .map(([k, x]) => [k, sinVacios(x)] as const)
      .filter(([, x]) => x !== undefined && x !== '');
    return pares.length ? Object.fromEntries(pares) : undefined;
  }
  return v;
};

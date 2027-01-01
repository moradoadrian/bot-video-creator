import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import tls from 'node:tls';
import vm from 'node:vm';
import { z } from 'zod';
import { MAX_COLUMNAS_CONSOLA, inicioDePasos, medidasDepurador, tiemposDePasos } from '../src/depurador';
import { MAX_COLUMNAS_CONSOLA_ANIMACION, MAX_SALIDA_VISIBLE, medidasEditor } from '../src/medidas';
import { clavesDe, momentosClave, tiemposFrase, ventanaImpacto } from '../src/momentos';
import { MAX_CIFRA, textoCifra } from '../src/cifras';
import { CAMARAS_TERROR, Canal, EMOCIONES_COMEDIA, ESCENARIOS_TERROR, ESTILOS_TERROR, EVENTOS_TERROR, EscenaCodigo, FASES_CILINDRO, Guion, GuionCerrajeria, GuionCodigo, GuionComedia, GuionOracion, GuionTerror, ICONOS, ICONOS_CODIGO, LUCES_TERROR, Marca, NIVELES_ALERTA, PERSONAJES_COMEDIA, PLANOS_COMEDIA, POSES_COMEDIA, PersonajeComedia, RISAS_COMEDIA, TIPOS_LINEA, TRANSICIONES_TOMA_TERROR, VEREDICTOS, Timing, Visual } from '../src/types';
import { TEMATICAS } from '../src/tematica';
import { calcularAnimacion, verificarAnimacion } from './animaciones';
import { trazar } from './traza';

// En redes que inspeccionan HTTPS (proxy o antivirus de empresa) el certificado lo firma una CA que Windows
// conoce pero Node no: fetch falla con SELF_SIGNED_CERT_IN_CHAIN. Se suman los certificados del sistema.
try {
  tls.setDefaultCACertificates([...tls.getCACertificates('default'), ...tls.getCACertificates('system')]);
} catch {
  // Node sin estas funciones (antes de 22.19): se queda con sus certificados.
}

/** fetch que reintenta cortes de red, 429 y errores 5xx de la API (hasta 4 intentos, esperando 3, 6 y 9 s). */
export const fetchConReintentos = async (url: string, init: RequestInit): Promise<Response> => {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, init);
      if ((res.status === 429 || res.status >= 500) && i < 4) {
        console.warn(`  ⚠ La API respondió ${res.status}; reintento ${i}…`);
      } else return res;
    } catch (e: any) {
      if (i >= 4) throw new Error(`${e.message}${e.cause ? ` (${e.cause.code ?? e.cause.message ?? e.cause})` : ''}`);
      console.warn(`  ⚠ Falla de red (${e.cause?.code ?? e.message}); reintento ${i}…`);
    }
    await new Promise((r) => setTimeout(r, 3000 * i));
  }
};

export const RAIZ = path.resolve(__dirname, '..');
export const dirContenido = (slug: string) => path.join(RAIZ, 'content', slug);
export const dirAudio = (slug: string) => path.join(RAIZ, 'public', 'audio', slug);
export const dirOracionFondos = (slug: string) => path.join(RAIZ, 'public', 'oracion', slug);
export const dirTerrorVisuales = (slug: string) => path.join(RAIZ, 'public', 'terror', slug);

/** Límites del editor en pantalla (fuente de 38 px en 1080 de ancho, sin invadir la zona de TikTok). */
export const MAX_LINEAS = 10;
export const MAX_COLUMNAS = 35;

const Bloque = (maxTitulo: number) => z.object({ titulo: z.string().max(maxTitulo), narracion: z.string() });
const Comun = {
  slug: z.string().regex(/^[a-z0-9-]+$/),
  tema: z.string(),
  gancho: Bloque(40),
  cierre: Bloque(36),
  descripcion: z.string(),
  hashtags: z.array(z.string()).max(8),
};

const Codigo = z
  .string()
  .refine((c) => c.split('\n').length <= MAX_LINEAS, `El código debe tener máximo ${MAX_LINEAS} líneas`)
  .refine(
    (c) => c.split('\n').every((l) => l.length <= MAX_COLUMNAS),
    `Cada línea de código debe tener máximo ${MAX_COLUMNAS} caracteres para que quepa en pantalla`,
  );

const Item = z.object({
  texto: z.string().max(22),
  detalle: z.string().max(28).optional(),
  icono: z.enum(ICONOS_CODIGO).optional(),
  clave: z.string().optional(),
});

/** Ruta de un archivo de imagen que existe dentro de public/ (las fotos no se inventan). */
const RutaPublica = z
  .string()
  .regex(/^[^/\\].*\.(png|jpe?g|webp)$/i, 'Ruta relativa a public/ de una imagen png, jpg o webp')
  .refine((r) => existsSync(path.join(RAIZ, 'public', r)), { error: (iss) => `No existe public/${String(iss.input)}` });

/** Ruta de una imagen o clip de video (.mp4/.webm) que existe dentro de public/. */
const RutaMedioPublico = z
  .string()
  .regex(/^[^/\\].*\.(png|jpe?g|webp|mp4|webm|mov)$/i, 'Ruta relativa a public/ de una imagen o video (png, jpg, webp, mp4, webm)')
  .refine((r) => existsSync(path.join(RAIZ, 'public', r)), { error: (iss) => `No existe public/${String(iss.input)}` });

const VisualSchema = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('tarjetas'),
    items: z.array(Item).min(2).max(6),
    etiquetas: z
      .object({ titulo: z.string().max(24).optional(), lista: z.array(z.string().max(14)).min(1).max(8), clave: z.string().optional() })
      .optional(),
  }),
  z.object({
    tipo: z.literal('flujo'),
    pasos: z.array(Item).min(2).max(5),
    regreso: z.object({ texto: z.string().max(20), clave: z.string().optional() }).optional(),
    final: Item.optional(),
  }),
  z.object({ tipo: z.literal('suma'), partes: z.array(Item).min(2).max(3), resultado: Item }),
  z.object({ tipo: z.literal('versus'), lados: z.tuple([Item, Item]) }),
  z.object({
    tipo: z.literal('recorrido'),
    pasos: z.array(Item).min(2).max(5),
    regreso: z.object({ texto: z.string().max(20), clave: z.string().optional() }).optional(),
    final: Item.optional(),
  }),
  z.object({
    tipo: z.literal('red'),
    centro: Item,
    nodos: z.array(Item).min(2).max(6),
    falla: z.object({ texto: z.string().max(24), clave: z.string().optional() }).optional(),
  }),
  z.object({ tipo: z.literal('cascada'), fichas: z.array(Item).min(2).max(5), final: Item.optional() }),
  z.object({
    tipo: z.literal('verificar'),
    items: z.array(Item.extend({ veredicto: z.enum(VEREDICTOS), claveVeredicto: z.string().min(1) })).min(2).max(4),
  }),
  z.object({
    tipo: z.literal('imagen'),
    imagenes: z
      .array(
        z.object({
          src: RutaMedioPublico,
          junto: RutaPublica.optional(),
          texto: z.string().max(22).optional(),
          detalle: z.string().max(28).optional(),
          clave: z.string().min(1).optional(),
          foco: z
            .object({
              x: z.number().min(0).max(100),
              y: z.number().min(0).max(100),
              zoom: z.number().min(1.1).max(3).optional(),
              etiqueta: z.string().max(24).optional(),
            })
            .optional(),
          desdeSeg: z.number().min(0).optional(),
          velocidad: z.number().min(0.25).max(3).optional(),
          x: z.number().min(0).max(100).optional(),
          insignia: z.string().min(1).max(16).optional(),
        }),
      )
      .min(1)
      .max(4)
      .refine((xs) => xs.slice(1).every((x) => x.clave || x.texto), 'Desde la segunda foto, cada una necesita clave o texto para saber cuándo entra'),
    logo: z.object({ src: RutaPublica, clave: z.string().min(1).optional() }).optional(),
  }),
  z.object({
    tipo: z.literal('gala'),
    tomas: z
      .array(
        z.object({
          src: RutaMedioPublico,
          categoria: z.string().min(1).max(28),
          ganador: z.string().min(1).max(36),
          clave: z.string().min(1).optional(),
          x: z.number().min(0).max(100).optional(),
          desdeSeg: z.number().min(0).optional(),
          velocidad: z.number().min(0.25).max(3).optional(),
          conteo: z.object({ van: z.number().int().min(0), total: z.number().int().min(1).max(8) }).optional(),
        }),
      )
      .min(1)
      .max(8),
  }),
  // Escenas animadas. Los límites de texto son los que caben en pantalla sin cortarse.
  z.object({
    tipo: z.literal('celular'),
    app: z.string().min(1).max(18),
    notificaciones: z.array(z.object({ titulo: z.string().min(1).max(26), texto: z.string().min(1).max(70), clave: z.string().min(1).optional() })).min(1).max(3),
  }),
  z.object({
    tipo: z.literal('cifra'),
    valor: z.number().nonnegative().max(999_999_999),
    decimales: z.number().int().min(0).max(2).optional(),
    prefijo: z.string().max(3).optional(),
    sufijo: z.string().max(10).optional(),
    texto: z.string().min(1).max(28),
    detalle: z.string().max(40).optional(),
    maximo: z.number().positive().optional(),
    clave: z.string().min(1).optional(),
  }).refine((v) => textoCifra(v).length <= MAX_CIFRA, `La cifra con prefijo y sufijo debe medir máximo ${MAX_CIFRA} caracteres: para cantidades grandes usa el sufijo (2,000 millones → valor 2000, sufijo " mil M" o texto "millones de dólares")`),
  z.object({
    tipo: z.literal('titular'),
    medio: z.string().min(1).max(24),
    titular: z.string().min(1).max(90),
    resumen: z.string().max(120).optional(),
    clave: z.string().min(1).optional(),
    subrayar: z.string().min(1).optional(),
    claveSubrayar: z.string().min(1).optional(),
  }).refine((v) => !v.subrayar || v.titular.includes(v.subrayar), '"subrayar" debe ser un pedazo exacto del "titular"'),
  z.object({
    tipo: z.literal('grafica'),
    titulo: z.string().max(30).optional(),
    unidad: z.string().max(10).optional(),
    barras: z.array(z.object({ etiqueta: z.string().min(1).max(12), valor: z.number().nonnegative(), clave: z.string().min(1).optional() })).min(2).max(5),
    destacar: z.number().int().min(0).optional(),
  }).refine((v) => v.destacar === undefined || v.destacar < v.barras.length, '"destacar" es el índice (desde 0) de una barra que existe')
    .refine((v) => v.barras.some((b) => b.valor > 0), 'Al menos una barra debe valer más de 0'),
  z.object({
    tipo: z.literal('alerta'),
    nivel: z.enum(NIVELES_ALERTA),
    titulo: z.string().min(1).max(30),
    texto: z.string().min(1).max(90),
    boton: z.string().max(16).optional(),
    clave: z.string().min(1).optional(),
  }),
  z.object({
    tipo: z.literal('terminal'),
    clave: z.string().min(1),
    lineas: z.array(z.object({ texto: z.string().min(1).max(34), tipo: z.enum(TIPOS_LINEA).optional() })).min(2).max(6),
  }),
  z.object({
    tipo: z.literal('tendencia'),
    titulo: z.string().max(30).optional(),
    unidad: z.string().max(10).optional(),
    puntos: z.array(z.object({ etiqueta: z.string().min(1).max(12), valor: z.number(), clave: z.string().min(1).optional() })).min(3).max(7),
    destacar: z.number().int().min(0).optional(),
  }).refine((v) => v.destacar === undefined || v.destacar < v.puntos.length, '"destacar" es el índice (desde 0) de un punto que existe'),
  z.object({
    tipo: z.literal('escala'),
    titulo: z.string().max(30).optional(),
    unidad: z.string().max(10).optional(),
    items: z.array(z.object({ etiqueta: z.string().min(1).max(14), valor: z.number().positive(), detalle: z.string().max(24).optional(), clave: z.string().min(1).optional() })).min(2).max(3),
    destacar: z.number().int().min(0).optional(),
  }).refine((v) => v.destacar === undefined || v.destacar < v.items.length, '"destacar" es el índice (desde 0) de un elemento que existe'),
  z.object({
    tipo: z.literal('dispositivo3d'),
    forma: z.enum(['laptop', 'tablet', 'celular']).optional(),
    imagen: RutaPublica,
    titulo: z.string().max(34).optional(),
    detalle: z.string().max(50).optional(),
    clave: z.string().min(1).optional(),
  }),
  z.object({
    tipo: z.literal('diff'),
    archivo: z.string().max(30).optional(),
    titulo: z.string().max(30).optional(),
    clave: z.string().min(1).optional(),
    lineas: z.array(z.object({ tipo: z.enum(['contexto', 'antes', 'despues']), texto: z.string().max(46) })).min(2).max(10),
  }),
  z.object({
    tipo: z.literal('timeline'),
    titulo: z.string().max(30).optional(),
    hitos: z.array(z.object({ fecha: z.string().min(1).max(12), texto: z.string().min(1).max(32), detalle: z.string().max(52).optional(), clave: z.string().min(1).optional() })).min(2).max(5),
    destacar: z.number().int().min(0).optional(),
  }).refine((v) => v.destacar === undefined || v.destacar < v.hitos.length, '"destacar" es el índice (desde 0) de un hito que existe'),
  z.object({
    tipo: z.literal('mapa3d'),
    titulo: z.string().max(34).optional(),
    puntos: z
      .array(
        z.object({
          nombre: z.string().min(1).max(26),
          lat: z.number().min(-90).max(90),
          lon: z.number().min(-180).max(180),
          detalle: z.string().max(48).optional(),
          clave: z.string().min(1).optional(),
        }),
      )
      .min(1)
      .max(4),
    destacar: z.number().int().min(0).optional(),
  }).refine((v) => v.destacar === undefined || v.destacar < v.puntos.length, '"destacar" es el índice (desde 0) de un punto que existe'),
  z.object({
    tipo: z.literal('chat-ia'),
    modelo: z.string().min(1).max(28),
    prompt: z.string().min(1).max(110),
    respuesta: z.string().min(1).max(170),
    destacar: z.string().max(60).optional(),
    clavePrompt: z.string().min(1).optional(),
    claveRespuesta: z.string().min(1).optional(),
  }),
  z.object({
    tipo: z.literal('repo'),
    nombre: z.string().min(1).max(38),
    descripcion: z.string().min(1).max(120),
    lenguaje: z.string().max(20).optional(),
    estrellas: z.number().min(0),
    tags: z.array(z.string().min(1).max(18)).max(4).optional(),
    clave: z.string().min(1).optional(),
  }),
  z.object({
    tipo: z.literal('cita'),
    autor: z.string().min(1).max(32),
    cargo: z.string().max(42).optional(),
    texto: z.string().min(1).max(150),
    resaltar: z.string().max(50).optional(),
    fuente: z.string().max(32).optional(),
    clave: z.string().min(1).optional(),
  }),
  z.object({
    tipo: z.literal('morph'),
    archivo: z.string().max(32).optional(),
    lenguaje: z.string().max(20).optional(),
    pasos: z
      .array(
        z.object({
          titulo: z.string().max(22).optional(),
          codigo: z.string().min(1).max(600),
          resaltar: z.array(z.number().int().min(1)).max(12).optional(),
          clave: z.string().min(1).optional(),
        }),
      )
      .min(2)
      .max(4),
    salida: z.string().max(80).optional(),
  }),
]);

const ClaveOpcional = z.string().min(1).optional();
/** Palabras de la narración que anclan cada momento de la animación, en orden. */
const ClavesEventos = z.array(z.string().min(1)).max(12).optional();

/** Animación por concepto. Los datos son opcionales: lo demás sale de ejecutar el código. */
export const AnimacionSchema = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('ciclo'),
    datos: z
      .object({
        variable: z.string().min(1).optional(),
        vueltas: z.number().int().min(0).optional(),
        claves: z.object({ inicio: ClaveOpcional, condicion: ClaveOpcional, cambio: ClaveOpcional, vueltas: ClaveOpcional }).optional(),
      })
      .optional(),
  }),
  z.object({
    tipo: z.literal('variable'),
    datos: z.object({ variables: z.array(z.string().min(1)).min(1).max(3).optional(), claves: ClavesEventos }).optional(),
  }),
  z.object({ tipo: z.literal('arreglo'), datos: z.object({ nombre: z.string().min(1).optional(), claves: ClavesEventos }).optional() }),
  z.object({ tipo: z.literal('condicion'), datos: z.object({ rama: z.enum(['si', 'no']).optional(), claves: ClavesEventos }).optional() }),
  z.object({
    tipo: z.literal('funcion'),
    datos: z.object({ nombre: z.string().min(1).optional(), resultado: z.string().optional(), claves: ClavesEventos }).optional(),
  }),
  z.object({
    tipo: z.literal('objeto'),
    datos: z.object({ nombre: z.string().min(1).optional(), propiedades: z.array(z.string().min(1)).optional(), claves: ClavesEventos }).optional(),
  }),
]);

export const GuionFiestasSchema = z.object({
  ...Comun,
  canal: z.literal('fiestas').optional(),
  escenas: z
    .array(z.object({ titulo: z.string().max(36), narracion: z.string(), icono: z.enum(ICONOS) }))
    .min(3)
    .max(7),
});

export const GuionCodigoSchema = z.object({
  ...Comun,
  canal: z.literal('codigo'),
  lenguaje: z.literal('javascript'),
  gancho: Bloque(40).extend({ visual: VisualSchema.optional() }),
  escenas: z
    .array(
      z
        .object({
        titulo: z.string().max(36),
        narracion: z.string(),
        codigo: Codigo.optional(),
        resaltar: z.array(z.number().int().min(1)).optional(),
        salida: z.string().optional(),
        archivo: z.string().max(30).optional(),
        visual: VisualSchema.optional(),
        animacion: AnimacionSchema.optional(),
        impacto: z
          .object({ frase: z.string().min(1).max(30), resaltar: z.string().min(1).optional() })
          .refine((i) => i.frase.trim().split(/\s+/).length <= 5, 'impacto.frase: máximo 5 palabras')
          .refine((i) => !i.resaltar || i.frase.split(/\s+/).includes(i.resaltar), 'impacto.resaltar debe ser una palabra exacta de impacto.frase')
          .optional(),
        depurar: z
          .object({
            marcas: z
              .array(z.object({ frase: z.string().min(1), linea: z.number().int().min(0), vez: z.number().int().min(1).optional() }))
              .optional(),
          })
          .optional(),
      })
        .refine((e) => !(e.codigo && e.visual), 'Una escena lleva codigo o visual, no los dos')
        .refine((e) => !(e.depurar && e.archivo), 'depurar ejecuta el código: no se combina con archivo (código ilustrativo)')
        .refine((e) => !(e.animacion && !e.codigo), 'animacion necesita codigo: se mueve con su ejecución')
        .refine((e) => !(e.animacion && e.archivo), 'animacion ejecuta el código: no se combina con archivo (código ilustrativo)'),
    )
    .min(3)
    .max(7),
  etiqueta: z.string().max(30).optional(),
  portada: z
    .object({
      titulo: z.string().max(40).optional(),
      frase: z.string().max(40).optional(),
      imagen: RutaPublica.optional(),
      rostro: z.object({ src: RutaPublica, nombre: z.string().min(1).max(20) }).optional(),
    })
    .optional(),
  tematica: z.enum(TEMATICAS).optional(),
});

const ImpactoSchema = z
  .object({ frase: z.string().min(1).max(30), resaltar: z.string().min(1).optional() })
  .refine((i) => i.frase.trim().split(/\s+/).length <= 5, 'impacto.frase: máximo 5 palabras')
  .refine((i) => !i.resaltar || i.frase.split(/\s+/).includes(i.resaltar), 'impacto.resaltar debe ser una palabra exacta de impacto.frase');

/** Escenarios que tienen una puerta dibujada: el evento "puerta" solo funciona en ellos. */
export const ESCENARIOS_CON_PUERTA = ['casa', 'pasillo', 'cuarto'] as const;

export const TomaTerrorSchema = z.object({
  prompt: z.string().min(10).max(600),
  clave: z.string().min(1).optional(),
  camara: z.enum(CAMARAS_TERROR).optional(),
  transicion: z.enum(TRANSICIONES_TOMA_TERROR).optional(),
  editarAnterior: z.boolean().optional(),
  referenciaEscenario: z.boolean().optional(),
  imagen: z
    .string()
    .regex(/^[^/\\].*\.(png|jpe?g|webp)$/i, 'Ruta relativa a public/ de una imagen png, jpg o webp')
    .optional(),
});

export const OverlayTerrorSchema = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('nota-voz'),
    remitente: z.string().min(1).max(32),
    hora: z.string().max(16).optional(),
    duracion: z.string().max(12).optional(),
    grabando: z.boolean().optional(),
    clave: z.string().min(1).optional(),
  }),
  z.object({
    tipo: z.literal('notificacion'),
    app: z.string().min(1).max(20),
    remitente: z.string().min(1).max(32),
    mensaje: z.string().min(1).max(90),
    hora: z.string().max(16).optional(),
    clave: z.string().min(1).optional(),
  }),
  z.object({
    tipo: z.literal('expediente'),
    titulo: z.string().min(1).max(34),
    texto: z.string().min(1).max(110),
    fecha: z.string().max(24).optional(),
    sello: z.string().max(20).optional(),
    clave: z.string().min(1).optional(),
  }),
]);

export const EstiloVisualTerrorSchema = z.object({
  estetica: z.enum(ESTILOS_TERROR),
  biblia: z.string().min(15).max(700),
  camaraEtiqueta: z.string().max(28).optional(),
});

const EscenaTerrorBase = {
  escenario: z.enum(ESCENARIOS_TERROR),
  luz: z.enum(LUCES_TERROR).optional(),
  eventos: z
    .array(z.object({ tipo: z.enum(EVENTOS_TERROR), clave: z.string().min(1) }))
    .max(3)
    .optional(),
  tomas: z
    .array(TomaTerrorSchema)
    .min(1)
    .max(3)
    .refine((ts) => ts.slice(1).every((t) => !!t.clave), 'Desde la segunda toma, cada una necesita "clave" para saber cuándo entra')
    .refine((ts) => !ts[0]?.editarAnterior, 'La primera toma del bloque no puede llevar editarAnterior')
    .optional(),
};
const puertaPosible = (e: { escenario: string; eventos?: { tipo: string }[] }) =>
  !e.eventos?.some((x) => x.tipo === 'puerta') || (ESCENARIOS_CON_PUERTA as readonly string[]).includes(e.escenario);
const MSG_PUERTA = `El evento "puerta" solo va en los escenarios ${ESCENARIOS_CON_PUERTA.join(', ')}`;

export const GuionTerrorSchema = z.object({
  ...Comun,
  canal: z.literal('terror'),
  estiloVisual: EstiloVisualTerrorSchema.optional(),
  gancho: Bloque(40).extend(EscenaTerrorBase).refine(puertaPosible, MSG_PUERTA),
  escenas: z
    .array(
      Bloque(36)
        .extend({ ...EscenaTerrorBase, overlay: OverlayTerrorSchema.optional(), impacto: ImpactoSchema.optional() })
        .refine(puertaPosible, MSG_PUERTA),
    )
    .min(3)
    .max(7),
  etiqueta: z.string().max(30).optional(),
  portada: z
    .object({
      titulo: z.string().min(1).max(40).optional(),
      frase: z.string().min(1).max(60).optional(),
    })
    .optional(),
});

const FondoOracionSchema = z.object({
  busqueda: z.string().min(3).max(80),
  video: z.string().optional(),
  autor: z.string().optional(),
  url: z.string().optional(),
});

export const GuionOracionSchema = z.object({
  ...Comun,
  canal: z.literal('oracion'),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'fecha en formato AAAA-MM-DD'),
  escenas: z
    .array(
      Bloque(40).extend({
        resaltar: z.array(z.string().min(2).max(30)).max(6).optional(),
        fondos: z.array(FondoOracionSchema).min(1).max(3),
      }),
    )
    .min(3)
    .max(7),
  versiculo: z.object({ texto: z.string().min(10).max(320), cita: z.string().min(3).max(40) }),
  portada: z.object({ titulo: z.string().max(40).optional(), frase: z.string().max(60).optional() }).optional(),
});

/** Avisos de una oración: cada palabra a resaltar debe decirse tal cual en su escena. */
export const verificarOracion = (g: GuionOracion): string[] => {
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return g.escenas.flatMap((e, i) =>
    (e.resaltar ?? []).filter((r) => !norm(e.narracion).includes(norm(r))).map((r) => `escena ${i + 1}: "${r}" no aparece en su narración`),
  );
};

/** Largo de una oración diaria: 150–230 palabras (60–90 s de voz pausada). */
export const problemaDeLargoOracion = (g: GuionOracion) => {
  const n = palabrasNarracion(g);
  return n < 150 || n > 230 ? `La narración completa tiene ${n} palabras; debe tener entre 150 y 230.` : undefined;
};

const InsertoComediaSchema = z.object({
  titulo: z.string().min(1).max(26),
  subtitulo: z.string().max(32).optional(),
  comando: z.string().max(48).optional(),
  detalle: z.string().max(52).optional(),
});

const EscenaComediaSchema = Bloque(40).extend({
  hablante: z.enum(PERSONAJES_COMEDIA),
  plano: z.enum(PLANOS_COMEDIA),
  pose: z.enum(POSES_COMEDIA).optional(),
  pose2: z.enum(POSES_COMEDIA).optional(),
  emocion: z.enum(EMOCIONES_COMEDIA).optional(),
  pausaAntes: z.number().min(0).max(1.5).optional(),
  sudor: z.boolean().optional(),
  shock: z.boolean().optional(),
  venita: z.boolean().optional(),
  chispas: z.boolean().optional(),
  risa: z.enum(RISAS_COMEDIA).optional(),
  inserto: InsertoComediaSchema.optional(),
});

export const GuionComediaSchema = z.object({
  ...Comun,
  canal: z.literal('comedia'),
  gancho: EscenaComediaSchema,
  escenas: z.array(EscenaComediaSchema).min(4).max(16),
  cierre: Bloque(36).extend({ hablante: z.enum(PERSONAJES_COMEDIA).optional() }),
  portada: z.object({ titulo: z.string().max(40).optional(), frase: z.string().max(60).optional() }).optional(),
});

/** Largo de un sketch de comedia dev: 60–90 s (~150–240 palabras en turnos rápidos). */
export const LARGO_COMEDIA = { objetivo: [150, 240] as const, min: 120, max: 265 };

export const problemaDeLargoComedia = (g: GuionComedia): string | undefined => {
  const n = palabrasNarracion(g);
  const [min, max] = LARGO_COMEDIA.objetivo;
  if (n > LARGO_COMEDIA.max) return `El sketch suma ${n} palabras y debe sumar entre ${min} y ${max}. Acorta los turnos para mantener ritmo ágil de sitcom.`;
  if (n < LARGO_COMEDIA.min) return `El sketch suma ${n} palabras y debe sumar entre ${min} y ${max}. Agrega 2 o 3 réplicas más para construir mejor el remate y pasar del minuto.`;
  return undefined;
};

const VisualCerrajeriaSchema = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('cilindro'),
    fase: z.enum(FASES_CILINDRO),
    etiqueta: z.string().max(40).optional(),
    alturas: z.array(z.number().min(0.2).max(0.85)).length(5).optional(),
    claveAccion: z.string().min(1).optional(),
    nota: z.string().max(70).optional(),
  }),
  z.object({
    tipo: z.literal('pines'),
    titulo: z.string().max(36).optional(),
    items: z
      .array(
        z.object({
          tipoPin: z.enum(['estandar', 'carrete', 'aserrado']),
          nombre: z.string().min(1).max(24),
          efecto: z.string().min(1).max(68),
          clave: z.string().min(1).optional(),
        }),
      )
      .min(2)
      .max(3),
  }),
  z.object({
    tipo: z.literal('tolerancias'),
    titulo: z.string().max(36).optional(),
    medida: z.string().min(1).max(16),
    subtitulo: z.string().min(1).max(48),
    comparacion: z.string().min(1).max(76),
    combinaciones: z
      .object({
        valor: z.number().positive(),
        sufijo: z.string().max(12).optional(),
        etiqueta: z.string().min(1).max(34),
        clave: z.string().min(1).optional(),
      })
      .optional(),
    clave: z.string().min(1).optional(),
  }),
  z.object({
    tipo: z.literal('historia'),
    titulo: z.string().max(36).optional(),
    hitos: z
      .array(
        z.object({
          fecha: z.string().min(1).max(16),
          titulo: z.string().min(1).max(32),
          detalle: z.string().min(1).max(62),
          clave: z.string().min(1).optional(),
        }),
      )
      .min(2)
      .max(4),
    destacar: z.number().int().min(0).optional(),
  }),
  z.object({
    tipo: z.literal('dato'),
    valor: z.number().nonnegative(),
    prefijo: z.string().max(4).optional(),
    sufijo: z.string().max(14).optional(),
    etiqueta: z.string().min(1).max(36),
    detalle: z.string().min(1).max(80),
    notaTecnica: z.string().max(64).optional(),
    clave: z.string().min(1).optional(),
  }),
  z.object({
    tipo: z.literal('comparativa'),
    titulo: z.string().max(36).optional(),
    lados: z.tuple([
      z.object({
        titulo: z.string().min(1).max(24),
        subtitulo: z.string().min(1).max(36),
        puntos: z.array(z.string().min(1).max(44)).min(2).max(4),
        nivel: z.enum(['basico', 'avanzado']),
        clave: z.string().min(1).optional(),
      }),
      z.object({
        titulo: z.string().min(1).max(24),
        subtitulo: z.string().min(1).max(36),
        puntos: z.array(z.string().min(1).max(44)).min(2).max(4),
        nivel: z.enum(['basico', 'avanzado']),
        clave: z.string().min(1).optional(),
      }),
    ]),
  }),
]);

const EscenaCerrajeriaSchema = Bloque(40).extend({
  etiqueta: z.string().max(34).optional(),
  visual: VisualCerrajeriaSchema,
  impacto: ImpactoSchema.optional(),
});

export const GuionCerrajeriaSchema = z.object({
  ...Comun,
  canal: z.literal('cerrajeria'),
  etiqueta: z.string().max(36).optional(),
  gancho: EscenaCerrajeriaSchema,
  escenas: z.array(EscenaCerrajeriaSchema).min(3).max(7),
  portada: z.object({ titulo: z.string().max(40).optional(), frase: z.string().max(52).optional() }).optional(),
});

/** Largo de un video avanzado de cerrajería: 70–95 s (~185–250 palabras con ritmo técnico claro). */
export const LARGO_CERRAJERIA = { objetivo: [185, 250] as const, min: 165, max: 270 };

export const problemaDeLargoCerrajeria = (g: GuionCerrajeria): string | undefined => {
  const n = palabrasNarracion(g);
  const [min, max] = LARGO_CERRAJERIA.objetivo;
  if (n > LARGO_CERRAJERIA.max) return `La narración suma ${n} palabras y debe estar entre ${min} y ${max}. Recorta detalles redundantes para mantener ritmo ágil.`;
  if (n < LARGO_CERRAJERIA.min) return `La narración suma ${n} palabras y debe estar entre ${min} y ${max}. Profundiza un dato técnico o curioso para pasar del minuto.`;
  return undefined;
};

export const verificarCerrajeria = (g: GuionCerrajeria): string[] => {
  const avisos: string[] = [];
  const bloques = [{ n: 'Gancho', ...g.gancho }, ...g.escenas.map((e, i) => ({ n: `Escena ${i + 1} (${e.titulo})`, ...e }))];
  for (const b of bloques) {
    if (b.impacto && !tiemposFrase(b.impacto.frase, b.narracion, 10)) {
      avisos.push(`${b.n}: impacto.frase "${b.impacto.frase}" no aparece tal cual en la narración.`);
    }
    const v = b.visual;
    const claves: string[] =
      v.tipo === 'cilindro'
        ? v.claveAccion ? [v.claveAccion] : []
        : v.tipo === 'pines'
          ? v.items.map((x) => x.clave).filter((x): x is string => Boolean(x))
          : v.tipo === 'historia'
            ? v.hitos.map((x) => x.clave).filter((x): x is string => Boolean(x))
            : v.tipo === 'tolerancias'
              ? [v.clave, v.combinaciones?.clave].filter((x): x is string => Boolean(x))
              : v.tipo === 'dato'
                ? v.clave ? [v.clave] : []
                : v.lados.map((x) => x.clave).filter((x): x is string => Boolean(x));
    if (claves.length) {
      momentosClave(claves, b.narracion, 10).forEach((m, i) => {
        if (!m.ok) avisos.push(`${b.n}: clave "${claves[i]}" no aparece en la narración (o está fuera de orden).`);
      });
    }
  }
  return avisos;
};

export const parsearGuion = (data: any): Guion =>
  data?.canal === 'cerrajeria'
    ? GuionCerrajeriaSchema.parse(data)
    : data?.canal === 'comedia'
      ? GuionComediaSchema.parse(data)
      : data?.canal === 'oracion'
        ? GuionOracionSchema.parse(data)
        : data?.canal === 'codigo'
          ? GuionCodigoSchema.parse(data)
          : data?.canal === 'terror'
            ? GuionTerrorSchema.parse(data)
            : GuionFiestasSchema.parse(data);

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50);

export const leerGuion = (slug: string): Guion => {
  const f = path.join(dirContenido(slug), 'guion.json');
  if (!existsSync(f)) throw new Error(`No existe ${f}. Corre primero: npm run guion -- "tu tema"`);
  return parsearGuion(JSON.parse(readFileSync(f, 'utf8')));
};

export const canalDe = (g: Guion): Canal =>
  g.canal === 'codigo' || g.canal === 'terror' || g.canal === 'oracion' || g.canal === 'comedia' || g.canal === 'cerrajeria'
    ? g.canal
    : 'fiestas';

const ARCHIVO_MARCA: Record<Canal, string> = {
  fiestas: 'marca.json',
  codigo: 'marca-codigo.json',
  terror: 'marca-terror.json',
  oracion: 'marca-oracion.json',
  comedia: 'marca-comedia.json',
  cerrajeria: 'marca-cerrajeria.json',
};
export const leerMarca = (canal: Canal): Marca => {
  const marca: Marca = JSON.parse(readFileSync(path.join(RAIZ, 'config', ARCHIVO_MARCA[canal]), 'utf8'));
  return canal === 'terror' ? { ...marca, efectos: efectosEleven() } : marca;
};

/** Efectos de ElevenLabs ya generados (public/sfx/eleven/<nombre>.wav), para que la plantilla los prefiera. */
export const efectosEleven = (dir = path.join(RAIZ, 'public', 'sfx', 'eleven')): Record<string, string> =>
  existsSync(dir)
    ? Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith('.wav')).map((f) => [f.slice(0, -4), `sfx/eleven/${f}`]))
    : {};

/** Composición de Remotion que dibuja cada canal. */
export const COMPOSICION: Record<Canal, string> = {
  fiestas: 'FiestaVideo',
  codigo: 'CodigoVideo',
  terror: 'TerrorVideo',
  oracion: 'OracionVideo',
  comedia: 'ComediaVideo',
  cerrajeria: 'CerrajeriaVideo',
};

/** Voces premade de ElevenLabs para personajes invitados si no hay variable propia en .env. */
const VOZ_INVITADO_DEFAULT: Partial<Record<PersonajeComedia, string>> = {
  qa: 'cgSgspJ2msm6clMCkdW9', // Jessica (femenina expresiva)
  cliente: 'iP95p4xoKVk53GoZ742B', // Chris (masculina entusiasta/corporativa)
};

/** Voz de ElevenLabs por personaje de comedia (usa la propia si está en .env; invitados tienen voz distinta por defecto). */
export const vozDePersonaje = (
  personaje: PersonajeComedia,
  env: Record<string, string | undefined> = process.env,
): { id: string; propia: boolean } => {
  const clave = `ELEVENLABS_VOICE_ID_${personaje.toUpperCase()}`;
  const propia = env[clave];
  if (propia) return { id: idDeVoz(propia), propia: true };
  const invitado = VOZ_INVITADO_DEFAULT[personaje];
  if (invitado) return { id: invitado, propia: false };
  return { id: vozDeCanal('codigo', env), propia: false };
};

/** Acepta el ID o la URL de la voz (https://elevenlabs.io/voices/<id>): se queda con el último tramo. */
const idDeVoz = (v: string) => v.trim().replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').pop()!;

/**
 * Voz de ElevenLabs por canal.
 * - terror: siempre ELEVENLABS_VOICE_ID_TERROR. Sin ella se detiene: la voz misteriosa nunca se cambia por otra.
 * - codigo (programación y noticias): ELEVENLABS_VOICE_ID_CODIGO si existe; si no, la general. Nunca la de terror.
 * - oracion: siempre ELEVENLABS_VOICE_ID_ORACION, una voz calmada distinta a la de DevMorado. Sin ella se detiene.
 * - fiestas: la general.
 */
/** Voz premade de ElevenLabs para cerrajería (Brian: narrador documental grave, sereno y experto). */
const VOZ_CERRAJERIA_DEFAULT = 'nPczCjzI2devNBz1zQrb';

export const vozDeCanal = (canal: Canal, env: Record<string, string | undefined> = process.env) => {
  if (canal === 'cerrajeria') {
    return idDeVoz(env.ELEVENLABS_VOICE_ID_CERRAJERIA || VOZ_CERRAJERIA_DEFAULT);
  }
  if (canal === 'oracion') {
    if (!env.ELEVENLABS_VOICE_ID_ORACION) throw new Error('Falta ELEVENLABS_VOICE_ID_ORACION en .env: las oraciones usan su propia voz, nunca la de DevMorado.');
    return idDeVoz(env.ELEVENLABS_VOICE_ID_ORACION);
  }
  if (canal === 'terror') {
    if (!env.ELEVENLABS_VOICE_ID_TERROR) throw new Error('Falta ELEVENLABS_VOICE_ID_TERROR en .env: los videos de terror solo usan esa voz.');
    return idDeVoz(env.ELEVENLABS_VOICE_ID_TERROR);
  }
  const voz = (canal === 'codigo' && env.ELEVENLABS_VOICE_ID_CODIGO) || env.ELEVENLABS_VOICE_ID;
  if (!voz) throw new Error('Falta la variable ELEVENLABS_VOICE_ID en .env');
  return idDeVoz(voz);
};

export const escribirJson = (f: string, data: unknown) => {
  mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(f, JSON.stringify(data, null, 2) + '\n');
};

export const narraciones = (g: Guion) => [g.gancho.narracion, ...g.escenas.map((e) => e.narracion), g.cierre.narracion];

/** Duraciones estimadas (~15 caracteres/seg) para previsualizar sin voz. */
export const timingEstimado = (g: Guion): Timing => ({
  conAudio: false,
  duraciones: narraciones(g).map((t) => Math.max(2.5, t.length / 15)),
});

export const leerTiming = (slug: string, g: Guion): Timing => {
  const f = path.join(dirContenido(slug), 'timing.json');
  if (!existsSync(f)) return timingEstimado(g);
  const timing: Timing = JSON.parse(readFileSync(f, 'utf8'));
  if (timing.duraciones.length !== narraciones(g).length) {
    throw new Error(`El guion cambió de bloques desde la última voz. Corre: npm run voz -- ${slug}`);
  }
  return timing;
};

/** Reintenta errores temporales con espera creciente; un error definitivo sale de inmediato. */
export const conReintentos = async <T>(
  intento: () => Promise<T>,
  esTemporal: (e: any) => boolean,
  { veces = 3, esperaMs = 2000 } = {},
): Promise<T> => {
  for (let i = 1; ; i++) {
    try {
      return await intento();
    } catch (e) {
      if (i >= veces || !esTemporal(e)) throw e;
      await new Promise((r) => setTimeout(r, esperaMs * i));
    }
  }
};

/** Duración de un mp3 en segundos, en JavaScript puro (sin ffprobe ni npx, funciona igual en Windows). */
export const duracionAudio = async (archivo: string): Promise<number> => {
  const { parseFile } = await import('music-metadata');
  const meta = await parseFile(archivo, { duration: true });
  if (!meta.format.duration) throw new Error(`No se pudo leer la duración de ${archivo}`);
  return meta.format.duration;
};

export const requiereEnv = (nombre: string) => {
  const v = process.env[nombre];
  if (!v) throw new Error(`Falta la variable ${nombre} en .env`);
  return v;
};

/**
 * Ejecuta el código de una escena con node:vm y devuelve lo que imprime con console.log.
 * vm no es una barrera de seguridad: solo sirve para código ya revisado.
 * timeout = true cuando el código no termina (por ejemplo, un bucle infinito a propósito).
 */
export const ejecutar = (codigo: string): { salida: string; error?: string; timeout?: boolean } => {
  const lineas: string[] = [];
  const fmt = (v: unknown) => (typeof v === 'string' ? v : JSON.stringify(v));
  const consola = { log: (...a: unknown[]) => lineas.push(a.map(fmt).join(' ')), error: () => {}, warn: () => {} };
  try {
    vm.runInNewContext(codigo, { console: consola }, { timeout: 300 });
    return { salida: lineas.join('\n') };
  } catch (e: any) {
    if (e?.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') return { salida: lineas.slice(0, 6).join('\n'), timeout: true };
    return { salida: lineas.join('\n'), error: `${e?.name ?? 'Error'}: ${e?.message ?? e}` };
  }
};

/** Avisos propios de una escena animada: la traza debe salir, caber y seguir el ritmo de la voz. */
const verificarDepurador = (e: EscenaCodigo, n: string, duracionSeg: number, conAnimacion = false): string[] => {
  const { traza, error } = trazar(e.codigo ?? '');
  if (!traza) return [`${n}: no se puede animar la ejecución (${error}). Se mostrará el editor normal.`];
  const avisos: string[] = [];
  const lineas = (e.codigo ?? '').split('\n');
  if (medidasDepurador(lineas, traza, conAnimacion).desborda) {
    avisos.push(`${n}: el código y el panel de variables tapan el subtítulo. Quita líneas de código o variables.`);
  }
  if (traza.salida.some((l) => l.length > MAX_COLUMNAS_CONSOLA)) {
    avisos.push(`${n}: una línea de consola pasa de ${MAX_COLUMNAS_CONSOLA} caracteres y se cortaría en el depurador.`);
  }
  const { tiempos, problemas } = tiemposDePasos(traza, e.depurar?.marcas ?? [], e.narracion, duracionSeg, inicioDePasos(lineas.length));
  for (const p of problemas) avisos.push(`${n}: ${p}.`);
  if (tiempos.some((t, i) => i > 0 && t - tiempos[i - 1] < 0.2)) {
    avisos.push(`${n}: algunos pasos duran menos de 0.2 s y no se alcanzarían a ver. Alarga la narración o mueve las marcas.`);
  }
  return avisos;
};

/** Lee formato y dimensiones reales (px) directamente de un buffer PNG, JPEG o WebP sin dependencias. */
export const medidasImagen = (buf: Buffer): { ext: 'png' | 'jpg' | 'webp'; ancho: number; alto: number } | null => {
  if (buf.length < 24) return null;

  // PNG: firma 8 bytes + IHDR width/height en bytes 16..23
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    const ancho = buf.readUInt32BE(16);
    const alto = buf.readUInt32BE(20);
    return ancho > 0 && alto > 0 ? { ext: 'png', ancho, alto } : null;
  }

  // WebP: RIFF....WEBP + chunk VP8 / VP8L / VP8X
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP' && buf.length >= 30) {
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8X') {
      const ancho = 1 + buf.readUIntLE(24, 3);
      const alto = 1 + buf.readUIntLE(27, 3);
      return ancho > 0 && alto > 0 ? { ext: 'webp', ancho, alto } : null;
    }
    if (chunk === 'VP8 ' && buf[23] === 0x9d && buf[24] === 0x01 && buf[25] === 0x2a) {
      const ancho = buf.readUInt16LE(26) & 0x3fff;
      const alto = buf.readUInt16LE(28) & 0x3fff;
      return ancho > 0 && alto > 0 ? { ext: 'webp', ancho, alto } : null;
    }
    if (chunk === 'VP8L' && buf[20] === 0x2f) {
      const bits = buf.readUInt32LE(21);
      const ancho = (bits & 0x3fff) + 1;
      const alto = ((bits >> 14) & 0x3fff) + 1;
      return ancho > 0 && alto > 0 ? { ext: 'webp', ancho, alto } : null;
    }
    return null;
  }

  // JPEG: 0xFF 0xD8 + búsqueda de marcador SOF0/SOF1/SOF2
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = buf[i + 1];
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        const alto = buf.readUInt16BE(i + 5);
        const ancho = buf.readUInt16BE(i + 7);
        return ancho > 0 && alto > 0 ? { ext: 'jpg', ancho, alto } : null;
      }
      if (i + 3 >= buf.length) break;
      const len = buf.readUInt16BE(i + 2);
      if (len < 2) break;
      i += 2 + len;
    }
  }
  return null;
};

/** Calcula los pasos de las escenas animadas y los datos de sus animaciones; la plantilla no puede ejecutar código. */
export const agregarTrazas = (g: GuionCodigo): GuionCodigo => ({
  ...g,
  escenas: g.escenas.map((e) => {
    const conTraza = e.depurar && e.codigo ? { ...e, traza: trazar(e.codigo).traza } : e;
    return e.animacion ? { ...conTraza, animacion: calcularAnimacion(conTraza) } : conTraza;
  }),
});

/** Medidas reales de una imagen de public/ (png, jpg o webp); undefined si no existe o es un video. */
/** ffprobe que trae Remotion para esta plataforma (no hace falta instalar nada). */
const rutaFfprobe = () => {
  const dir = path.join(RAIZ, 'node_modules', '@remotion');
  if (!existsSync(dir)) return undefined;
  for (const d of readdirSync(dir).filter((x) => x.startsWith('compositor-'))) {
    for (const nombre of ['ffprobe.exe', 'ffprobe']) {
      const f = path.join(dir, d, nombre);
      if (existsSync(f)) return f;
    }
  }
  return undefined;
};

/** Tamaño de un clip de video con ffprobe (ya girado si el video trae rotación). Sin ffprobe o si falla: undefined. */
export const medidasVideo = (archivo: string) => {
  const ffprobe = rutaFfprobe();
  if (!ffprobe) return undefined;
  const r = spawnSync(ffprobe, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:stream_side_data=rotation', '-of', 'json', archivo], { encoding: 'utf8' });
  if (r.status !== 0) return undefined;
  try {
    const s = JSON.parse(r.stdout).streams?.[0];
    if (!s?.width || !s?.height) return undefined;
    const rot = Math.abs(Number(s.side_data_list?.[0]?.rotation ?? 0)) % 180 === 90;
    return rot ? { ancho: s.height as number, alto: s.width as number } : { ancho: s.width as number, alto: s.height as number };
  } catch {
    return undefined;
  }
};

export const medidasDeArchivo = (rutaPublica: string, dirPublico = path.join(RAIZ, 'public')) => {
  const f = path.join(dirPublico, rutaPublica);
  if (!existsSync(f)) return undefined;
  if (/\.(mp4|webm|mov)$/i.test(f)) return medidasVideo(f);
  if (!/\.(png|jpe?g|webp)$/i.test(f)) return undefined;
  const m = medidasImagen(readFileSync(f));
  return m ? { ancho: m.ancho, alto: m.alto } : undefined;
};

/** Agrega el tamaño real de cada foto de los visuales `imagen`, para que la plantilla la encuadre sin deformarla. */
export const agregarMedidas = (g: GuionCodigo, dirPublico?: string): GuionCodigo => {
  const conMedidas = <V extends Visual | undefined>(v: V): V =>
    v && v.tipo === 'imagen'
      ? ({ ...v, imagenes: v.imagenes.map((im) => ({ ...im, medidas: im.medidas ?? medidasDeArchivo(im.src, dirPublico) })) } as V)
      : v;
  return {
    ...g,
    gancho: { ...g.gancho, visual: conMedidas(g.gancho.visual) },
    escenas: g.escenas.map((e) => (e.visual ? { ...e, visual: conMedidas(e.visual) } : e)),
  };
};

/** Lo que la plantilla del canal código necesita y no puede calcular sola: pasos del código y tamaño de las fotos. */
export const prepararGuionCodigo = (g: GuionCodigo): GuionCodigo => agregarMedidas(agregarTrazas(g));

/**
 * Revisa que la salida de cada escena sea la que imprime su código y que todo quepa en pantalla.
 * Si corregir = true, reemplaza la salida por la real. Devuelve avisos legibles.
 */
export const verificarCodigo = (escenas: EscenaCodigo[], corregir: boolean, duraciones?: number[]): string[] => {
  const avisos: string[] = [];
  escenas.forEach((e, i) => {
    if (!e.codigo) return;
    const n = `Escena ${i + 1} (${e.titulo})`;
    avisos.push(...verificarAnimacion(e, n));
    const conAnimacion = !!e.animacion && !avisos.some((a) => a.startsWith(`${n}: no se puede animar`));
    const lineas = e.codigo.split('\n');
    const nSalida = (e.salida ?? '').split('\n').filter((l) => l.length).length;
    if (e.depurar) {
      avisos.push(...verificarDepurador(e, n, duraciones?.[i] ?? Math.max(2.5, e.narracion.length / 15), conAnimacion));
    } else {
      if (medidasEditor(lineas, nSalida, conAnimacion).desborda) {
        avisos.push(
          conAnimacion
            ? `${n}: el código no cabe en pantalla junto a la animación. Usa menos líneas de código.`
            : `${n}: el código y la consola tapan el subtítulo. Quita líneas de código o de salida.`,
        );
      }
      if (nSalida > MAX_SALIDA_VISIBLE) avisos.push(`${n}: la consola solo muestra las últimas ${MAX_SALIDA_VISIBLE} líneas de salida.`);
      if (conAnimacion && (e.salida ?? '').split('\n').some((l) => l.length > MAX_COLUMNAS_CONSOLA_ANIMACION)) {
        avisos.push(`${n}: una línea de consola pasa de ${MAX_COLUMNAS_CONSOLA_ANIMACION} caracteres y se cortaría junto a la animación.`);
      }
    }
    const fuera = (e.resaltar ?? []).filter((l) => l > lineas.length);
    if (fuera.length) avisos.push(`${n}: resaltar apunta a líneas que no existen: ${fuera.join(', ')}.`);
    if (e.archivo) return; // código ilustrativo (JSX, Vue, Angular…): no corre en node:vm
    const r = ejecutar(e.codigo);
    if (r.timeout) {
      if (!e.salida) avisos.push(`${n}: el código no termina (¿bucle infinito?) y no tiene salida escrita.`);
      return; // un bucle infinito a propósito: se respeta la salida escrita a mano
    }
    if (r.error) {
      avisos.push(`${n}: el código lanza ${r.error}`);
      return;
    }
    if (r.salida !== (e.salida ?? '').trim()) {
      avisos.push(`${n}: la salida no coincide con lo que imprime el código.${corregir ? ' Corregida.' : ''}`);
      if (corregir) e.salida = r.salida;
    }
  });
  return avisos;
};

/** Avisa si un elemento de un diagrama no se nombra en la narración (saldría en un tiempo estimado). */
export const verificarVisuales = (g: GuionCodigo): string[] => {
  const bloques: { n: string; narracion: string; visual?: Visual }[] = [
    { n: 'Gancho', ...g.gancho },
    ...g.escenas.map((e, i) => ({ n: `Escena ${i + 1} (${e.titulo})`, ...e })),
  ];
  const deVisuales = bloques.flatMap(({ n, narracion, visual }) => {
    if (!visual) return [];
    const claves = clavesDe(visual);
    return momentosClave(claves, narracion, 10)
      .map((m, i) => (m.ok ? null : `${n}: "${claves[i]}" no se dice en la narración (o no en ese orden); aparecerá en un tiempo estimado.`))
      .filter((a): a is string => a !== null);
  });
  // La frase del golpe de texto debe existir tal cual: si no, no hay cuándo mostrarla
  const deImpactos = g.escenas.flatMap((e, i) =>
    e.impacto && !tiemposFrase(e.impacto.frase, e.narracion, 10)
      ? [`Escena ${i + 1} (${e.titulo}): impacto.frase "${e.impacto.frase}" no está tal cual en la narración.`]
      : [],
  );
  return [...deVisuales, ...deImpactos];
};

/**
 * Golpes de texto que caerían encima de una clave del visual (lo taparían mientras aparece).
 * No es un error del guion: el video simplemente no los muestra. Se avisa para saberlo.
 */
export const choquesDeImpacto = (g: GuionCodigo): string[] =>
  g.escenas.flatMap((e, i) => {
    if (!e.impacto || !e.visual) return [];
    const ts = tiemposFrase(e.impacto.frase, e.narracion, 10);
    if (!ts) return [];
    const { desde, hasta } = ventanaImpacto(ts);
    const claves = clavesDe(e.visual);
    const k = momentosClave(claves, e.narracion, 10).findIndex((m) => m.ok && m.t > desde && m.t < hasta);
    return k >= 0 ? [`Escena ${i + 1} (${e.titulo}): el golpe de texto "${e.impacto.frase}" coincide con "${claves[k]}" del visual; no se mostrará.`] : [];
  });

/** Palabras de narración de un guion: lo que se convierte en voz. */
export const palabrasNarracion = (g: Guion) =>
  [g.gancho, ...g.escenas, g.cierre].map((b) => b.narracion).join(' ').split(/\s+/).filter(Boolean).length;

/**
 * Largo de una noticia: se le piden 170–240 palabras (60–90 s de voz). El margen de ±10 evita
 * gastar un intento más por un par de palabras de diferencia.
 */
export const LARGO_NOTICIA = { objetivo: [170, 240] as const, min: 160, max: 250 };

/** Qué decirle a Claude si el guion se pasa o se queda corto; undefined si está bien. */
export const problemaDeLargo = (g: Guion): string | undefined => {
  const n = palabrasNarracion(g);
  const [min, max] = LARGO_NOTICIA.objetivo;
  if (n > LARGO_NOTICIA.max)
    return `La narración suma ${n} palabras y debe sumar entre ${min} y ${max}. Recorta unas ${n - (max - 15)} palabras: acorta frases, quita detalles secundarios o une dos escenas. Conserva los hechos clave, el medio de la fuente y las claves de los visuales (si cambias una frase con clave, ajusta la clave).`;
  if (n < LARGO_NOTICIA.min)
    return `La narración suma ${n} palabras y debe sumar entre ${min} y ${max}. Agrega unas ${min + 15 - n} palabras con contexto o por qué importa, solo con hechos de la fuente.`;
  return undefined;
};

/**
 * Avisos de un guion de terror: cada clave de evento, toma y golpe de texto debe decirse tal cual en su narración
 * (si no, el susto o cambio de toma llega en un tiempo estimado).
 */
export const verificarTerror = (g: GuionTerror, verificarArchivos = false): string[] => {
  const bloques = [{ n: 'Gancho', ...g.gancho, impacto: undefined, overlay: undefined }, ...g.escenas.map((e, i) => ({ n: `Escena ${i + 1} (${e.titulo})`, ...e }))];
  const avisos = bloques.flatMap(({ n, narracion, eventos = [], tomas = [], impacto, overlay }) => {
    const claves = eventos.map((e) => e.clave);
    const ms = momentosClave(claves, narracion, 10);
    const deEventos = ms.flatMap((m, i) => (m.ok ? [] : [`${n}: la clave "${claves[i]}" (${eventos[i].tipo}) no se dice en la narración (o no en ese orden).`]));
    const clavesTomas = tomas.slice(1).map((t) => t.clave ?? '');
    const msTomas = momentosClave(clavesTomas, narracion, 10);
    const deTomas = msTomas.flatMap((m, i) =>
      m.ok ? [] : [`${n}: la clave "${clavesTomas[i]}" (toma ${i + 2}) no se dice en la narración (o no en ese orden).`],
    );
    const deOverlay =
      overlay?.clave && !momentosClave([overlay.clave], narracion, 10)[0]?.ok
        ? [`${n}: overlay.clave "${overlay.clave}" (${overlay.tipo}) no se dice en la narración.`]
        : [];
    const deArchivos = verificarArchivos
      ? tomas.flatMap((t, i) =>
          !t.imagen
            ? [`${n}: la toma ${i + 1} todavía no tiene imagen generada. Corre: npm run visuales:terror -- ${g.slug}`]
            : !existsSync(path.join(RAIZ, 'public', t.imagen))
              ? [`${n}: no existe public/${t.imagen}. Corre: npm run visuales:terror -- ${g.slug}`]
              : [],
        )
      : [];
    const deImpacto =
      impacto && !tiemposFrase(impacto.frase, narracion, 10)
        ? [`${n}: impacto.frase "${impacto.frase}" no está tal cual en la narración.`]
        : [];
    return [...deEventos, ...deTomas, ...deOverlay, ...deArchivos, ...deImpacto];
  });
  return avisos;
};

/** Largo de una historia de terror: 190–260 palabras (75–100 s de voz pausada). */
export const LARGO_TERROR = { objetivo: [190, 260] as const, min: 180, max: 275 };

export const problemaDeLargoTerror = (g: Guion): string | undefined => {
  const n = palabrasNarracion(g);
  const [min, max] = LARGO_TERROR.objetivo;
  if (n > LARGO_TERROR.max) return `La narración suma ${n} palabras y debe sumar entre ${min} y ${max}. Recorta unas ${n - (max - 15)} palabras sin perder el giro final; si cambias una frase con clave, ajusta la clave.`;
  if (n < LARGO_TERROR.min) return `La narración suma ${n} palabras y debe sumar entre ${min} y ${max}. Agrega unas ${min + 15 - n} palabras de atmósfera o tensión antes del giro.`;
  return undefined;
};

/** Clichés repetitivos que se deben evitar en nuevos guiones de terror. */
export const CLICHES_TERROR: { etiqueta: string; patron: RegExp }[] = [
  { etiqueta: 'olor a tierra mojada', patron: /\b(oli[oa]|olor|huele|huelen)\b[^.?!]{0,25}\btierra\s+mojada\b/i },
  { etiqueta: 'tierra mojada', patron: /\btierra\s+mojada\b/i },
  { etiqueta: 'flores marchitas', patron: /\bflores\s+marchitas\b/i },
  { etiqueta: 'frío en la nuca', patron: /\bfr[ií]o\s+en\s+la\s+nuca\b/i },
  { etiqueta: 'tres de la madrugada', patron: /\b(a\s+las\s+)?(tres|3)\s+de\s+la\s+madrugada\b/i },
  { etiqueta: 'parpadeé y ya no había nadie', patron: /\bparpade[eé][^.?!]{0,25}(ya\s+no\s+hab[ií]a\s+nadie|hab[ií]a\s+desaparecido)\b/i },
  { etiqueta: 'no me atreví a voltear', patron: /\bno\s+me\s+atrev[ií]\s+a\s+voltear\b/i },
];

/**
 * Revisa creatividad y factor sorpresa en guiones nuevos de terror:
 * - Detecta clichés gastados (p. ej. "olor a tierra mojada", "frío en la nuca").
 * - Exige al menos 1 evento "golpe" inesperado en el guion para romper la calma.
 */
export const problemasCreatividadTerror = (g: GuionTerror): string[] => {
  const texto = narraciones(g).join(' ');
  const encontrados = new Set<string>();
  for (const c of CLICHES_TERROR) {
    if (c.patron.test(texto)) encontrados.add(c.etiqueta);
  }
  // Si coincidió "olor a tierra mojada", no duplicar con "tierra mojada"
  if (encontrados.has('olor a tierra mojada')) encontrados.delete('tierra mojada');

  const avisos: string[] = [];
  if (encontrados.size) {
    avisos.push(
      `Evita estos clichés repetidos en la narración: ${[...encontrados].map((x) => `"${x}"`).join(', ')}. Sustitúyelos por detalles sensoriales originales ligados a esta historia (y ajusta claves si cambias una frase con clave).`,
    );
  }

  const totalGolpes = [g.gancho, ...g.escenas].reduce(
    (acc, b) => acc + (b.eventos ?? []).filter((e) => e.tipo === 'golpe').length,
    0,
  );
  if (totalGolpes < 1) {
    avisos.push(
      'Incluye al menos 1 evento de tipo "golpe" en un momento de falsa calma o revelación seca donde el espectador menos lo espere (sin anunciar "escuché un golpe" antes).',
    );
  }
  return avisos;
};

/** Lee temas y estéticas de historias de terror ya guardadas para evitar repetir fórmulas. */
/**
 * Oraciones de días anteriores (sin la de `excepto`), de la más reciente a la más vieja: versículo, temas y
 * frases, para que la del día no repita lo mismo. Solo cuenta las fechas anteriores a `antesDe`.
 */
export const oracionesRecientes = (antesDe: string, excepto?: string, dirContent = path.join(RAIZ, 'content'), max = 10) => {
  if (!existsSync(dirContent)) return [];
  const items: { fecha: string; cita: string; temas: string[]; frases: string }[] = [];
  for (const entrada of readdirSync(dirContent)) {
    if (!entrada.startsWith('oracion-') || entrada === excepto) continue;
    const f = path.join(dirContent, entrada, 'guion.json');
    if (!existsSync(f)) continue;
    try {
      const raw = JSON.parse(readFileSync(f, 'utf8'));
      if (raw?.canal !== 'oracion' || !(raw.fecha < antesDe)) continue;
      items.push({
        fecha: raw.fecha,
        cita: raw.versiculo?.cita ?? '',
        temas: (raw.escenas ?? []).map((e: { titulo: string }) => e.titulo),
        frases: (raw.escenas ?? []).map((e: { narracion: string }) => e.narracion).join(' '),
      });
    } catch {
      // Ignora archivos corruptos o incompletos
    }
  }
  return items.sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, max);
};

export const resumenTerrorReciente = (dirContent = path.join(RAIZ, 'content'), max = 6): string[] => {
  if (!existsSync(dirContent)) return [];
  const items: string[] = [];
  for (const entrada of readdirSync(dirContent)) {
    if (entrada === 'demo-terror') continue;
    const f = path.join(dirContent, entrada, 'guion.json');
    if (!existsSync(f)) continue;
    try {
      const raw = JSON.parse(readFileSync(f, 'utf8'));
      if (raw?.canal !== 'terror') continue;
      const est = raw.estiloVisual?.estetica ? ` [${raw.estiloVisual.estetica}]` : '';
      items.push(`- ${raw.tema ?? entrada}${est}`);
    } catch {
      // Ignora archivos corruptos o incompletos
    }
  }
  return items.slice(-max);
};

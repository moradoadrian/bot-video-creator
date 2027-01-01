import type { Tematica } from './tematica';

export const ICONOS = ['globo', 'pastel', 'regalo', 'estrella', 'gorro', 'pinata', 'vela', 'dulce'] as const;
export type Icono = (typeof ICONOS)[number];

export type Canal = 'fiestas' | 'codigo' | 'terror' | 'oracion' | 'comedia' | 'cerrajeria';

/** Fases mecánicas animables del corte transversal del cilindro en el canal de cerrajería. */
export const FASES_CILINDRO = ['reposo', 'llave', 'maestra'] as const;
export type FaseCilindro = (typeof FASES_CILINDRO)[number];

/** Diagramas técnicos animados específicos del canal de cerrajería avanzada. */
export type VisualCerrajeria =
  | {
      tipo: 'cilindro';
      fase: FaseCilindro;
      /** Etiqueta superior del plano técnico (p. ej. "CORTE TRANSVERSAL · 5 PINES"). */
      etiqueta?: string;
      /** Alturas relativas de los 5 pines llave (0.2 a 0.85) para dibujar el perfil real de la llave. */
      alturas?: number[];
      /** Palabra de la narración en la que entra la llave o se alinea la línea de corte. */
      claveAccion?: string;
      /** Anotación destacada al pie del cilindro. */
      nota?: string;
    }
  | {
      tipo: 'pines';
      titulo?: string;
      items: {
        tipoPin: 'estandar' | 'carrete' | 'aserrado';
        nombre: string;
        efecto: string;
        clave?: string;
      }[];
    }
  | {
      tipo: 'tolerancias';
      titulo?: string;
      medida: string;
      subtitulo: string;
      comparacion: string;
      combinaciones?: { valor: number; sufijo?: string; etiqueta: string; clave?: string };
      clave?: string;
    }
  | {
      tipo: 'historia';
      titulo?: string;
      hitos: { fecha: string; titulo: string; detalle: string; clave?: string }[];
      destacar?: number;
    }
  | {
      tipo: 'dato';
      valor: number;
      prefijo?: string;
      sufijo?: string;
      etiqueta: string;
      detalle: string;
      notaTecnica?: string;
      clave?: string;
    }
  | {
      tipo: 'comparativa';
      titulo?: string;
      lados: [
        { titulo: string; subtitulo: string; puntos: string[]; nivel: 'basico' | 'avanzado'; clave?: string },
        { titulo: string; subtitulo: string; puntos: string[]; nivel: 'basico' | 'avanzado'; clave?: string },
      ];
    };

export type EscenaCerrajeria = Bloque & {
  /** Subtítulo técnico corto de la ficha (p. ej. "MECÁNICA INTERNA"). */
  etiqueta?: string;
  visual: VisualCerrajeria;
  /** Frase clave que cae como golpe de impacto al final del bloque. */
  impacto?: Impacto;
};

/** Personajes del canal de comedia dev (sitcom de oficina: elenco base + invitados recurrentes). */
export const PERSONAJES_COMEDIA = ['junior', 'pm', 'senior', 'qa', 'cliente'] as const;
export type PersonajeComedia = (typeof PERSONAJES_COMEDIA)[number];

/** Encuadres de cámara de sitcom disponibles para cada turno de diálogo. */
export const PLANOS_COMEDIA = [
  'general',
  'punch-junior',
  'dos-izq',
  'dos-der',
  'close-junior',
  'close-pm',
  'close-senior',
  'close-qa',
  'medium-qa',
  'close-cliente',
  'medium-cliente',
  'inserto',
] as const;
export type PlanoComedia = (typeof PLANOS_COMEDIA)[number];

/** Poses corporales bloqueadas al píxel de los personajes. */
export const POSES_COMEDIA = ['panico', 'habla', 'dedos', 'tablet', 'senala', 'cafe'] as const;
export type PoseComedia = (typeof POSES_COMEDIA)[number];

/** Expresión emocional facial (cejas, ojos, curvatura de boca y energía corporal). */
export const EMOCIONES_COMEDIA = ['neutral', 'panico', 'enojado', 'sarcastico', 'feliz', 'orgulloso'] as const;
export type EmocionComedia = (typeof EMOCIONES_COMEDIA)[number];

/** Risas y reacciones de público de sitcom enlatadas (se reproducen justo al rematar el chiste). */
export const RISAS_COMEDIA = ['corta', 'fuerte', 'ooh'] as const;
export type RisaComedia = (typeof RISAS_COMEDIA)[number];

/** Pantalla de error/terminal personalizada cuando plano === 'inserto'. */
export type InsertoComedia = {
  titulo: string;
  subtitulo?: string;
  comando?: string;
  detalle?: string;
};

/** Un turno de diálogo del sketch de comedia dev. */
export type EscenaComedia = Bloque & {
  hablante: PersonajeComedia;
  plano: PlanoComedia;
  pose?: PoseComedia;
  /** Cambia de pose a mitad del turno (p. ej. Carlos pasa de señalar tablet a señalar a Leo). */
  pose2?: PoseComedia;
  /** Expresión facial/corporal dominante del hablante en este turno. */
  emocion?: EmocionComedia;
  /** Silencio cómico antes de hablar (en segundos, máx. 1.5 s). */
  pausaAntes?: number;
  /** Gota de sudor animada. */
  sudor?: boolean;
  /** Líneas cómicas de shock hacia el final del turno. */
  shock?: boolean;
  /** Venita cómica de estrés/enojo latiendo en la sien. */
  venita?: boolean;
  /** Chispas cómicas de "brillante idea" o ironía. */
  chispas?: boolean;
  /** Risa o reacción de público estilo sitcom al rematar el turno. */
  risa?: RisaComedia;
  /** Solo si plano === 'inserto': contenido personalizado para la pantalla de error/terminal. */
  inserto?: InsertoComedia;
};

/** Lugares que la plantilla de terror sabe dibujar (siluetas en capas, sin imágenes). */
export const ESCENARIOS_TERROR = ['bosque', 'casa', 'pasillo', 'cuarto', 'carretera', 'cementerio'] as const;
export type EscenarioTerror = (typeof ESCENARIOS_TERROR)[number];

/** Cómo está iluminada la escena: luz de luna fría, una linterna que busca en la oscuridad o una vela cálida que tiembla. */
export const LUCES_TERROR = ['luna', 'linterna', 'vela'] as const;
export type LuzTerror = (typeof LUCES_TERROR)[number];

/**
 * Lo que pasa en la escena cuando la voz dice la clave:
 * figura (una silueta de pie a lo lejos), ojos (dos ojos se abren en la oscuridad), apagon (todo se va a negro un momento),
 * parpadeo (la luz falla), golpe (la imagen se sacude con un estruendo), sombra (algo cruza frente a la cámara),
 * puerta (una puerta se entreabre y sale luz; solo en casa, pasillo o cuarto), mano (una huella de mano aparece en el vidrio).
 */
export const EVENTOS_TERROR = ['figura', 'ojos', 'apagon', 'parpadeo', 'golpe', 'sombra', 'puerta', 'mano'] as const;
export type TipoEventoTerror = (typeof EVENTOS_TERROR)[number];
export type EventoTerror = { tipo: TipoEventoTerror; clave: string };

/** Estética visual de una historia de terror: cine 35mm, cámara en mano VHS/found footage o cámara de seguridad nocturna. */
export const ESTILOS_TERROR = ['cine', 'vhs', 'cctv'] as const;
export type EstiloTerror = (typeof ESTILOS_TERROR)[number];

/** Movimiento de cámara sobre una toma fotorrealista. */
export const CAMARAS_TERROR = ['acercar', 'alejar', 'paneo-izq', 'paneo-der', 'fija'] as const;
export type CamaraTerror = (typeof CAMARAS_TERROR)[number];

/** Cómo entra una toma cuando reemplaza a la anterior dentro del mismo bloque. */
export const TRANSICIONES_TOMA_TERROR = ['corte', 'fundido', 'apagon'] as const;
export type TransicionTomaTerror = (typeof TRANSICIONES_TOMA_TERROR)[number];

/**
 * Una toma fotorrealista dentro de un bloque de terror.
 * - `prompt`: descripción en inglés para generar la imagen vertical 9:16 (sin texto en pantalla, sin gore).
 * - `clave`: palabra o frase copiada tal cual de la narración en la que entra esta toma (la primera entra al inicio).
 * - `editarAnterior`: si es true, se genera editando la toma anterior (mismo encuadre y lugar, agregando la revelación).
 * - `imagen`: ruta relativa dentro de public/ (la llena `npm run visuales:terror`, p. ej. "terror/<slug>/b1-t0.webp").
 */
export type TomaTerror = {
  prompt: string;
  clave?: string;
  camara?: CamaraTerror;
  transicion?: TransicionTomaTerror;
  editarAnterior?: boolean;
  /** Reutiliza la primera foto del mismo escenario como referencia arquitectónica (nuevo ángulo, mismo lugar). */
  referenciaEscenario?: boolean;
  imagen?: string;
};

/** Overlays diegéticos opcionales para historias de terror (nota de voz, notificación de madrugada o expediente). */
export const OVERLAYS_TERROR = ['nota-voz', 'notificacion', 'expediente'] as const;
export type OverlayTerror =
  | {
      tipo: 'nota-voz';
      remitente: string;
      hora?: string;
      duracion?: string;
      grabando?: boolean;
      clave?: string;
    }
  | {
      tipo: 'notificacion';
      app: string;
      remitente: string;
      mensaje: string;
      hora?: string;
      clave?: string;
    }
  | {
      tipo: 'expediente';
      titulo: string;
      texto: string;
      fecha?: string;
      sello?: string;
      clave?: string;
    };

/** Guía fija para que todas las tomas de una historia parezcan de la misma película. */
export type EstiloVisualTerror = {
  estetica: EstiloTerror;
  /** Biblia visual constante en inglés: iluminación, paleta, lente, época y apariencia de lugares/entidad. */
  biblia: string;
  /** Etiqueta discreta del HUD en estética vhs o cctv (p. ej. "CAM-02 · PASILLO"). */
  camaraEtiqueta?: string;
};

/** Escena de una historia de terror: lugar, luz, sustos, tomas fotorrealistas y overlay diegético opcional. */
export type EscenaTerror = Bloque & {
  escenario: EscenarioTerror;
  luz?: LuzTerror;
  eventos?: EventoTerror[];
  /** Tomas fotorrealistas generadas por IA; si faltan, la plantilla cae al escenario SVG. */
  tomas?: TomaTerror[];
  /** Elemento diegético sobre la foto (nota de voz, notificación o expediente/bitácora). */
  overlay?: OverlayTerror;
  /** La frase más fuerte cae en grande, palabra por palabra (máximo 5 palabras, copiada de la narración). */
  impacto?: Impacto;
};

type Bloque = { titulo: string; narracion: string };

export type Escena = Bloque & { icono: Icono };

/** Escena del canal código: el código es opcional (una escena puede ser solo concepto). */
export type EscenaCodigo = Bloque & {
  /** Código a mostrar, máx. 10 líneas de 35 caracteres */
  codigo?: string;
  /** Números de línea (desde 1) que se resaltan después de aparecer */
  resaltar?: number[];
  /** Lo que imprime el código en consola. El bot lo verifica ejecutándolo. */
  salida?: string;
  /** Nombre del archivo en el editor. Con él, el código es ilustrativo: se muestra pero no se ejecuta. */
  archivo?: string;
  /** Diagrama animado en lugar del editor. Una escena lleva codigo o visual, no los dos. */
  visual?: Visual;
  /** Anima la ejecución real del código: línea activa, variables y consola paso a paso. */
  depurar?: { marcas?: MarcaDepurador[] };
  /** Pasos de la ejecución. No se escribe a mano: render.ts los calcula ejecutando el código. */
  traza?: Traza;
  /** Animación que explica el concepto junto al editor. Se mueve con la ejecución real del código. */
  animacion?: Animacion;
  /**
   * Golpe de texto (noticias): cuando la voz dice `frase` (copiada tal cual de la narración), el visual se
   * desenfoca y la frase cae en grande al centro, palabra por palabra. `resaltar` va en el color de acento.
   */
  impacto?: Impacto;
};

export type Impacto = { frase: string; resaltar?: string };

/** Palabras de la narración que hacen entrar cada parte del ciclo. */
export type ClavesCiclo = { inicio?: string; condicion?: string; cambio?: string; vueltas?: string };

/** Lo que el guion puede decir de un ciclo; todo es opcional porque sale del código. */
export type DatosCiclo = {
  /** Variable que cuenta las vueltas; si se escribe, debe ser la del ciclo. */
  variable?: string;
  /** Cuántas veces entra al cuerpo; si se escribe, debe coincidir con la ejecución. */
  vueltas?: number;
  claves?: ClavesCiclo;
};

/** Una vuelta tal como pasó: índices de pasos de la traza y líneas de consola que imprimió. */
export type VueltaCiclo = {
  /** Paso en que se revisa la condición. */
  revision: number;
  /** Valor de la variable en esa revisión. */
  valor: string;
  /** true si la condición dejó entrar al cuerpo. */
  entra: boolean;
  /** Último paso dentro del cuerpo (igual a revision si no entra). */
  finCuerpo: number;
  /** Índices de las líneas de consola que salieron en esta vuelta. */
  salidas: number[];
  /** Otras variables al terminar el cuerpo (máximo dos), para mostrarlas junto al contador. */
  otras: VariableTraza[];
};

/** Lo que render.ts calcula ejecutando el código; no se escribe a mano. */
export type CicloCalculado = {
  tipo: 'for' | 'while';
  variable: string;
  linea: number;
  partes: { inicio?: string; condicion: string; cambio?: string };
  vueltas: VueltaCiclo[];
  /** El ciclo no termina: se muestran las primeras vueltas y luego se acelera. */
  infinito: boolean;
};

/**
 * Un paso de la ejecución, resumido para las animaciones que no son ciclo:
 * l = línea que corre, s = líneas de consola impresas hasta ese paso.
 */
export type PasoAnimacion = { l: number; s: number };

/** Lo que comparten las animaciones calculadas paso a paso. */
type PorPasos = {
  pasos: PasoAnimacion[];
  /** Pasos importantes, en orden: cada `claves[k]` del guion ancla el evento k a la voz. */
  eventos: number[];
};

/** `claves`: palabras de la narración que anclan cada evento, en orden. */
type ConClaves = { claves?: string[] };

export type DatosVariable = ConClaves & { variables?: string[] };
export type CajaVariable = {
  nombre: string;
  declaracion: 'let' | 'const' | 'var' | 'param';
  /** Cada vez que el valor cambia (la primera es cuando entra). */
  cambios: { paso: number; valor: string }[];
  /** Paso en que la variable deja de existir (su bloque terminó). */
  sale?: number;
};
export type VariableCalculada = PorPasos & { cajas: CajaVariable[] };

export type DatosArreglo = ConClaves & { nombre?: string };
export type CeldaArreglo = { id: number; valor: string };
export type ArregloCalculado = PorPasos & {
  nombre: string;
  /** Contenido del arreglo cada vez que cambia; las celdas conservan su id para animar push, pop, shift y unshift. */
  estados: { paso: number; celdas: CeldaArreglo[]; accion: 'crea' | 'push' | 'pop' | 'shift' | 'unshift' | 'cambia' }[];
  /** Casilla que el código está leyendo en cada paso (null si no lee ninguna). */
  foco: (number | null)[];
};

export type DatosCondicion = ConClaves & { rama?: 'si' | 'no' };
export type CondicionCalculada = PorPasos & {
  condicion: string;
  /** Lo que hace cada rama (su primera línea), o null si no hay else. */
  si: string;
  no: string | null;
  evaluaciones: { paso: number; rama: 'si' | 'no'; sustituida: string }[];
};

export type DatosFuncion = ConClaves & { nombre?: string; resultado?: string };
export type FuncionCalculada = PorPasos & {
  nombre: string;
  parametros: string[];
  llamadas: { entra: number; sale: number; argumentos: string[]; resultado: string }[];
};

export type DatosObjeto = ConClaves & { nombre?: string; propiedades?: string[] };
export type ObjetoCalculado = PorPasos & {
  nombre: string;
  estados: { paso: number; props: { clave: string; valor: string }[] }[];
  /** Propiedad que el código está leyendo en cada paso. */
  accesos: (string | null)[];
};

export type Animacion =
  | { tipo: 'ciclo'; datos?: DatosCiclo; calculado?: CicloCalculado }
  | { tipo: 'variable'; datos?: DatosVariable; calculado?: VariableCalculada }
  | { tipo: 'arreglo'; datos?: DatosArreglo; calculado?: ArregloCalculado }
  | { tipo: 'condicion'; datos?: DatosCondicion; calculado?: CondicionCalculada }
  | { tipo: 'funcion'; datos?: DatosFuncion; calculado?: FuncionCalculada }
  | { tipo: 'objeto'; datos?: DatosObjeto; calculado?: ObjetoCalculado };
export const TIPOS_ANIMACION = ['ciclo', 'variable', 'arreglo', 'condicion', 'funcion', 'objeto'] as const;
export type AnimacionPorPasos = Exclude<Animacion, { tipo: 'ciclo' }>;

/** Cuando la voz dice `frase`, la ejecución llega a la vez número `vez` que corre `linea` (0 = el programa terminó). */
export type MarcaDepurador = { frase: string; linea: number; vez?: number };

export type VariableTraza = { nombre: string; valor: string };
/** `recordada`: la variable sigue viva aunque su función ya terminó (un closure). */
export type GrupoTraza = { etiqueta: string; recordada: boolean; variables: VariableTraza[] };
/** `linea` = 0 es el último paso, cuando el programa ya terminó. */
export type PasoTraza = { linea: number; en: string; grupos: GrupoTraza[]; nSalida: number };
export type Traza = { pasos: PasoTraza[]; salida: string[] };

export const ICONOS_CODIGO = [
  'pantalla', 'servidor', 'base-datos', 'api', 'cursor', 'imagen', 'formulario', 'menu', 'engrane', 'escudo',
  'lista', 'capas', 'check', 'carrito', 'codigo', 'rayo', 'gota', 'usuario', 'nube', 'candado',
  'avion', 'torre', 'alerta', 'reloj', 'antena',
] as const;
export type IconoCodigo = (typeof ICONOS_CODIGO)[number];

/**
 * Elemento de un diagrama. Aparece cuando la voz dice su `clave` (por defecto, su `texto`).
 * Las claves se buscan en orden dentro de la narración.
 */
export type ItemVisual = { texto: string; detalle?: string; icono?: IconoCodigo; clave?: string };

/** Sello de una afirmación en `verificar`. */
export const VEREDICTOS = ['confirmado', 'sin-pruebas', 'falso'] as const;
export type Veredicto = (typeof VEREDICTOS)[number];
/** Afirmación que aparece con su `clave` y recibe el sello cuando la voz dice `claveVeredicto`. */
export type ItemVerificar = ItemVisual & { veredicto: Veredicto; claveVeredicto: string };

export type Visual =
  /** Cuadrícula de tarjetas, con una fila opcional de etiquetas (tecnologías, por ejemplo). */
  | { tipo: 'tarjetas'; items: ItemVisual[]; etiquetas?: { titulo?: string; lista: string[]; clave?: string } }
  /** Pasos en cadena con un paquete que viaja entre ellos; opcionalmente regresa al inicio. */
  | { tipo: 'flujo'; pasos: ItemVisual[]; regreso?: { texto: string; clave?: string }; final?: ItemVisual }
  /** A + B = C */
  | { tipo: 'suma'; partes: ItemVisual[]; resultado: ItemVisual }
  /** Dos lados frente a frente. */
  | { tipo: 'versus'; lados: [ItemVisual, ItemVisual] }
  /** Como flujo, pero en un mundo por el que viaja la cámara siguiendo al paquete de luz. */
  | { tipo: 'recorrido'; pasos: ItemVisual[]; regreso?: { texto: string; clave?: string }; final?: ItemVisual }
  /** Un centro que manda señales a varios nodos; con `falla`, el centro cae y se cortan las conexiones. */
  | { tipo: 'red'; centro: ItemVisual; nodos: ItemVisual[]; falla?: { texto: string; clave?: string } }
  /** Fichas de dominó: cada una cae, choca con la anterior y la sacude (efecto en cadena). */
  | { tipo: 'cascada'; fichas: ItemVisual[]; final?: ItemVisual }
  /** Hechos contra rumores: cada afirmación recibe un sello (confirmado, sin pruebas, falso). */
  | { tipo: 'verificar'; items: ItemVerificar[] }
  /**
   * Fotos reales con movimiento de cámara (Ken Burns). La primera está desde el inicio;
   * cada una de las siguientes entra cuando la voz dice su `clave` (o su `texto`).
   * `logo` se posa encima cuando la voz dice su clave (o al inicio, si no trae).
   */
  | { tipo: 'imagen'; imagenes: ImagenVisual[]; logo?: { src: string; clave?: string } }
  /** Gala de premios a pantalla completa: cada toma (foto o clip) con su categoría y su ganador. La primera está desde el inicio. */
  | { tipo: 'gala'; tomas: TomaGala[] }
  // ── Escenas animadas (noticias): objetos que actúan, no solo tarjetas que aparecen ──
  /** Un celular que se enciende y recibe notificaciones (vibra con cada una). */
  | { tipo: 'celular'; app: string; notificaciones: { titulo: string; texto: string; clave?: string }[] }
  /** Una cifra que cuenta desde cero mientras se llena un medidor circular. Con `maximo`, el medidor muestra la proporción. */
  | { tipo: 'cifra'; valor: number; decimales?: number; prefijo?: string; sufijo?: string; texto: string; detalle?: string; maximo?: number; clave?: string }
  /** El titular de la fuente en una ventana de navegador: se escribe solo y un marcador subraya la parte clave. */
  | { tipo: 'titular'; medio: string; titular: string; resumen?: string; clave?: string; subrayar?: string; claveSubrayar?: string }
  /** Barras que crecen una por una con su valor contando; `destacar` (índice) brilla. */
  | { tipo: 'grafica'; titulo?: string; unidad?: string; barras: { etiqueta: string; valor: number; clave?: string }[]; destacar?: number }
  /** Un aviso del sistema que salta con alarma: fallas, vulnerabilidades, cambios obligatorios. */
  | { tipo: 'alerta'; nivel: NivelAlerta; titulo: string; texto: string; boton?: string; clave?: string }
  /** Una terminal que escribe comandos y muestra su salida, para noticias de herramientas de programación. */
  | { tipo: 'terminal'; clave: string; lineas: LineaTerminal[] }
  /** Gráfica de línea/área suave (d3-shape) dibujándose en vivo con anotación a mano alzada. */
  | { tipo: 'tendencia'; titulo?: string; unidad?: string; puntos: { etiqueta: string; valor: number; clave?: string }[]; destacar?: number }
  /** Comparador visual por área proporcional real (d3 scaleSqrt) con relación automática. */
  | { tipo: 'escala'; titulo?: string; unidad?: string; items: { etiqueta: string; valor: number; detalle?: string; clave?: string }[]; destacar?: number }
  /** Dispositivo 3D real en WebGL (laptop, tablet o celular) mostrando una captura con reflejos de estudio. */
  | { tipo: 'dispositivo3d'; forma?: 'laptop' | 'tablet' | 'celular'; imagen: string; titulo?: string; detalle?: string; clave?: string }
  /** Comparador Antes vs. Después estilo GitHub diff con Prism y tachado animado. */
  | { tipo: 'diff'; archivo?: string; titulo?: string; clave?: string; lineas: { tipo: 'contexto' | 'antes' | 'despues'; texto: string }[] }
  /** Línea de tiempo vertical con columna luminosa dibujada en vivo y fecha destacada. */
  | { tipo: 'timeline'; titulo?: string; hitos: { fecha: string; texto: string; detalle?: string; clave?: string }[]; destacar?: number }
  /** Globo 3D WebGL interactivo (cobe) que gira hacia cada país/ciudad con arcos luminosos. */
  | { tipo: 'mapa3d'; titulo?: string; puntos: { nombre: string; lat: number; lon: number; detalle?: string; clave?: string }[]; destacar?: number }
  /** Ventana de chat con IA: prompt tecleándose, indicador pensando y respuesta streaming con subrayado neón. */
  | { tipo: 'chat-ia'; modelo: string; prompt: string; respuesta: string; destacar?: string; clavePrompt?: string; claveRespuesta?: string }
  /** Tarjeta GitHub Open Source con contador de estrellas en vivo y cursor estilo Screen Studio haciendo clic en ★ Star. */
  | { tipo: 'repo'; nombre: string; descripcion: string; lenguaje?: string; estrellas: number; tags?: string[]; clave?: string }
  /** Tarjeta editorial de cita/declaración verificada estilo Vox con logo de marca y frase resaltada. */
  | { tipo: 'cita'; autor: string; cargo?: string; texto: string; resaltar?: string; fuente?: string; clave?: string }
  /** Transformación de código token-por-token estilo Magic Move: cada paso vuela sus tokens hacia el siguiente. */
  | { tipo: 'morph'; archivo?: string; lenguaje?: string; pasos: PasoMorph[]; salida?: string };

/** `x`: qué parte de la imagen se ve (0 izquierda, 100 derecha). `conteo`: estatuillas encendidas. */
export type TomaGala = {
  src: string;
  categoria: string;
  ganador: string;
  clave?: string;
  x?: number;
  desdeSeg?: number;
  velocidad?: number;
  conteo?: { van: number; total: number };
};

export type PasoMorph = { titulo?: string; codigo: string; resaltar?: number[]; clave?: string };

export const NIVELES_ALERTA = ['peligro', 'aviso', 'info'] as const;
export type NivelAlerta = (typeof NIVELES_ALERTA)[number];
export const TIPOS_LINEA = ['comando', 'salida', 'error', 'ok'] as const;
export type LineaTerminal = { texto: string; tipo?: (typeof TIPOS_LINEA)[number] };

/** Zona de zoom dirigido y foco luminoso sobre una captura (`x` e `y` en porcentaje 0–100). */
export type FocoImagen = { x: number; y: number; zoom?: number; etiqueta?: string };

/**
 * Foto de un visual `imagen`. `src` es la ruta dentro de public/ (por ejemplo "gta-vi/playa.webp").
 * Con `junto`, la toma se parte en diagonal: `src` a la izquierda y `junto` a la derecha.
 * Con `foco`, la cámara hace zoom dirigido a esa zona y dibuja un recuadro a mano alzada.
 */
export type ImagenVisual = {
  src: string;
  junto?: string;
  texto?: string;
  detalle?: string;
  clave?: string;
  foco?: FocoImagen;
  /** Solo para clips de video (.mp4/.webm): segundo de inicio del recorte y velocidad de reproducción. */
  desdeSeg?: number;
  velocidad?: number;
  /** Solo clips: con `x` el video llena el panel recortándose (0 muestra la izquierda, 100 la derecha) en vez de verse completo. */
  x?: number;
  /** Solo clips: texto de la insignia (por defecto "DEMO REAL"), p. ej. "VIDEO OFICIAL". */
  insignia?: string;
  /** Tamaño real en píxeles. No se escribe a mano: render.ts lo lee del archivo para encuadrar sin deformar. */
  medidas?: { ancho: number; alto: number };
};

type Comun = {
  slug: string;
  tema: string;
  /** Primera escena: el gancho de 2–3 segundos */
  gancho: Bloque;
  cierre: Bloque;
  descripcion: string;
  hashtags: string[];
};

export type GuionFiestas = Comun & { canal?: 'fiestas'; escenas: Escena[] };
export type GuionCodigo = Comun & {
  canal: 'codigo';
  lenguaje: 'javascript';
  gancho: Bloque & { visual?: Visual };
  /** Texto sobre el título del gancho. Por defecto: "JavaScript desde cero". */
  etiqueta?: string;
  escenas: EscenaCodigo[];
  /**
   * Opcional: por defecto la portada usa el título del gancho y la primera foto de las escenas.
   * `imagen` elige la foto del panel; `rostro` pone la foto real de una persona (por ejemplo, quien creó
   * el proyecto) en un círculo con su nombre, sobre la esquina del panel.
   */
  portada?: { titulo?: string; frase?: string; imagen?: string; rostro?: { src: string; nombre: string } };
  /** Noticias: fija la temática visual; sin ella se detecta del contenido (src/tematica.ts). */
  tematica?: Tematica;
};
export type GuionTerror = Comun & {
  canal: 'terror';
  /** Guía visual para tomas fotorrealistas (estética cine/vhs/cctv y biblia visual fija). */
  estiloVisual?: EstiloVisualTerror;
  gancho: Bloque & { escenario: EscenarioTerror; luz?: LuzTerror; eventos?: EventoTerror[]; tomas?: TomaTerror[] };
  escenas: EscenaTerror[];
  /** Texto pequeño sobre el título del gancho. Por defecto: "Historia de terror". */
  etiqueta?: string;
  /** Opcional: por defecto la portada usa el título del gancho. */
  portada?: { titulo?: string; frase?: string };
};
/** Un clip de paisaje de fondo (Pexels). `video` lo llena npm run fondos:oracion (ruta dentro de public/). */
export type FondoOracion = { busqueda: string; video?: string; autor?: string; url?: string };

/** Parte de la oración: frases que se escriben al centro sobre paisajes reales oscuros. */
export type EscenaOracion = Bloque & {
  /** Palabras o frases cortas de la narración que se pintan en amarillo. */
  resaltar?: string[];
  fondos: FondoOracion[];
};

/**
 * Oración diaria: fecha en negro, oración sobre paisajes y versículo final en negro.
 * El contador "Día [N/365]" sale de `fecha`.
 */
export type GuionOracion = Comun & {
  canal: 'oracion';
  /** Fecha del video, AAAA-MM-DD. */
  fecha: string;
  escenas: EscenaOracion[];
  /** Versículo que se escribe en negro durante el cierre. */
  versiculo: { texto: string; cita: string };
  portada?: { titulo?: string; frase?: string };
};
/** Sketch animado de comedia dev en oficina con 3 personajes (Leo, Carlos, Don Rafa). */
export type GuionComedia = Comun & {
  canal: 'comedia';
  gancho: EscenaComedia;
  escenas: EscenaComedia[];
  cierre: Bloque & { hablante?: PersonajeComedia };
  portada?: { titulo?: string; frase?: string };
};
/** Video educativo avanzado de cerrajería: mecanismos animados, datos curiosos e ingeniería de cerraduras. */
export type GuionCerrajeria = Comun & {
  canal: 'cerrajeria';
  /** Etiqueta de portada/gancho (p. ej. "CERRAJERÍA PRO · NIVEL AVANZADO"). */
  etiqueta?: string;
  gancho: EscenaCerrajeria;
  escenas: EscenaCerrajeria[];
  portada?: { titulo?: string; frase?: string };
};
export type Guion = GuionFiestas | GuionCodigo | GuionTerror | GuionOracion | GuionComedia | GuionCerrajeria;

/** Duración en segundos de cada bloque de audio, en orden: gancho, escenas..., cierre */
export type Timing = {
  duraciones: number[];
  conAudio: boolean;
  /** Tiempos reales de cada palabra por bloque, si el proveedor de voz los da. */
  palabras?: Palabra[][];
};

export type Palabra = { texto: string; inicio: number; fin: number };

/** Coordenadas en píxeles sobre la imagen original del personaje. */
export type ConfigPersonaje = {
  imagen: string;
  ancho: number;
  alto: number;
  cara: { x: number; y: number; radio: number };
  boca: { x: number; y: number; ancho: number; alto: number };
  /** true: personaje animado en SVG con poses. false o sin poner (por defecto): la foto en un círculo. La portada siempre usa la foto. */
  animado?: boolean;
  /** Ilustración de cuerpo completo con fondo transparente (en public/). Si está, el cierre de las noticias la usa en vez del retrato. */
  cuerpo?: { imagen: string; ancho: number; alto: number };
};

export type Marca = {
  handle: string;
  ctaSecundario: string;
  /** Frase bajo el usuario en el cierre de las noticias; sin ella se usa ctaSecundario. */
  ctaNoticias?: string;
  colores: string[];
  personaje?: ConfigPersonaje;
  /** Tecleo y sonido de resultado en el editor. */
  sonidos?: boolean;
  /**
   * Terror: efectos generados con ElevenLabs (npm run efectos:terror), nombre → ruta dentro de public/.
   * No se escribe a mano: render.ts lo llena con los que existen en public/sfx/eleven/.
   */
  efectos?: Record<string, string>;
};

export type VideoProps = {
  guion: GuionFiestas;
  timing: Timing;
  marca: Marca;
};

export type OracionProps = {
  guion: GuionOracion;
  timing: Timing;
  marca: Marca;
};

export type ComediaProps = {
  guion: GuionComedia;
  timing: Timing;
  marca: Marca;
};

export type CerrajeriaProps = {
  guion: GuionCerrajeria;
  timing: Timing;
  marca: Marca;
};

export type CodigoProps = {
  guion: GuionCodigo;
  timing: Timing;
  marca: Marca;
};

export type TerrorProps = {
  guion: GuionTerror;
  timing: Timing;
  marca: Marca;
};

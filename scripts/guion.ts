/**
 * Genera el guion de un video a partir de un tema.
 * Fiestas: npm run guion -- "ideas de fiesta de dinosaurios"
 * Código:  npm run guion:codigo -- "diferencia entre while y do while"
 * Terror:  npm run guion:terror -- "la niña del pasillo"
 * Noticia: npm run guion -- --noticia=content/<slug>/fuente.json "tema"   (lo usa npm run noticias)
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { MAX_COLUMNAS_CONSOLA } from '../src/depurador';
import { MAX_COLUMNAS_CONSOLA_ANIMACION } from '../src/medidas';
import { CAMARAS_TERROR, Canal, ESCENARIOS_TERROR, ESTILOS_TERROR, EVENTOS_TERROR, ICONOS, ICONOS_CODIGO, LUCES_TERROR, PERSONAJES_COMEDIA, PLANOS_COMEDIA, POSES_COMEDIA, TRANSICIONES_TOMA_TERROR } from '../src/types';
import {
  MAX_COLUMNAS,
  MAX_LINEAS,
  RAIZ,
  dirContenido,
  escribirJson,
  fetchConReintentos,
  parsearGuion,
  requiereEnv,
  slugify,
  verificarCodigo,
  verificarVisuales,
  choquesDeImpacto,
  LARGO_NOTICIA,
  LARGO_COMEDIA,
  LARGO_CERRAJERIA,
  palabrasNarracion,
  problemaDeLargo,
  problemaDeLargoComedia,
  problemaDeLargoCerrajeria,
  problemaDeLargoTerror,
  problemasCreatividadTerror,
  resumenTerrorReciente,
  verificarCerrajeria,
  verificarTerror,
  verificarOracion,
  oracionesRecientes,
  problemaDeLargoOracion,
  ESCENARIOS_CON_PUERTA,
  LARGO_TERROR,
} from './lib';

const FORMATO = `- Video vertical narrado por voz, de 65 a 85 segundos en total (unas 180 a 220 palabras de narración en total).
- "gancho": la primera frase debe atrapar en 2 segundos (pregunta o promesa concreta). Título de máximo 6 palabras.
- "cierre": invita a guardar el video y comentar; título de máximo 5 palabras.
- Tono cálido y práctico, con modismos mexicanos ligeros. Tutea al espectador.
- Todo debe ser original: no copies frases de otros creadores ni menciones marcas registradas o personajes con derechos.
- "descripcion": 1 o 2 frases para el post. "hashtags": 4 a 6, en español, relevantes para búsqueda.`;

const ANIMACIONES = `- "animacion" (opcional, en escenas con código): una animación junto al editor que explica el concepto y se mueve con la ejecución real del código. Elige el tipo que mejor muestre la idea de la escena; no hace falta en todas. Con animación, cada línea de consola debe tener máximo ${MAX_COLUMNAS_CONSOLA_ANIMACION} caracteres.
  Las claves son palabras o frases cortas copiadas tal cual de ESA narración, en el orden en que se dicen: hacen que cada momento de la animación ocurra cuando la voz lo dice. Todo dentro de "datos" es opcional y se comprueba ejecutando el código.
  - "ciclo" (un for o un while con el cuerpo en su propia línea): pista circular; arriba se revisa la condición, a la derecha corre el cuerpo, abajo cambia la variable. {"tipo":"ciclo","datos":{"variable":"i","vueltas":5,"claves":{"inicio":"...","condicion":"...","cambio":"...","vueltas":"..."}}}. "vueltas" = veces que entra al cuerpo; "claves.vueltas" = cuándo empiezan a correr.
  - "variable" (declarar y cambiar valores): una caja con etiqueta por variable (máximo 3); el valor cae dentro y el viejo sale volando al cambiar. {"tipo":"variable","datos":{"variables":["edad"],"claves":["...","..."]}}. Una clave por cada vez que una variable recibe valor, en orden.
  - "arreglo" (crear, push, pop, shift, unshift, cambiar o leer una casilla, for...of): fila de casillas con índice. {"tipo":"arreglo","datos":{"nombre":"lista","claves":["...","..."]}}. Una clave por cada cambio del arreglo o lectura de una casilla, en orden.
  - "condicion" (un if, con o sin else): un camino que se bifurca; la condición se llena con los valores reales y una ficha toma la rama verdadera o falsa. {"tipo":"condicion","datos":{"rama":"si","claves":["..."]}}. "rama" = la que toma la primera vez ("si" o "no"); una clave por cada vez que se evalúa.
  - "funcion" (una función con nombre que se llama): una máquina; los argumentos entran a sus parámetros y el resultado sale por abajo. {"tipo":"funcion","datos":{"nombre":"sumar","resultado":"5","claves":["...","..."]}}. "resultado" = lo que devuelve la primera llamada, escrito como en la consola de Node (texto entre comillas dobles); dos claves por llamada: cuando entra y cuando regresa.
  - "objeto" (crear un objeto, cambiar, agregar o leer propiedades): una ficha cuyas propiedades se despliegan. {"tipo":"objeto","datos":{"nombre":"perro","propiedades":["nombre","edad"],"claves":["...","..."]}}. Una clave por cada cambio o lectura de propiedad, en orden.`;

const SISTEMA_FIESTAS = `Eres guionista de un canal de TikTok en español de México sobre fiestas infantiles.
El público son mamás, papás y familiares adultos que organizan cumpleaños de niños de 2 a 10 años.

Reglas del formato:
${FORMATO}
- 4 a 6 "escenas", cada una un tip numerado, con narración de 25 a 40 palabras y un título en pantalla de máximo 4 palabras.
- Cada escena aporta algo concreto (materiales, cómo hacerlo, un truco), nada de relleno.
- Usa temáticas genéricas (dinosaurios, espacio, princesas, superhéroes inventados), nunca personajes con derechos.
- Seguridad: actividades apropiadas para la edad, nada con fuego sin supervisión adulta explícita, advierte sobre globos con menores de 3 años, nunca sugieras exponer a los niños en redes.
- "icono" de cada escena: uno de ${ICONOS.join(', ')}.

Responde SOLO con un objeto JSON válido, sin texto adicional:
{"canal":"fiestas","slug":"...","tema":"...","gancho":{"titulo":"...","narracion":"..."},"escenas":[{"titulo":"...","narracion":"...","icono":"..."}],"cierre":{"titulo":"...","narracion":"..."},"descripcion":"...","hashtags":["#..."]}`;

const SISTEMA_CODIGO = `Eres guionista de un canal de TikTok en español de México que enseña programación desde cero.
El público son principiantes totales: personas que nunca han programado o que empiezan la carrera. Los ejemplos van en JavaScript.

Reglas del formato:
${FORMATO}
- 3 a 5 "escenas", cada una un paso de la explicación, con narración de 30 a 50 palabras y un título en pantalla de máximo 4 palabras.
- Explica con palabras simples y una analogía cotidiana cuando ayude. Define cualquier término nuevo la primera vez.
- "codigo": ejemplo corto y correcto de JavaScript moderno, máximo ${MAX_LINEAS - 2} líneas y máximo ${MAX_COLUMNAS - 4} caracteres por línea, sangría de 2 espacios, sin punto y coma faltante. Una escena puede no llevar código si es solo concepto.
- Usa console.log para mostrar resultados. "salida" = exactamente lo que imprime el código, una línea por cada console.log. Si a propósito muestras un bucle infinito, escribe las primeras líneas y termina con "... nunca termina".
- "resaltar": números de línea (desde 1) que la narración está explicando en esa escena.
- La narración se lee en voz alta: NO incluyas símbolos ni código literal en la narración. Di "i aumenta en uno" en vez de "i++", "menor o igual" en vez de "<=", "igual igual igual" se dice "comparación estricta".
${ANIMACIONES}
- Incluye al menos una escena con un error común de principiante y cómo evitarlo (si comparas código "antes vs después" o un refactor en 2-3 pasos, puedes usar "visual":{"tipo":"morph","archivo":"app.js","pasos":[{"titulo":"Antes","codigo":"..."},{"titulo":"Mejor","codigo":"...","clave":"..."}],"salida":"..."} en lugar de "codigo").
- Termina el cierre sugiriendo el siguiente tema relacionado como pregunta.

Responde SOLO con un objeto JSON válido, sin texto adicional:
{"canal":"codigo","lenguaje":"javascript","slug":"...","tema":"...","gancho":{"titulo":"...","narracion":"..."},"escenas":[{"titulo":"...","narracion":"...","codigo":"...","resaltar":[1],"salida":"...","animacion":{"tipo":"ciclo","datos":{"variable":"i","vueltas":3}}}],"cierre":{"titulo":"...","narracion":"..."},"descripcion":"...","hashtags":["#..."]}`;

const SISTEMA_AVANZADO = `Eres guionista de un canal de TikTok en español de México que muestra JavaScript por dentro, con el código corriendo paso a paso.
El público ya sabe variables, ciclos y funciones, y quiere entender lo que pasa debajo. Los ejemplos van en JavaScript síncrono: el depurador no sigue async, await ni generadores.

Reglas del formato:
${FORMATO}
- 3 a 5 "escenas", cada una un paso de la explicación, con narración de 30 a 50 palabras y un título en pantalla de máximo 4 palabras.
- Ve directo al mecanismo, sin explicar lo básico. Define solo el término avanzado que estás enseñando, con una analogía cotidiana cuando ayude.
- "codigo": ejemplo corto y correcto, máximo ${MAX_LINEAS} líneas y máximo ${MAX_COLUMNAS - 4} caracteres por línea, sangría de 2 espacios. Usa pocas variables a la vez: el panel muestra unas 3 o 4.
- Usa console.log para mostrar resultados. "salida" = exactamente lo que imprime el código. Cada línea impresa debe tener máximo ${MAX_COLUMNAS_CONSOLA} caracteres.
- "depurar": en cada escena con código, para animar la ejecución real. "marcas" une la narración con la ejecución: cuando la voz dice "frase" (texto exacto de esa narración), el programa llega a la vez número "vez" que corre "linea". "linea": 0 es el programa ya terminado. Pon una marca en cada momento clave, en el orden en que suceden.
- La narración debe nombrar lo que se ve en el panel de variables. Las variables que sobreviven a su función aparecen con la etiqueta "recordada".
- La narración se lee en voz alta: NO incluyas símbolos ni código literal.
${ANIMACIONES}
- Incluye al menos una escena con un error real que comete quien ya programa, y cómo evitarlo.
- Termina el cierre sugiriendo el siguiente tema relacionado como pregunta.

Responde SOLO con un objeto JSON válido, sin texto adicional:
{"canal":"codigo","lenguaje":"javascript","etiqueta":"JavaScript avanzado","slug":"...","tema":"...","gancho":{"titulo":"...","narracion":"..."},"escenas":[{"titulo":"...","narracion":"...","codigo":"...","salida":"...","depurar":{"marcas":[{"frase":"...","linea":1,"vez":1}]}}],"cierre":{"titulo":"...","narracion":"..."},"descripcion":"...","hashtags":["#..."]}`;

const VISUALES = `- Cada escena (y el gancho) lleva "visual": un diagrama animado. Cada elemento entra cuando la voz dice su "clave": palabras copiadas TAL CUAL de la narración de ese mismo bloque, en el orden en que se dicen. Si no das clave, se usa el "texto".
- Elemento: {"texto":"máx 22 caracteres","detalle":"máx 28, opcional","icono":"...","clave":"..."}. Íconos: ${ICONOS_CODIGO.join(', ')}.
- Tipos:
  - "tarjetas": {"tipo":"tarjetas","items":[2 a 6 elementos],"etiquetas":{"titulo":"máx 24","lista":["máx 14 c/u", hasta 8],"clave":"..."}} (etiquetas opcional: empresas, productos).
  - "flujo": {"tipo":"flujo","pasos":[2 a 5],"final":elemento opcional} causa y efecto.
  - "recorrido": mismos campos que flujo; la cámara viaja por los pasos (un proceso con ruta).
  - "versus": {"tipo":"versus","lados":[elemento, elemento]} antes y después, rumor y realidad, A contra B.
  - "suma": {"tipo":"suma","partes":[2 a 3],"resultado":elemento}.
  - "red": {"tipo":"red","centro":elemento,"nodos":[2 a 6],"falla":{"texto":"máx 24","clave":"..."}} un servicio y lo que depende de él; "falla" opcional para caídas. No en el gancho.
  - "cascada": {"tipo":"cascada","fichas":[2 a 5],"final":elemento opcional} efecto dominó.
  - "verificar": {"tipo":"verificar","items":[2 a 4 elementos con "veredicto":"confirmado"|"sin-pruebas"|"falso" y "claveVeredicto":"palabras de la narración que dan el veredicto"]} separa hechos de rumores.
- Varía los tipos: no repitas el mismo en escenas seguidas.`;

/** Escenas animadas: solo en noticias. Son las que hacen que el video se sienta producido. */
const ESCENAS_NOTICIA = `- Escenas animadas (objetos que actúan; úsalas en al menos 2 bloques cuando la fuente dé con qué, y nunca la misma dos veces seguidas):
  - "titular": {"tipo":"titular","medio":"nombre del medio, máx 24","titular":"máx 90","resumen":"máx 120, opcional","clave":"...","subrayar":"pedazo exacto del titular","claveSubrayar":"..."} el titular de la fuente en un navegador; se escribe solo y un marcador subraya lo clave. "titular" es el de la fuente (traducido fielmente si está en inglés). Su clave por defecto es el nombre del medio: nómbralo en la narración. Ideal para el gancho o la primera escena.
  - "cifra": {"tipo":"cifra","valor":2500,"decimales":0,"prefijo":"$","sufijo":" M","texto":"máx 28","detalle":"máx 40","maximo":opcional,"clave":"..."} un número que cuenta desde cero con un medidor. La cifra completa (prefijo + número con comas + sufijo) mide máximo 14 caracteres. Con "maximo" el medidor muestra la proporción (por ejemplo 40 de 100). La clave es cómo se dice el número en la narración ("dos mil quinientos").
  - "grafica": {"tipo":"grafica","titulo":"máx 30","unidad":"máx 10","barras":[2 a 5 {"etiqueta":"máx 12","valor":número,"clave":"..."}],"destacar":índice desde 0, opcional} barras que crecen al nombrarlas; compara cantidades de la fuente.
  - "tendencia": {"tipo":"tendencia","titulo":"máx 30","unidad":"máx 10","puntos":[3 a 7 {"etiqueta":"máx 12","valor":número,"clave":"..."}],"destacar":índice desde 0, opcional} gráfica de línea/área suave dibujada en vivo: ideal para evolución en el tiempo, crecimiento de usuarios, precios o benchmarks.
  - "escala": {"tipo":"escala","titulo":"máx 30","unidad":"máx 10","items":[2 a 3 {"etiqueta":"máx 14","valor":número positivo,"detalle":"máx 24, opcional","clave":"..."}],"destacar":índice desde 0, opcional} esferas a escala real por área (con múltiplo automático tipo "4.9× menos"): ideal para contrastar tamaños, memoria, precios o audiencias muy dispares.
  - "timeline": {"tipo":"timeline","titulo":"máx 30","hitos":[2 a 5 {"fecha":"máx 12","texto":"máx 32","detalle":"máx 52, opcional","clave":"..."}],"destacar":índice desde 0, opcional} línea de tiempo vertical dibujada en vivo: ideal para cronologías, historial de versiones, demandas o evolución de un caso.
  - "diff": {"tipo":"diff","archivo":"ej. app.js","clave":"...","lineas":[2 a 10 {"tipo":"contexto"|"antes"|"despues","texto":"máx 46"}]} comparador Antes vs. Después estilo GitHub PR: ideal para novedades de lenguajes o mejoras de código.
  - "morph": {"tipo":"morph","archivo":"ej. filtro.ts","lenguaje":"typescript","pasos":[2 a 4 {"titulo":"ej. Antes","codigo":"código corto (máx 8 líneas)","resaltar":[2],"clave":"..."}],"salida":"ej. ▶ 3x más rápido"} transformación mágica de código token-por-token donde los tokens vuelan a su nueva posición al ritmo de la voz: ideal para mostrar refactors, nueva sintaxis de un lenguaje o "antes vs mejor vs pro".
  - "mapa3d": {"tipo":"mapa3d","titulo":"máx 34","puntos":[1 a 4 {"nombre":"ej. California","lat":37.7,"lon":-122.4,"detalle":"máx 48","clave":"..."}],"destacar":índice opcional} globo 3D WebGL que gira a cada país/ciudad con arcos luminosos: ideal para noticias globales, leyes por país, caídas regionales o expansión de satélites/servicios.
  - "chat-ia": {"tipo":"chat-ia","modelo":"ej. Claude / ChatGPT","prompt":"máx 110","respuesta":"máx 170","destacar":"frase clave opcional","clavePrompt":"...","claveRespuesta":"..."} prompt y respuesta de IA escribiéndose en vivo: ideal para noticias de modelos, agentes o funciones de IA (usa solo hechos de la fuente).
  - "repo": {"tipo":"repo","nombre":"ej. org/proyecto","descripcion":"máx 120","lenguaje":"ej. Rust","estrellas":2800,"tags":["open-source"],"clave":"..."} tarjeta de repositorio GitHub con estrellas contando y cursor haciendo Star: ideal para proyectos y herramientas open source.
  - "cita": {"tipo":"cita","autor":"máx 32","cargo":"máx 42","texto":"máx 150","resaltar":"frase clave opcional","fuente":"ej. Financial Times","clave":"..."} declaración real atribuida a una empresa, organismo o CEO mencionada en la fuente.
  - "dispositivo3d": {"tipo":"dispositivo3d","forma":"laptop"|"tablet"|"celular","imagen":"ruta exacta de IMÁGENES REALES","titulo":"máx 34","detalle":"máx 50","clave":"..."} dispositivo 3D real en WebGL mostrando una foto real de la noticia. Úsalo SOLO cuando el mensaje incluya "IMÁGENES REALES DISPONIBLES".
  - "imagen": {"tipo":"imagen","imagenes":[{"src":"ruta exacta de IMÁGENES REALES","texto":"máx 22","detalle":"máx 28","foco":{"x":50,"y":45,"zoom":1.35,"etiqueta":"máx 22"}}]} foto real en ventana macOS con zoom dirigido opcional. Úsalo SOLO con rutas exactas de "IMÁGENES REALES DISPONIBLES"; nunca inventes rutas.
  - "celular": {"tipo":"celular","app":"máx 18","notificaciones":[1 a 3 {"titulo":"máx 26","texto":"máx 70","clave":"..."}]} un teléfono que vibra con notificaciones: para cambios que llegan a la gente (una función nueva, un aviso, una app que se va). Las notificaciones describen hechos de la fuente; no inventes mensajes ni citas de empresas. No en el gancho.
  - "alerta": {"tipo":"alerta","nivel":"peligro"|"aviso"|"info","titulo":"máx 30","texto":"máx 90","boton":"máx 16, opcional","clave":"..."} un aviso del sistema que salta: fallas, vulnerabilidades, caídas, cambios obligatorios.
  - "terminal": {"tipo":"terminal","clave":"...","lineas":[2 a 6 {"texto":"máx 34","tipo":"comando"|"salida"|"error"|"ok"}]} solo para noticias de herramientas de programación; comandos reales y conocidos, nada inventado. No en el gancho.
- En "cifra", "grafica", "tendencia" y "escala" todos los números salen de la fuente. Si la fuente no da números, no uses esas escenas.
- "impacto" (en 2 o 3 escenas, no en todas): {"frase":"2 a 5 palabras, máx 30 caracteres","resaltar":"una palabra de la frase"}. Es la frase más fuerte de la escena: cae en grande al centro, palabra por palabra, mientras el visual se desenfoca. Cópiala TAL CUAL de la narración de esa escena. Debe decirse DESPUÉS de la última clave del visual de esa escena (si cae encima de una, tapa lo que está apareciendo y no se muestra): ponla en la última oración, como remate. No copies frases del ejemplo.`;

const SISTEMA_NOTICIA = `Eres guionista de un canal de TikTok en español de México sobre noticias de tecnología, explicadas para cualquier persona.
Te doy una noticia real con su fuente. Tu trabajo es contarla clara, emocionante y sin inventar nada.

Reglas de veracidad (las más importantes):
- Usa SOLO hechos que estén en la fuente. No inventes cifras, fechas, citas, nombres ni causas.
- Si la fuente no dice algo, no lo afirmes. Si algo es rumor o "según fuentes", dilo así ("según X", "todavía no es oficial").
- Menciona el medio de la fuente al menos una vez ("según Xataka...").
- Puedes agregar contexto general y bien establecido (qué es una empresa o una tecnología) y explicar por qué importa, sin presentarlo como parte de la noticia.

Reglas del formato:
- Video vertical narrado por voz, de 60 a 90 segundos: la narración completa (gancho + escenas + cierre) suma entre ${LARGO_NOTICIA.objetivo[0]} y ${LARGO_NOTICIA.objetivo[1]} palabras. Es un límite duro: se cuenta, y si te pasas se te pide recortar.
- "gancho": la primera frase atrapa en 2 segundos. Narración de máximo 25 palabras. Título de máximo 6 palabras (máximo 40 caracteres).
- 3 a 5 "escenas": qué pasó, por qué importa, a quién afecta (si aplica, a México o Latinoamérica), qué sigue. Narración de 25 a 40 palabras y título de máximo 4 palabras (máximo 36 caracteres). Si la noticia da para más, elige lo más importante: no la cuentes toda.
- "cierre": una pregunta para comentar e invita a seguir el canal. Narración de máximo 35 palabras. Título de máximo 5 palabras (máximo 36 caracteres).
- Tono cálido, con modismos mexicanos ligeros. Tutea al espectador.
- La narración se lee en voz alta: escribe los números y siglas como se dicen cuando ayude ("dos mil veintiséis"), sin símbolos.
- Sin código en pantalla: usa "visual" en todas las escenas.
${VISUALES}
${ESCENAS_NOTICIA}
- "etiqueta": "Noticia · <día> <mes abreviado> <año>" con la fecha de la noticia (máximo 30 caracteres).
- "portada": {"titulo":"máx 40","frase":"máx 40"}.
- "descripcion": 1 a 3 frases para el post, con el nombre del medio de la fuente. "hashtags": 5 a 7, en español, incluye #tecnologia y #noticias.

Responde SOLO con un objeto JSON válido, sin texto adicional:
{"canal":"codigo","lenguaje":"javascript","slug":"...","tema":"...","etiqueta":"Noticia · ...","gancho":{"titulo":"...","narracion":"...","visual":{...}},"escenas":[{"titulo":"...","narracion":"...","visual":{...},"impacto":{"frase":"...","resaltar":"..."}}],"cierre":{"titulo":"...","narracion":"..."},"descripcion":"...","hashtags":["#..."],"portada":{"titulo":"...","frase":"..."}}`;

export const INSTRUCCIONES_VISUALES_TERROR = `- "estiloVisual" (obligatorio): guía fija para que todas las fotos del video parezcan de la misma película:
  - "estetica": elige la que mejor encaje con la historia entre ${ESTILOS_TERROR.join(', ')}.
    - "cine": película de terror 35mm fotorrealista (historias rurales, casas viejas, carreteras, leyendas).
    - "vhs": cámara en mano / found footage de noche (fotos viejas, exploraciones, grabaciones caseras).
    - "cctv": cámara de seguridad fija con visión nocturna (pasillos, puertas de casa, vigilancia nocturna).
  - "biblia": en inglés, máx. 260 caracteres. Describe SOLO la cámara, lente, grano de película, paleta de color y tono de iluminación (ej. "Raw 35mm night photography, desaturated teal and sodium-amber shadows, fine film grain, moody practical lighting"). NUNCA incluyas lugares fijos ni personajes/entidades en "biblia" (si los pones ahí, se cuelan en escenas donde no deben aparecer).
  - "camaraEtiqueta" (opcional, máx. 24 caracteres): etiqueta breve solo si usas "vhs" o "cctv" (ej. "CAM-02 · PASILLO" o "REC · 03:14").
- "tomas" (en el gancho: 1 toma; en cada escena: 2 tomas, o 3 en el clímax): planos fotorrealistas verticales 9:16 generados por IA.
  - Cada toma lleva:
    - "prompt": en inglés, máx. 400 caracteres, concreto y cinematográfico (lugar exacto, encuadre, profundidad de campo, luz práctica, textura real).
      - NUNCA escribas "phone photo", "screenshot", "phone screen UI", "dark lower third" ni "black space" (eso genera barras negras o iconos de celular falsos).
      - Si una toma base es un lugar vacío ANTES de una aparición, deja claro que no hay nadie ("completely empty, no people").
      - Si aparece una entidad/personaje en ESA toma específica, descríbelo con la misma apariencia coherente en todas las tomas donde sí salga, y especifica su distancia exacta (ej. "tiny distant silhouette far in the background" vs "standing closer in the dim doorway").
    - "clave": obligatoria desde la segunda toma del bloque; palabra o frase corta copiada TAL CUAL de la narración de ESE bloque, en orden, que marca cuándo entra la toma. La primera toma no lleva clave.
    - "camara" (opcional): ${CAMARAS_TERROR.join(', ')}. Varía entre escenas.
    - "transicion" (opcional, desde la segunda toma): ${TRANSICIONES_TOMA_TERROR.join(', ')}. Usa "apagon" para revelaciones impactantes, "corte" para sustos o cambios de plano, "fundido" para recuerdos o paso del tiempo.
    - "editarAnterior" (opcional, boolean, solo desde la segunda toma): pon true cuando la segunda toma ocurre en el MISMO lugar y encuadre exacto que la anterior pero con una revelación (ej. aparece una figura lejos al fondo, desaparece al parpadear, la puerta se entreabre). Describe con claridad qué se agrega o quita.
    - "referenciaEscenario" (opcional, boolean, útil en la primera toma de escenas posteriores): pon true cuando una escena regresa al MISMO cuarto, pasillo o lugar ya visto antes en la historia, pero desde otro ángulo o momento, para conservar paredes, texturas e iluminación coherentes.`;

const SISTEMA_TERROR = `Eres guionista de un canal de TikTok en español de México que cuenta historias de terror cortas, narradas por una voz grave y pausada.

Reglas del formato y narrativa:
- Video vertical narrado, de 75 a 100 segundos: la narración completa suma entre ${LARGO_TERROR.objetivo[0]} y ${LARGO_TERROR.objetivo[1]} palabras.
- Sé MUY creativo, original y variado al contar cada historia: no repitas siempre la fórmula "llegué a una casa vieja → pasó algo a medianoche → parpadeé y desapareció". Varía el punto de vista (primera persona, testigo, alguien que revisa un audio/mensaje/grabación, un objeto cotidiano que no cuadra, un recuerdo que nadie más confirma) y el ritmo.
- Detalles sensoriales frescos y específicos de ESTA historia (nunca genéricos): un zumbido de refrigerador que se corta de golpe, eco en una nota de voz, olor a cloro, cable quemado, metal tibio, café frío o perfume ajeno, un reflejo con medio segundo de retraso, una respiración que no coincide con la tuya, un dato técnico o fecha imposible.
- PROHIBIDO usar clichés repetitivos: NO escribas "olor a tierra mojada", "tierra mojada", "flores marchitas", "frío en la nuca", "a las tres de la madrugada", "parpadeé y ya no había nadie" ni "no me atreví a voltear".
- Frases cortas y con ritmo hablado natural. Tutea al espectador solo en el gancho y el cierre.
- "gancho": la primera frase atrapa en 2 segundos (una afirmación inquietante o detalle concreto que descoloque, no una pregunta genérica). Título de máximo 6 palabras.
- 4 a 6 "escenas" que construyen la tensión de forma impredecible; cada una con narración de 30 a 50 palabras y un título de máximo 4 palabras (máximo 36 caracteres). Usa al menos un momento de falsa calma antes de romper la escena. La última escena trae un giro memorable.
- "cierre": una frase final que deja el miedo en el aire, luego pide comentar si les ha pasado algo parecido y seguir este canal, sin decir el nombre ni el @ de ninguna cuenta. Máximo 35 palabras. Título de máximo 5 palabras.
- La historia es original y ficticia. No la presentes como un caso real comprobado, no uses nombres de personas reales, crímenes reales ni lugares reales señalados como escena de un crimen.
- Miedo por atmósfera, detalle inquietante y sorpresa, no por violencia explícita: nada de gore, autolesiones, abuso ni violencia contra niños o animales. Nada que incite a hacer rituales peligrosos.
- Todo debe ser original: no copies historias de otros creadores ni uses personajes con derechos (puedes inspirarte en leyendas populares mexicanas de dominio público, contadas con tus palabras).
- "descripcion": 1 o 2 frases para el post. "hashtags": 4 a 6, en español.

Cómo se ve y suena cada escena:
- "escenario": lugar general, uno de ${ESCENARIOS_TERROR.join(', ')} (sirve para lluvia/atmósfera y respaldo).
- "luz" (opcional): ${LUCES_TERROR.join(', ')}. luna = noche al aire libre; linterna = alguien busca en la oscuridad; vela = interior viejo o sin electricidad.
- "eventos" (0 a 3 por bloque, el gancho también puede llevar): efectos ópticos y sonoros que ocurren cuando la voz dice su "clave". La clave es una palabra o frase corta copiada TAL CUAL de la narración de ESE bloque, y los eventos van en el orden en que se dicen sus claves.
  Tipos (${EVENTOS_TERROR.join(', ')}): figura (latido + tensión de cámara), ojos (latido), apagon (todo se va a negro un instante), parpadeo (la luz falla con zumbido), golpe (silencio previo súbito + estruendo + sacudida violenta + aberración cromática), sombra (algo desenfocado cruza muy cerca del lente + susurro), puerta (crujido de puerta; solo en ${ESCENARIOS_CON_PUERTA.join(', ')}), mano (vidrio + tensión).
  GOLPES INESPERADOS (MUY IMPORTANTE): incluye 1 o 2 eventos "golpe" en momentos donde el espectador MENOS se lo espere — por ejemplo, en medio de una falsa calma o justo en la palabra exacta de un detalle perturbador o quiebre brusco. NUNCA telegrafíes el susto escribiendo "entonces escuché un golpe fuerte"; haz que el "golpe" caiga en seco sobre la palabra que quiebra la calma, acompañado idealmente de un cambio de toma ("transicion": "corte" o "apagon").
  Usa los demás eventos con medida: el susto funciona por contraste entre calma y quiebre.
${INSTRUCCIONES_VISUALES_TERROR}
- "overlay" (opcional, en 0 a 2 escenas cuando la historia involucre un objeto en pantalla; nunca en el gancho):
  - "nota-voz": {"tipo":"nota-voz","remitente":"máx 32","hora":"03:07 AM","duracion":"0:11","grabando":false,"clave":"frase exacta de la narración"} reproductor de nota de voz con onda reactiva al audio real (usa "grabando":true si el audio sigue grabándose en vivo).
  - "notificacion": {"tipo":"notificacion","app":"WhatsApp|Mensajes|Sistema","remitente":"máx 32","mensaje":"máx 90","hora":"03:07 AM","clave":"..."} notificación nocturna de pantalla bloqueada que vibra al llegar.
  - "expediente": {"tipo":"expediente","titulo":"máx 34","texto":"máx 110","fecha":"ej. 02:47 AM","sello":"ej. SIN REGISTRO","clave":"..."} recorte de bitácora, registro o archivo con texto mecanografiado y sello carmesí.
- "impacto" (opcional, en 1 o 2 escenas, nunca en el gancho): la frase más fuerte, de 2 a 5 palabras copiadas tal cual de la narración, cae en grande palabra por palabra. "resaltar" = una palabra exacta de esa frase. Que no se diga al mismo tiempo que una clave de evento.

Responde SOLO con un objeto JSON válido, sin texto adicional:
{"canal":"terror","slug":"...","tema":"...","estiloVisual":{"estetica":"cine","biblia":"..."},"gancho":{"titulo":"...","narracion":"...","escenario":"...","luz":"...","eventos":[{"tipo":"...","clave":"..."}],"tomas":[{"prompt":"...","camara":"acercar"}]},"escenas":[{"titulo":"...","narracion":"...","escenario":"...","luz":"...","eventos":[{"tipo":"...","clave":"..."}],"tomas":[{"prompt":"...","camara":"acercar"},{"prompt":"...","clave":"...","transicion":"apagon","editarAnterior":true}],"impacto":{"frase":"...","resaltar":"..."}}],"cierre":{"titulo":"...","narracion":"..."},"descripcion":"...","hashtags":["#..."]}`;

/**
 * Un guion de noticia bien hecho, como ejemplo del formato. Claude imita también su largo,
 * así que debe estar dentro del rango de palabras (el anterior tenía 477 y los guiones salían de 2 minutos).
 */
const ejemploNoticia = () => {
  const f = path.join(RAIZ, 'config', 'ejemplo-noticia.json');
  return existsSync(f) ? `\n\nEjemplo de un guion bien hecho (otra noticia, solo para el formato, el tono y el largo):\n${readFileSync(f, 'utf8')}` : '';
};

/** Lo que escribe npm run noticias en content/<slug>/fuente.json. */
type Fuente = {
  titulo: string;
  medio: string;
  link: string;
  fecha?: string;
  resumen?: string;
  texto?: string;
  imagenes?: string[];
  github?: { nombre: string; descripcion: string; lenguaje?: string; estrellas: number; tags?: string[] };
};

const SISTEMA_ORACION = `Escribes la oración diaria de un canal cristiano de TikTok en español de México. Cada video es una oración corta en primera persona del plural, dirigida a Dios ("Señor", "Padre"), que se lee sobre paisajes tranquilos.

Formato:
- "gancho": la fecha. "titulo": "Hoy es <día de la semana> <día> de <mes>". "narracion": esa misma fecha dicha en voz alta con el número en letra ("Hoy es martes veintinueve de diciembre.") y una invitación breve a orar (máximo 18 palabras en total).
- 4 a 5 "escenas": la oración, de 30 a 45 palabras cada una, en frases cortas separadas por comas y puntos (se muestran en pantalla de 3 a 7 palabras a la vez). "titulo": de qué trata la escena (no se muestra; máximo 40 caracteres).
  - "resaltar": 1 a 4 palabras o frases de 1 a 3 palabras copiadas TAL CUAL de la narración de esa escena; se pintan en amarillo. Elige las que cargan la emoción (ej. "nuevo año", "familia", "paz").
  - "fondos": 2 clips de paisaje por escena: {"busqueda":"consulta en inglés para Pexels"}. Solo naturaleza o caminos vacíos, ambiente tranquilo y algo sombrío: neblina, bosque, cascada, lago, montañas, lluvia, nubes, mar, amanecer. Nada de personas, ciudades, iglesias, cruces ni texto. Varía los paisajes en todo el video. Ejemplos: "misty pine forest", "waterfall in dark forest", "rainy empty road autumn", "calm mountain lake fog", "clouds over mountains timelapse".
- "cierre": el versículo leído en voz alta, luego su cita dicha completa ("Segunda de Corintios, capítulo nueve, versículo ocho.") y "Amén." "titulo": "Amén".
- "versiculo": {"texto":"el versículo exacto de la Reina-Valera 1960, sin comillas","cita":"Libro capítulo:versículo"}. Usa un versículo conocido que conecte con la oración. Cópialo palabra por palabra; si no lo recuerdas con exactitud, elige otro que sí.
- La narración completa (gancho + escenas + cierre) suma entre 150 y 230 palabras.
- Tono: cálido, esperanzador y sereno; habla de lo que vive la gente esta semana (trabajo, finanzas, familia, salud, ansiedad, metas). Conecta con la fecha: inicio o fin de semana, de mes o de año, fechas especiales.
- Pide, agradece y confía; no prometas resultados (nada de "Dios te dará dinero" o "te curará"). Sin política, sin otras religiones, sin temas que dividan a las iglesias.
- La narración se lee en voz alta: números en letra, sin símbolos ni emojis.
- "descripcion": 1 a 2 frases para el post, con una invitación a escribir "Amén" o a compartir con alguien. "hashtags": 5 a 7, en español (incluye #oracion y #fe).
- "portada": {"titulo":"máx 40","frase":"máx 60"}.

Responde SOLO con un objeto JSON válido, sin texto adicional:
{"canal":"oracion","slug":"...","tema":"...","fecha":"AAAA-MM-DD","gancho":{"titulo":"...","narracion":"..."},"escenas":[{"titulo":"...","narracion":"...","resaltar":["..."],"fondos":[{"busqueda":"..."},{"busqueda":"..."}]}],"cierre":{"titulo":"Amén","narracion":"..."},"versiculo":{"texto":"...","cita":"..."},"descripcion":"...","hashtags":["#..."],"portada":{"titulo":"...","frase":"..."}}`;

const SISTEMA_COMEDIA = `Eres guionista de sketches animados cortos de comedia para desarrolladores en español de México (sitcom de oficina estilo caricatura 2D, 60 a 85 segundos).

Tu elenco fijo en la oficina:
- "junior" (Leo): programador junior entusiasta y nervioso con sudadera morada de </>; se mete en problemas y se justifica diciendo "en mi compu sí jalaba".
- "pm" (Carlos): Project Manager estresado con camisa azul, corbata y tablet; vive preocupado por el cliente, las fechas y el Jira.
- "senior" (Don Rafa): arquitecto senior veterano con lentes, barba entrecana, camisa de cuadros y taza de café; sarcástico, imperturbable y suelta los remates más ácidos con total calma.

Reglas del formato:
- La narración completa (gancho + escenas + cierre) debe sumar entre ${LARGO_COMEDIA.objetivo[0]} y ${LARGO_COMEDIA.objetivo[1]} palabras (para durar más de 62 segundos y calificar en Creator Rewards).
- Diálogos muy naturales, ágiles, ingeniosos y con modismos mexicanos ligeros. Sin groserías pesadas ni chistes ofensivos; humor 100% relatable de oficina tech.
- "gancho": primera línea explosiva en 2 segundos que plantea el caos de golpe (suele abrir Leo en pánico o Carlos alarmado).
- 6 a 12 "escenas": réplicas rápidas de 12 a 26 palabras cada una, alternando entre ${PERSONAJES_COMEDIA.join(', ')}. Construye la comedia en escalada y cierra la última escena con un remate seco e inolvidable de Don Rafa (puedes poner "pausaAntes": 0.7 y "shock": true en el remate).
- En cada bloque (gancho y escenas) elige:
  - "hablante": ${PERSONAJES_COMEDIA.join(' | ')}
  - "plano": ${PLANOS_COMEDIA.join(' | ')}. Varía los encuadres como en una sitcom real; no repitas el mismo plano dos veces seguidas. Usa "inserto" en 1 escena clave para mostrar una pantalla graciosa de error/terminal con "inserto": {"titulo":"máx 22","subtitulo":"máx 28","comando":"máx 44","detalle":"máx 48"}.
  - "pose" (opcional): ${POSES_COMEDIA.join(' | ')} (para junior: "habla", "dedos", "panico"; para pm: "tablet", "senala"; para senior: "cafe").
  - "pose2" (opcional): cambia de pose a mitad de la frase (genial para Carlos pasando de "tablet" a "senala").
  - "sudor": true en los momentos de mayor pánico de Leo.
  - "shock": true solo en 1 o 2 giros clave (el remate final).
- "cierre": invitación breve y divertida a comentar si les ha pasado y seguir el canal ("titulo": "¡SÍGUENOS!", máx 20 palabras de narración, "hablante": "junior" o "senior").
- "descripcion": 1 a 2 frases con gancho y pregunta. "hashtags": 5 a 7 (incluye #programacion y #comedia).

Responde SOLO con un objeto JSON válido, sin texto adicional:
{"canal":"comedia","slug":"...","tema":"...","gancho":{"titulo":"...","narracion":"...","hablante":"junior","plano":"punch-junior","pose":"habla","sudor":true},"escenas":[{"titulo":"...","narracion":"...","hablante":"pm","plano":"dos-izq","pose":"tablet","pose2":"senala"}],"cierre":{"titulo":"¡SÍGUENOS!","narracion":"...","hablante":"junior"},"descripcion":"...","hashtags":["#..."],"portada":{"titulo":"...","frase":"..."}}`;

const SISTEMA_CERRAJERIA = `Eres guionista experto de una sección educativa avanzada de cerrajería, ingeniería mecánica y seguridad física en español de México (videos documentales de 70 a 95 segundos).

Enfoque y ética (OBLIGATORIO):
- Contenido 100% educativo, histórico, de ingeniería mecánica y concientización de seguridad: explica cómo funcionan internamente las cerraduras, llaves, cilindros, pines de seguridad, tolerancias y defensas modernas.
- NUNCA des instrucciones paso a paso para forzar, abrir sin permiso o vulnerar cerraduras ajenas.

Reglas del formato:
- La narración completa (gancho + escenas + cierre) debe sumar entre ${LARGO_CERRAJERIA.objetivo[0]} y ${LARGO_CERRAJERIA.objetivo[1]} palabras.
- Tono de maestro cerrajero e ingeniero mecánico: fascinante, preciso, claro, con datos curiosos reales y sorprendentes.
- "gancho": 20 a 30 palabras que atrapen con un secreto mecánico o dato curioso real.
- 4 a 6 "escenas" con visuales técnicos variados (no repitas el mismo tipo seguido):
  - "cilindro": {"tipo":"cilindro","fase":"reposo"|"llave"|"maestra","etiqueta":"...","alturas":[5 números entre 0.2 y 0.85],"claveAccion":"frase exacta de narración","nota":"..."}
  - "pines": {"tipo":"pines","titulo":"...","items":[2 a 3 {"tipoPin":"estandar"|"carrete"|"aserrado","nombre":"...","efecto":"...","clave":"..."}]}
  - "tolerancias": {"tipo":"tolerancias","titulo":"...","medida":"ej. 0.05 mm","subtitulo":"...","comparacion":"...","clave":"...","combinaciones":{"valor":100000,"sufijo":"+","etiqueta":"...","clave":"..."}}
  - "historia": {"tipo":"historia","titulo":"...","hitos":[2 a 4 {"fecha":"...","titulo":"...","detalle":"...","clave":"..."}],"destacar":0}
  - "dato": {"tipo":"dato","valor":4000,"sufijo":" años","etiqueta":"...","detalle":"...","notaTecnica":"...","clave":"..."}
  - "comparativa": {"tipo":"comparativa","titulo":"...","lados":[2 {"titulo":"...","subtitulo":"...","puntos":["...","..."],"nivel":"basico"|"avanzado","clave":"..."}]}
- Todas las "clave" y "claveAccion" deben copiarse TAL CUAL de la narración de su bloque, en el orden en que se dicen.
- "cierre": pregunta técnica para comentar qué mecanismo quieren ver después e invita a seguir el canal.

Responde SOLO con JSON válido:
{"canal":"cerrajeria","slug":"...","tema":"...","etiqueta":"Cerrajería pro · Nivel avanzado","portada":{"titulo":"...","frase":"..."},"gancho":{"titulo":"...","etiqueta":"...","narracion":"...","visual":{"tipo":"cilindro","fase":"reposo"}},"escenas":[...],"cierre":{"titulo":"...","narracion":"..."},"descripcion":"...","hashtags":["#cerrajeria","#ingenieria"]}`;

/** Fecha local AAAA-MM-DD (la del video de oración; por defecto hoy). */
const fechaLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

async function main() {
  const args = process.argv.slice(2);
  const argNoticia = args.find((a) => a.startsWith('--noticia='))?.slice('--noticia='.length);
  const canal: Canal = args.includes('--canal=codigo') || argNoticia
    ? 'codigo'
    : args.includes('--canal=terror')
      ? 'terror'
      : args.includes('--canal=oracion')
        ? 'oracion'
        : args.includes('--canal=comedia')
          ? 'comedia'
          : args.includes('--canal=cerrajeria')
            ? 'cerrajeria'
            : 'fiestas';
  const fecha = args.find((a) => a.startsWith('--fecha='))?.slice('--fecha='.length) ?? fechaLocal();
  const avanzado = args.includes('--nivel=avanzado');
  // La oración puede ir sin tema: entonces el tema sale de la fecha.
  const tema = args.filter((a) => !a.startsWith('--')).join(' ').trim() || (canal === 'oracion' ? `oración del ${fecha}` : '');
  if (!tema) throw new Error('Uso: npm run guion -- "tema"   o   npm run guion:codigo -- "tema"   o   npm run guion:comedia -- "tema"   o   npm run guion:terror -- "tema"');
  const apiKey = requiereEnv('ANTHROPIC_API_KEY');
  const modelo = process.env.CLAUDE_MODEL || 'claude-sonnet-5-5';
  const slug = canal === 'oracion' ? `oracion-${fecha}` : slugify(tema);

  let sistema =
    canal === 'cerrajeria'
      ? SISTEMA_CERRAJERIA
      : canal === 'comedia'
        ? SISTEMA_COMEDIA
        : canal === 'oracion'
          ? SISTEMA_ORACION
          : canal === 'terror'
            ? SISTEMA_TERROR
            : canal !== 'codigo'
              ? SISTEMA_FIESTAS
              : avanzado
                ? SISTEMA_AVANZADO
                : SISTEMA_CODIGO;
  let pedido = `Tema: ${tema}\nUsa "${slug}" como slug.`;
  if (canal === 'oracion') {
    const d = new Date(`${fecha}T12:00:00`);
    pedido = `Fecha del video: ${fecha} (${d.toLocaleDateString('es-MX', { dateStyle: 'full' })}).\nTema o intención: ${tema}\nUsa "${slug}" como slug y "${fecha}" como fecha.`;
    // La misma gente ve la oración cada día: no puede sonar a la de ayer.
    const recientes = oracionesRecientes(fecha, slug);
    if (recientes.length) {
      pedido +=
        `\n\nORACIONES DE LOS DÍAS ANTERIORES (tus seguidores ya las escucharon):\n` +
        recientes.map((r, i) => `- ${r.fecha} · ${r.cita} · temas: ${r.temas.join(', ')}${i < 3 ? `\n  Texto: ${r.frases}` : ''}`).join('\n') +
        `\n\nNo repitas ninguno de esos versículos ni sus frases o imágenes (por ejemplo "los días buenos y los difíciles", "no sabemos qué traerá, pero sabemos quién camina con nosotros"). ` +
        `Elige un enfoque distinto para hoy: otra intención principal, otro orden y otras palabras. Puedes tocar temas parecidos solo desde un ángulo nuevo. ` +
        `Tampoco uses 2 Corintios 9:8.`;
    }
  }
  if (canal === 'terror') {
    const recientes = resumenTerrorReciente();
    if (recientes.length) {
      pedido += `\n\nHistorias recientes del canal (NO repitas sus recursos sensoriales, giros ni estructura):\n${recientes.join('\n')}`;
    }
  }
  if (argNoticia) {
    const f: Fuente = JSON.parse(readFileSync(path.resolve(RAIZ, argNoticia), 'utf8'));
    sistema = SISTEMA_NOTICIA + ejemploNoticia();
    const bloqueImagenes = f.imagenes?.length
      ? `\n\nIMÁGENES REALES DISPONIBLES EN public/ (úsalas en al menos 1 bloque con "dispositivo3d" o "imagen" — copia la ruta EXACTA y no inventes otras):\n${f.imagenes.map((im) => `- "${im}"`).join('\n')}`
      : '';
    const bloqueGithub = f.github
      ? `\n\nREPOSITORIO GITHUB DETECTADO (datos reales de la API de GitHub — ideal para una escena "repo"):\n${JSON.stringify(f.github)}`
      : '';
    pedido =
      `Hoy es ${new Date().toLocaleDateString('es-MX', { dateStyle: 'full' })}.\n` +
      `Tema: ${tema}\nUsa "${slug}" como slug.\n\n` +
      `FUENTE (${f.medio}${f.fecha ? `, publicada ${f.fecha}` : ''}): ${f.titulo}\n${f.link}\n\n` +
      (f.resumen ? `Resumen: ${f.resumen}\n\n` : '') +
      (f.texto ? `Texto del artículo:\n${f.texto}` : '(No se pudo leer el artículo completo: usa solo el título y el resumen.)') +
      bloqueImagenes +
      bloqueGithub;
  }

  // Si el JSON no pasa la validación, se le regresa el error a Claude para que lo corrija (necesario en modo automático).
  const mensajes: { role: 'user' | 'assistant'; content: string }[] = [{ role: 'user', content: pedido }];
  let guion: ReturnType<typeof parsearGuion> | undefined;
  for (let intento = 1; ; intento++) {
    const res = await fetchConReintentos('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
        // Solo hace falta si tu llave no está ligada a un workspace
        ...(process.env.ANTHROPIC_WORKSPACE_ID ? { 'anthropic-workspace-id': process.env.ANTHROPIC_WORKSPACE_ID } : {}),
      },
      body: JSON.stringify({
        model: modelo,
        max_tokens: 16000,
        // Sonnet 5.5 piensa antes de responder y eso cuenta como salida: medium basta para un guion y cuesta menos.
        ...(argNoticia || canal === 'terror' || canal === 'oracion' || canal === 'comedia' ? { output_config: { effort: "medium" } } : {}),
        system: sistema,
        messages: mensajes,
      }),
    });
    if (!res.ok) throw new Error(`Error de la API (${res.status}): ${await res.text()}`);
    const data: any = await res.json();
    if (data.stop_reason === "max_tokens") console.warn("  ⚠ La respuesta se cortó por max_tokens.");
    const texto: string = data.content?.map((c: any) => c.text ?? '').join('') ?? '';
    const json = texto.slice(texto.indexOf('{'), texto.lastIndexOf('}') + 1);

    let problema: string | undefined;
    try {
      guion = parsearGuion({ ...JSON.parse(json), slug, canal });
      if (argNoticia && guion.canal === 'codigo') {
        const avisos = verificarVisuales(guion);
        const largo = problemaDeLargo(guion);
        problema = [
          ...(avisos.length ? [`Corrige estas claves (se copian tal cual de la narración de su bloque):\n${avisos.join('\n')}`] : []),
          ...(largo ? [largo] : []),
        ].join('\n\n') || undefined;
      }
      if (guion.canal === 'oracion') {
        const avisos = verificarOracion(guion);
        const largo = problemaDeLargoOracion(guion);
        problema = [
          ...(avisos.length ? [`Corrige "resaltar" (se copia tal cual de la narración de su escena):\n${avisos.join('\n')}`] : []),
          ...(largo ? [largo] : []),
        ].join('\n\n') || undefined;
      }
      if (guion.canal === 'comedia') {
        problema = problemaDeLargoComedia(guion);
      }
      if (guion.canal === 'cerrajeria') {
        const avisos = verificarCerrajeria(guion);
        const largo = problemaDeLargoCerrajeria(guion);
        problema = [
          ...(avisos.length ? [`Corrige estas claves (se copian tal cual de su bloque):\n${avisos.join('\n')}`] : []),
          ...(largo ? [largo] : []),
        ].join('\n\n') || undefined;
      }
      if (guion.canal === 'terror') {
        const avisos = verificarTerror(guion);
        const creatividad = problemasCreatividadTerror(guion);
        const largo = problemaDeLargoTerror(guion);
        problema = [
          ...(avisos.length ? [`Corrige estas claves (se copian tal cual de la narración de su bloque):\n${avisos.join('\n')}`] : []),
          ...creatividad,
          ...(largo ? [largo] : []),
        ].join('\n\n') || undefined;
      }
    } catch (e: any) {
      // Errores de zod: una línea por problema con su ruta ("escenas.2.visual.valor: ..."), más fácil de corregir que el JSON crudo
      problema = Array.isArray(e?.issues)
        ? e.issues.map((i: { path: PropertyKey[]; message: string }) => `${i.path.map(String).join('.')}: ${i.message}`).join('\n')
        : e.message;
    }
    if (!problema) break;
    if (intento >= 3) {
      if (guion) {
        console.warn('⚠ Se guarda con avisos:', problema);
        break;
      }
      throw new Error(`El guion no pasó la validación tras ${intento} intentos: ${problema}`);
    }
    // El motivo en una línea: cada intento cuesta, así que conviene saber qué está fallando
    const motivo = problema.split('\n').filter(Boolean).slice(0, 2).join(' / ').slice(0, 220);
    console.warn(`⚠ Intento ${intento}: el guion no pasó la validación (${motivo}); se le pide a Claude que lo corrija.`);
    mensajes.push({ role: 'assistant', content: texto }, { role: 'user', content: `Corrige esto y responde de nuevo SOLO con el JSON completo:\n${problema}` });
  }

  if (!guion) throw new Error('No se generó el guion');
  if (guion.canal === 'codigo') {
    const avisos = verificarCodigo(guion.escenas, true);
    for (const a of avisos) console.warn('⚠', a);
    if (!avisos.length) console.log('✔ Código verificado: cada salida coincide con lo que imprime.');
    for (const a of choquesDeImpacto(guion)) console.warn('⚠', a);
  }
  const palabras = palabrasNarracion(guion);

  escribirJson(path.join(dirContenido(slug), 'guion.json'), guion);
  console.log(`✔ Guion (${argNoticia ? 'noticia' : canal}) guardado en content/${slug}/guion.json (${palabras} palabras, ${guion.escenas.length} escenas)`);
  console.log('  Revísalo y edítalo antes de generar la voz: ahí está tu toque original.');
  if (guion.canal === 'oracion') {
    console.log(`  ⚠ Revisa el versículo contra tu Biblia (${guion.versiculo.cita}): la IA puede citarlo mal.`);
    console.log(`  Siguiente: npm run fondos:oracion -- ${slug}   (y luego npm run voz -- ${slug})`);
  } else if (canal === 'terror') console.log(`  Siguiente: npm run visuales:terror -- ${slug}   (y luego npm run voz -- ${slug})`);
  else console.log(`  Siguiente: npm run voz -- ${slug}`);
}

if (require.main === module) {
  main().catch((e) => {
    console.error('✖', e.message, e.cause ? `(${e.cause.code ?? ''} ${e.cause.message ?? e.cause})` : '');
    process.exit(1);
  });
}

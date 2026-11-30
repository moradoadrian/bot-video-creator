/**
 * Genera el guion de un video a partir de un tema.
 * Fiestas: npm run guion -- "ideas de fiesta de dinosaurios"
 * Código:  npm run guion:codigo -- "diferencia entre while y do while"
 * Noticia: npm run guion -- --noticia=content/<slug>/fuente.json "tema"   (lo usa npm run noticias)
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { MAX_COLUMNAS_CONSOLA } from '../src/depurador';
import { MAX_COLUMNAS_CONSOLA_ANIMACION } from '../src/medidas';
import { Canal, ICONOS, ICONOS_CODIGO } from '../src/types';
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
- Incluye al menos una escena con un error común de principiante y cómo evitarlo.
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

const SISTEMA_NOTICIA = `Eres guionista de un canal de TikTok en español de México sobre noticias de tecnología, explicadas para cualquier persona.
Te doy una noticia real con su fuente. Tu trabajo es contarla clara, emocionante y sin inventar nada.

Reglas de veracidad (las más importantes):
- Usa SOLO hechos que estén en la fuente. No inventes cifras, fechas, citas, nombres ni causas.
- Si la fuente no dice algo, no lo afirmes. Si algo es rumor o "según fuentes", dilo así ("según X", "todavía no es oficial").
- Menciona el medio de la fuente al menos una vez ("según Xataka...").
- Puedes agregar contexto general y bien establecido (qué es una empresa o una tecnología) y explicar por qué importa, sin presentarlo como parte de la noticia.

Reglas del formato:
- Video vertical narrado por voz, de 60 a 90 segundos (unas 170 a 240 palabras de narración en total).
- "gancho": la primera frase atrapa en 2 segundos. Título de máximo 6 palabras (máximo 40 caracteres).
- 3 a 6 "escenas": qué pasó, por qué importa, a quién afecta (si aplica, a México o Latinoamérica), qué sigue. Narración de 25 a 50 palabras y título de máximo 4 palabras (máximo 36 caracteres).
- "cierre": una pregunta para comentar e invita a seguir el canal. Título de máximo 5 palabras (máximo 36 caracteres).
- Tono cálido, con modismos mexicanos ligeros. Tutea al espectador.
- La narración se lee en voz alta: escribe los números y siglas como se dicen cuando ayude ("dos mil veintiséis"), sin símbolos.
- Sin código en pantalla: usa "visual" en todas las escenas.
${VISUALES}
- "etiqueta": "Noticia · <día> <mes abreviado> <año>" con la fecha de la noticia (máximo 30 caracteres).
- "portada": {"titulo":"máx 40","frase":"máx 40"}.
- "descripcion": 1 a 3 frases para el post, con el nombre del medio de la fuente. "hashtags": 5 a 7, en español, incluye #tecnologia y #noticias.

Responde SOLO con un objeto JSON válido, sin texto adicional:
{"canal":"codigo","lenguaje":"javascript","slug":"...","tema":"...","etiqueta":"Noticia · ...","gancho":{"titulo":"...","narracion":"...","visual":{...}},"escenas":[{"titulo":"...","narracion":"...","visual":{...}}],"cierre":{"titulo":"...","narracion":"..."},"descripcion":"...","hashtags":["#..."],"portada":{"titulo":"...","frase":"..."}}`;

/** Un guion de noticia ya hecho, como ejemplo del formato (si existe). */
const ejemploNoticia = () => {
  const f = path.join(RAIZ, 'content', 'estados-unidos-detuvo-sus-vuelos', 'guion.json');
  return existsSync(f) ? `\n\nEjemplo de un guion bien hecho (otra noticia, solo para el formato y el tono):\n${readFileSync(f, 'utf8')}` : '';
};

/** Lo que escribe npm run noticias en content/<slug>/fuente.json. */
type Fuente = { titulo: string; medio: string; link: string; fecha?: string; resumen?: string; texto?: string };

async function main() {
  const args = process.argv.slice(2);
  const argNoticia = args.find((a) => a.startsWith('--noticia='))?.slice('--noticia='.length);
  const canal: Canal = args.includes('--canal=codigo') || argNoticia ? 'codigo' : 'fiestas';
  const avanzado = args.includes('--nivel=avanzado');
  const tema = args.filter((a) => !a.startsWith('--')).join(' ').trim();
  if (!tema) throw new Error('Uso: npm run guion -- "tema"   o   npm run guion:codigo -- "tema"   o   npm run guion:avanzado -- "tema"');
  const apiKey = requiereEnv('ANTHROPIC_API_KEY');
  const modelo = process.env.CLAUDE_MODEL || 'claude-sonnet-5-5';
  const slug = slugify(tema);

  let sistema = canal !== 'codigo' ? SISTEMA_FIESTAS : avanzado ? SISTEMA_AVANZADO : SISTEMA_CODIGO;
  let pedido = `Tema: ${tema}\nUsa "${slug}" como slug.`;
  if (argNoticia) {
    const f: Fuente = JSON.parse(readFileSync(path.resolve(RAIZ, argNoticia), 'utf8'));
    sistema = SISTEMA_NOTICIA + ejemploNoticia();
    pedido =
      `Hoy es ${new Date().toLocaleDateString('es-MX', { dateStyle: 'full' })}.\n` +
      `Tema: ${tema}\nUsa "${slug}" como slug.\n\n` +
      `FUENTE (${f.medio}${f.fecha ? `, publicada ${f.fecha}` : ''}): ${f.titulo}\n${f.link}\n\n` +
      (f.resumen ? `Resumen: ${f.resumen}\n\n` : '') +
      (f.texto ? `Texto del artículo:\n${f.texto}` : '(No se pudo leer el artículo completo: usa solo el título y el resumen.)');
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
        ...(argNoticia ? { output_config: { effort: "medium" } } : {}),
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
        if (avisos.length) problema = `Estas claves no aparecen en la narración de su bloque:\n${avisos.join('\n')}`;
      }
    } catch (e: any) {
      problema = e.message;
    }
    if (!problema) break;
    if (intento >= 3) {
      if (guion) {
        console.warn('⚠ Se guarda con avisos:', problema);
        break;
      }
      throw new Error(`El guion no pasó la validación tras ${intento} intentos: ${problema}`);
    }
    console.warn(`⚠ Intento ${intento}: el guion no pasó la validación; se le pide a Claude que lo corrija.`);
    mensajes.push({ role: 'assistant', content: texto }, { role: 'user', content: `Corrige esto y responde de nuevo SOLO con el JSON completo:\n${problema}` });
  }

  if (!guion) throw new Error('No se generó el guion');
  if (guion.canal === 'codigo') {
    const avisos = verificarCodigo(guion.escenas, true);
    for (const a of avisos) console.warn('⚠', a);
    if (!avisos.length) console.log('✔ Código verificado: cada salida coincide con lo que imprime.');
  }
  const palabras = [guion.gancho, ...guion.escenas, guion.cierre].map((b) => b.narracion).join(' ').split(/\s+/).length;

  escribirJson(path.join(dirContenido(slug), 'guion.json'), guion);
  console.log(`✔ Guion (${argNoticia ? 'noticia' : canal}) guardado en content/${slug}/guion.json (${palabras} palabras, ${guion.escenas.length} escenas)`);
  console.log('  Revísalo y edítalo antes de generar la voz: ahí está tu toque original.');
  console.log(`  Siguiente: npm run voz -- ${slug}`);
}

main().catch((e) => {
  console.error('✖', e.message, e.cause ? `(${e.cause.code ?? ''} ${e.cause.message ?? e.cause})` : '');
  process.exit(1);
});

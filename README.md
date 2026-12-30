# fiestas-bot

Fábrica de videos verticales para TikTok con **cinco canales**:

- **codigo** (@devmorado): programación desde cero en JavaScript (editor con código, línea resaltada y consola) y noticias de tecnología (diagramas, fotos, verificador de datos).
- **terror**: historias de terror narradas con una voz propia (escenarios animados con niebla, luz y sustos).
- **oracion**: oración diaria en una cuenta aparte, con otra voz y paisajes reales.
- **comedia**: sketches de oficina para programadores con tres personajes y una voz para cada uno.
- **fiestas**: ideas de fiestas infantiles para papás (plantilla con íconos y confeti).

Claude escribe el guion → voz IA lo narra → Remotion arma el video 9:16 con subtítulos y animaciones.
El canal sale del campo `canal` del guion; `voz` y `render` lo detectan solos.

```
tema ──► npm run guion (o guion:codigo) ──► content/<slug>/guion.json   (revisas y editas)
                           npm run voz ──► public/audio/<slug>/*.mp3 + timing.json
                        npm run render ──► out/<slug>.mp4 + out/<slug>.txt (descripción, hashtags, checklist)
```

## Instalación

```bash
npm install
cp .env.example .env      # solo la primera vez: sobrescribe tu .env si ya existe
```

Llena en `.env` tu `ANTHROPIC_API_KEY` y la voz (`TTS_PROVIDER=elevenlabs` + `ELEVENLABS_API_KEY` + `ELEVENLABS_VOICE_ID`).

Voces por canal (cada canal usa siempre la suya):

| Variable | Canal | Si falta |
|---|---|---|
| `ELEVENLABS_VOICE_ID_CODIGO` | programación y noticias | usa `ELEVENLABS_VOICE_ID` |
| `ELEVENLABS_VOICE_ID_TERROR` | terror | se detiene |
| `ELEVENLABS_VOICE_ID_ORACION` | oración | se detiene (nunca usa la de DevMorado) |
| `ELEVENLABS_VOICE_ID_JUNIOR`, `_PM`, `_SENIOR` | comedia | usa la de código o la general |

Edita tu marca por canal en `config/`: `marca.json` (fiestas), `marca-codigo.json`, `marca-terror.json`, `marca-oracion.json` y `marca-comedia.json`.

## Qué gasta cada cosa

| Servicio | Para qué | Costo aproximado |
|---|---|---|
| ElevenLabs (`ELEVENLABS_API_KEY`) | La voz de cada video | **1 crédito por carácter narrado.** Un video de 90–100 s tiene unos 1,300–1,600 caracteres; uno de 60 s, unos 900 |
| Claude (`ANTHROPIC_API_KEY`) | `npm run guion*` y `todo` escriben el guion (Sonnet); `noticias` elige el titular (Haiku); `visuales:terror` planea las tomas (Sonnet) | Centavos de dólar por guion |
| Pixabay / Pexels | Paisajes de las oraciones | Gratis |

- **Lo caro es la voz.** Para gastar menos, haz guiones más cortos: el costo crece con cada carácter.
- `npm run voz` reutiliza los bloques que no cambiaron. Re-renderizar, mover animaciones o cambiar una `clave` **no gasta créditos**; solo cambiar el texto de una narración vuelve a cobrar ese bloque.
- Un guion que escribes o editas a mano en `content/<slug>/guion.json` no usa la llave de Claude.
- `npm run preview`, `fotos`, `portada`, `sonidos` y `npm test` no gastan nada.

## Panel (la forma fácil)

Doble clic en `Estudio.cmd`, o `npm run panel`. Abre http://127.0.0.1:4400: pegas un enlace o un tema, editas el guion con vista previa, y generas voz y video con botones.
Solo funciona en tu computadora (usa tus llaves de `.env`). El código está en `panel/` (React) y `scripts/panel.ts`.

## Uso diario

Fiestas:

```bash
npm run guion -- "fiesta de dinosaurios"
npm run voz -- fiesta-de-dinosaurios
npm run render -- fiesta-de-dinosaurios
```

Programación:

```bash
npm run guion:codigo -- "diferencia entre while y do while"
npm run voz -- diferencia-entre-while-y-do-while
npm run render -- diferencia-entre-while-y-do-while
```

- `npm run todo -- "tema"` (o `npm run todo -- --canal=codigo "tema"`) hace los tres pasos seguidos.
- `npm run voz -- <slug>` reutiliza los bloques cuyo texto no cambió, así que corregir una frase solo cobra esa frase. Con `--forzar` genera todo otra vez. Si se corta, vuelve a correrlo: continúa donde se quedó.
- `npm run preview -- <slug>` renderiza sin voz en `out/<slug>-preview.mp4`, sin tocar el video final.
- `npm run portada -- <slug>` crea `out/<slug>-portada.png` (canales código, terror, oración y comedia).
- `npm run studio` abre Remotion Studio para ajustar las plantillas en vivo.
- `npm test` corre las pruebas de los validadores y los subtítulos, sin red ni créditos.
- `npm run sonidos` crea los sonidos del canal código en `public/sfx` (tecleo, resultado, éxito, pop, whoosh y, para las animaciones: `vuelta` por cada vuelta de un ciclo, `rama` por cada decisión de un `if`, `caida` cuando un valor aterriza, `morph` en las transiciones y `brillo` con las partículas). Se activan con `"sonidos": true` en `config/marca-codigo.json`.
- Temas listos: `temas.md` (fiestas) y `temas-codigo.md` (ruta de aprendizaje de programación).

## Historias de terror

```bash
npm run guion:terror -- "la niña del pasillo"
npm run visuales:terror -- la-nina-del-pasillo
npm run voz -- la-nina-del-pasillo
npm run render -- la-nina-del-pasillo
```

- **Voz propia y obligatoria:** pon `ELEVENLABS_VOICE_ID_TERROR` en `.env`. Ese canal usa solo esa voz y, si falta, `npm run voz` se detiene en lugar de usar otra. Programación y noticias siguen con `ELEVENLABS_VOICE_ID_CODIGO` (o la general) y nunca usan la de terror. Con OpenAI, la voz es `OPENAI_TTS_VOICE_TERROR` (por defecto `onyx`).
- `npm run todo:terror -- "tema"` corre los cuatro pasos seguidos (`guion` → `visuales:terror` → `voz` → `render`). Colores y frase final: `config/marca-terror.json`. El cierre dice "Sigue este canal", sin el @ de la cuenta.
- **Visuales fotorrealistas multi-toma (`npm run visuales:terror`):** soporta **Cloudflare Workers AI** (gratis con 10,000 Neurons diarios, usa `@cf/black-forest-labs/flux-2-klein-4b` en 9:16 con edición de toma previa; pon `CLOUDFLARE_ACCOUNT_ID` y `CLOUDFLARE_API_TOKEN` en `.env`) u **OpenAI** (`gpt-image-2.6-flare`). Guarda las tomas en `public/terror/<slug>/` con caché por huella (solo regenera las nuevas o editadas). Cuando una toma lleva `"editarAnterior": true`, edita la imagen previa para mantener el mismo cuarto/encuadre y agregar la aparición o revelación de forma natural.
  - En guiones viejos sin `tomas`, `npm run visuales:terror -- <slug>` diseña automáticamente el plan visual con Claude **sin tocar las narraciones ni la voz ya generada**. Usa `--solo-plan` para revisar el plan antes de generar imágenes, `--bloque=N` para regenerar un bloque o `--calidad=low|medium|high`.
  - Tres estéticas seleccionables por historia (`estiloVisual.estetica`): `cine` (película 35mm), `vhs` (found footage con timecode y tracking) y `cctv` (cámara de seguridad infrarroja). Plantilla: `src/TerrorVideo.tsx` y `src/components/TerrorCine.tsx`.
  - **Respaldo sin imágenes:** si un guion no tiene `tomas` generadas, cae a los escenarios dibujados en SVG (`src/components/EscenariosTerror.tsx`). Ejemplo: `content/demo-terror/guion.json` (`npm run preview -- demo-terror`).
- Sonidos propios (cama oscura, golpe, susurro, chirrido, latido, zumbido) generados por `npm run sonidos` como `public/sfx/terror-*.wav`.
- **Efectos de ElevenLabs (opcional):** `npm run efectos:terror` genera una sola vez ambiente, puerta, golpe, latido, zumbido, susurro y vidrio en `public/sfx/eleven/` (≈ 1,700 créditos en total, 40 por segundo). Cada render de terror usa esos archivos en lugar de los sintetizados; los que falten siguen sonando con los de `npm run sonidos`. Para regenerar uno: `npm run efectos:terror -- puerta`. Las descripciones y duraciones están en `EFECTOS_TERROR` de `scripts/efectos.ts`. Uso comercial solo con plan de pago de ElevenLabs.

```json
{
  "canal": "terror",
  "estiloVisual": { "estetica": "cine", "biblia": "Dark old Mexican house at night, 35mm grain, warm candlelight" },
  "escenas": [
    {
      "titulo": "Su cuarto",
      "narracion": "Apagué la luz. En el vidrio apareció una mano, por dentro.",
      "escenario": "cuarto",
      "luz": "vela",
      "eventos": [{ "tipo": "apagon", "clave": "Apagué la luz" }, { "tipo": "mano", "clave": "apareció una mano" }],
      "tomas": [
        { "prompt": "Dimly lit bedroom window at night with condensation on glass", "camara": "acercar" },
        { "prompt": "A faint pale handprint pressed against the inside of the fogged window glass", "clave": "apareció una mano", "transicion": "apagon", "editarAnterior": true }
      ],
      "impacto": { "frase": "por dentro.", "resaltar": "dentro." }
    }
  ]
}
```

| Campo | Valores |
|---|---|
| `estiloVisual` (opcional) | `estetica`: `cine`, `vhs` o `cctv`; `biblia` (guía fija en inglés); `camaraEtiqueta` (opcional para `vhs`/`cctv`) |
| `tomas` (1–3 por bloque) | `prompt` (en inglés), `clave` (desde la 2ª), `camara` (`acercar`, `alejar`, `paneo-izq`, `paneo-der`, `fija`), `transicion` (`corte`, `fundido`, `apagon`), `editarAnterior` (`true` edita la toma previa) |
| `escenario` | `bosque`, `casa`, `pasillo`, `cuarto`, `carretera`, `cementerio` |
| `luz` (opcional) | `luna` (por defecto), `linterna` (un círculo de luz que busca y apunta a lo que aparece), `vela` (cálida y temblorosa) |
| `eventos` (0–3, también en el gancho) | `figura`, `ojos`, `apagon`, `parpadeo`, `golpe`, `sombra`, `puerta` (solo casa, pasillo y cuarto), `mano` |
| `impacto` (opcional) | Frase de hasta 5 palabras, copiada de la narración, que cae en grande |

- Cada evento y cada cambio de toma ocurre cuando la voz dice su `clave`; `guion` y `render` avisan si una clave no aparece en la narración.
- En el modo fotorrealista, cada `golpe` provoca silencio previo en el ambiente, sacudida y aberración cromática.
- El guion se pide de 190 a 260 palabras (75 a 100 s). Las historias son ficción: sin gore, sin personas ni crímenes reales.

## Oración diaria

Canal aparte (otra cuenta, otra voz). Cada video abre con la fecha en negro ("Hoy es martes 29 de diciembre"), sigue con la oración frase por frase en letra de máquina de escribir sobre paisajes reales oscuros, y cierra con un versículo en negro. "Día [N/365]" acompaña todo el video y sale de la fecha.

```bash
npm run guion:oracion                                  # oración de hoy (tema según la fecha)
npm run guion:oracion -- "por los que buscan trabajo"  # con una intención
npm run guion:oracion -- --fecha=2026-12-31            # para otro día
npm run fondos:oracion -- oracion-2026-12-31           # baja los paisajes (Pixabay, Pexels o tu biblioteca)
npm run voz -- oracion-2026-12-31
npm run render -- oracion-2026-12-31
npm run portada -- oracion-2026-12-31
npm run todo -- --canal=oracion                        # todo lo anterior de una vez
```

- **Voz:** `ELEVENLABS_VOICE_ID_ORACION` en `.env`, obligatoria. Sin ella, `npm run voz` se detiene en lugar de usar la de DevMorado.
- **Fondos:** la primera fuente disponible: `PEXELS_API_KEY` (Pexels pausó las llaves nuevas), `PIXABAY_API_KEY` (gratis al crear cuenta en pixabay.com/api/docs) o tus propios clips en `public/oracion/biblioteca/` (nómbralos con lo que muestran, por ejemplo `cascada-bosque.mp4`; se eligen por parecido con la búsqueda). Cada escena pide 2 clips con su `busqueda` en inglés; `public/oracion/usados.json` evita repetir paisajes entre días. Solo elige clips de 1080p o más y descarta los que tienen personas, coches o ciudad. Los videos bajados (unos 220 MB por oración) no van a git. Sin clip, el fondo es niebla oscura (sirve para la vista previa).
- **Música:** `public/oracion/musica.wav`, piano y cuerdas sintetizados con `npm run musica:oracion` (sin derechos de terceros). No agregues otra en TikTok.
- **Versículo:** Reina-Valera 1960. La IA puede citarlo mal: compáralo con tu Biblia antes de generar la voz.
- **Sin repetir:** el guion lee las oraciones de días anteriores y no repite sus versículos ni frases.
- **Costo:** cada oración gasta unos 1,100–1,250 créditos de voz.
- **Nombre de la cuenta:** `handle` en `config/marca-oracion.json` (sale en la portada; mientras diga `@tu-cuenta-de-oracion` se oculta).
- Plantilla: `src/OracionVideo.tsx` y `src/PortadaOracion.tsx`; ejemplo en `content/demo-oracion/guion.json`.

## Comedia dev

Sketches de 60 a 90 segundos en una oficina de programadores, con tres personajes fijos: Leo (`junior`), Carlos (`pm`) y Don Rafa (`senior`). Cada uno habla con su propia voz.

```bash
npm run guion:comedia -- "el deploy del viernes"
npm run voz -- el-deploy-del-viernes
npm run render -- el-deploy-del-viernes
npm run portada -- el-deploy-del-viernes
npm run todo:comedia -- "el deploy del viernes"   # todo de una vez
```

- Voces: `ELEVENLABS_VOICE_ID_JUNIOR`, `ELEVENLABS_VOICE_ID_PM` y `ELEVENLABS_VOICE_ID_SENIOR`.
- Plantilla: `src/ComediaVideo.tsx` y `src/PortadaComedia.tsx`; ejemplo en `content/demo-comedia/guion.json`.

## Videos a mano (repos, noticias del día, especiales)

No todo pasa por `npm run guion`. Para un repo de GitHub, una noticia que salió hoy o un especial, el guion se escribe a mano en `content/<slug>/guion.json` y después se corre lo de siempre:

```bash
npm run preview -- <slug>    # revisar sin gastar voz
npm run voz -- <slug>
npm run render -- <slug>
npm run portada -- <slug>
```

- Clips e imágenes propios van en `public/<carpeta>/` y se usan con un bloque `imagen`. Los videos no se repiten solos: alarga los clips cortos antes (por ejemplo `ffmpeg -stream_loop 4 -i in.mp4 -c copy -t 14 out.mp4`).
- Cada `clave` de un visual tiene que aparecer tal cual en la narración: ahí entra en pantalla. Pon la `clave` en una palabra temprana para no dejar la pantalla vacía.
- Ejemplos: `content/muelle-el-dock-de-mac-para-windows` (repo), `content/le-robaron-a-google-el-codigo-de-gemini` (noticia con clips de Pixabay), `content/react-compiler-ahora-en-rust`.
- Especiales con composición propia: `src/Navidad.tsx` y `src/PortadaNavidad.tsx` (video de Navidad) y `src/SaviaPromo.tsx` con `scripts/savia-voz.ts` (promocional de SAVIA).

## Noticias automáticas

`npm run noticias` busca noticias de tecnología nuevas y hace sus videos sin que intervengas:

1. Lee los feeds RSS de `config/noticias.json` (Xataka, Genbeta, Hipertextual, Wired, The Verge, TechCrunch, Ars Technica, Hacker News) y se queda con las de las últimas `horasAtras` horas que no haya usado.
2. Claude elige la que mejor funciona como video, o ninguna si no hay algo que valga la pena (descarta ofertas, reseñas y opinión, y temas que ya cubriste).
3. Lee el artículo completo y lo guarda en `content/<slug>/fuente.json`. El guion **solo usa los hechos de esa fuente** y la menciona: así no inventa datos de una noticia que Claude no conoce.
4. Corre guion (modo noticia, con diagramas `visual`), voz y render: `out/<slug>.mp4`.

- `maxPorDia` (2) y `porCorrida` (1) controlan cuántos videos salen. Las noticias usadas quedan en `content/.noticias.json`, también las que fallaron, para no reintentarlas.
- `npm run noticias:feeds` muestra los titulares sin gastar nada. `npm run noticias:prueba` además le pregunta a Claude cuál elegiría, sin voz ni render. `npm run noticias:forzar` ignora el límite diario. (En PowerShell, `npm run x -- --opcion` no funciona porque PowerShell se come el `--`; por eso existen estos atajos.)
- Para un guion de noticia a mano: `npm run guion -- --noticia=content/<slug>/fuente.json "tema"`.
- Aviso opcional: con `AVISO_WEBHOOK_URL` en `.env` (Discord o Slack) te llega un mensaje con cada video listo o cada error.

**Programarlo (Windows):** `npm run programar` crea la tarea `BotVideoCreator-Noticias` en el Programador de tareas, todos los días a las 09:00 y 18:00. Para otras horas: `powershell -ExecutionPolicy Bypass -File scripts/programar.ps1 -Horas 08:30,14:00`. Para quitarla: `npm run programar:quitar`. Si la PC estaba apagada o dormida a esa hora, la tarea corre en cuanto se enciende. El registro queda en `out/noticias.log`.

> Revisa cada video antes de subirlo: el bot lo deja listo, pero en noticias un dato mal entendido cuesta credibilidad.

### Diseño de los videos de noticias

Los videos de noticias (los que no traen código) tienen su propio acabado. El canal código no cambia.

- **Temática por noticia.** `src/tematica.ts` clasifica cada guion en IA, ciberseguridad, programación, videojuegos o tecnología con palabras clave. No usa Claude y no gasta nada. La temática decide:
  - los dos colores del video (el morado siempre presente);
  - los símbolos del fondo;
  - el clima de la luz;
  - la etiqueta del gancho;
  - el estilo de los cortes.

  Para forzarla, agrega `"tematica": "ia"` (o `ciberseguridad`, `programacion`, `videojuegos`, `tecnologia`) al `guion.json`.
- **Maquetación por tipo de escena.** `src/composicion.ts` reparte el alto según el visual (dato, lista, foto, documento, diagrama). Los titulares son más grandes (hasta 92 px) y el visual empieza justo debajo, sin hueco muerto. Todo queda dentro de márgenes seguros: arriba la barra de progreso, abajo los subtítulos y la interfaz de TikTok.
- **Fotos y clips protagonistas.** Las imágenes y los videos se encuadran sin deformarse y sin franjas, según su tamaño real. `prepararGuionCodigo` lo lee al renderizar; para los videos usa el ffprobe que trae Remotion. Detalles:
  - los clips conservan su proporción exacta, sin recorte;
  - cada foto entra con su propio efecto (obturador, franjas, enfoque o revelado) y los clips se encienden como una pantalla; fotos seguidas nunca repiten efecto (`efectosMedio.tsx`);
  - la cámara se acerca al punto de interés, o recorre de arriba abajo las capturas verticales;
  - cada foto tiene profundidad y su propio fondo desenfocado;
  - el rótulo va debajo de la foto.
- **Tarjetas.** El formato depende de cuántos puntos haya (`TarjetasNoticia.tsx`):
  - 2 o 3 puntos alternan entre dos formatos según la escena: una lista numerada con una línea que se dibuja, o un mazo de tarjetas grandes donde cada punto cae encima del anterior;
  - de 4 a 6 puntos forman un mosaico de piezas que se voltean al aparecer; la que se narra se ilumina y las anteriores bajan la luz;
  - con `etiquetas` se usa el diseño de siempre.
- **Subtítulos y presentador en una capa fija.** No se mueven con los cortes.
  - Los subtítulos muestran de 2 a 4 palabras por pantalla y no cortan el renglón en un artículo o una preposición.
  - DevMorado entra con el gancho, reacciona cuando aparece algo en pantalla y sale antes del cierre.
  - Ambos se apartan en las frases de impacto.
- **Cortes variados.** `planDeCortes` elige el corte según la temática y lo que entra: zoom, desenfoque, tarjeta, deslizar, barrido diagonal, glitch, iris, persianas, cubo 3D o barrido de luz. No repite ninguno de los dos cortes anteriores y prefiere los que aún no salieron en el video.
- **Cierre de marca.** La pregunta del video aparece como comentario. Si es del tipo "¿A o B?", aparece como encuesta. También salen DevMorado, el botón Seguir, el @ y la frase `ctaNoticias` de `config/marca-codigo.json`.
  - DevMorado sale de cuerpo completo si `personaje.cuerpo` apunta a una ilustración con fondo transparente (`public/devmorado-cuerpo.png`, generada con IA a partir del retrato); si no, sale el retrato.
  - Entra desde la derecha con un salto, se mece de pie y celebra cuando aparece el botón. Solo se mueve y escala, nunca se deforma.

Para revisar un video sin renderizarlo entero: `npm run fotos -- <slug>` (en PowerShell: `npx tsx --env-file-if-exists=.env scripts/fotos.ts <slug>`).

## Guion del canal código

```json
{
  "canal": "codigo",
  "lenguaje": "javascript",
  "escenas": [
    {
      "titulo": "Contar del 1 al 5",
      "narracion": "Lo que dice la voz, sin símbolos: 'menor o igual', 'i aumenta en uno'.",
      "codigo": "for (let i = 1; i <= 5; i++) {\n  console.log(i);\n}",
      "resaltar": [2],
      "salida": "1\n2\n3\n4\n5"
    }
  ]
}
```

- Máximo 10 líneas de 35 caracteres por escena para que el código se lea en el teléfono.
- `resaltar` marca las líneas que explica la narración.
- **El bot ejecuta cada código** con `node:vm`: `guion:codigo` corrige la `salida` si no coincide y `render` te avisa. Un bucle infinito a propósito se detecta y se respeta la salida que escribiste (termínala con `... nunca termina`). `vm` no es una barrera de seguridad: revisa el código de cada guion antes de correrlo.
- También avisa si el código y la consola taparían el subtítulo, o si `resaltar` apunta a una línea que no existe.
- Una escena puede no llevar `codigo` si solo explica un concepto.
- Opcional, por escena: `"archivo": "Contador.vue"` cambia el nombre que se ve en el editor y marca el código como ilustrativo: **no se ejecuta ni se verifica su salida**, así que revísalo a mano. Sirve para JSX, Vue, Angular o código que necesita navegador.
- Opcional, por escena (o en el `gancho`): `"visual"` dibuja un diagrama animado en lugar del editor. Una escena lleva `codigo` o `visual`, no los dos. Cada elemento entra cuando la voz dice su `clave` (por defecto su `texto`); las claves se buscan en orden en la narración y `render` avisa si alguna no aparece.
  - `tarjetas`: `items` (2–6) y opcionalmente `etiquetas: { lista, clave }`, una fila de chips (tecnologías, por ejemplo).
  - `flujo`: `pasos` (2–5) en cadena con un paquete que viaja entre ellos; opcionales `regreso: { texto, clave }` y `final` (un aviso al terminar).
  - `suma`: `partes` (2–3) + … = `resultado`.
  - `versus`: `lados` con dos elementos frente a frente.
  - `recorrido`: igual que `flujo` (mismos campos), pero los pasos viven en un mundo más grande que la pantalla y la cámara viaja por él siguiendo a un paquete de luz: abre en plano general con las siluetas del mapa, se acerca a cada paso cuando la voz lo nombra y vuelve a abrir al final con toda la ruta encendida. Ideal para procesos con recorrido (una petición por Internet, un pedido, un login). Ejemplo: `content/que-pasa-cuando-escribes-una-url-y-presionas-enter/guion.json`.
  - `red`: un `centro` y sus `nodos` (2–6) alrededor; cada nodo se conecta al nombrarse y por las líneas viajan pulsos de luz. Con `falla: { texto, clave }` el centro entra en alarma y tiembla, las líneas se cortan con una X y los nodos se apagan. Mejor en escenas que en el gancho (necesita alto).
  - `cascada`: `fichas` (2–5) en escalera que caen como dominó; cada una choca con la anterior, que se sacude y queda caída. Opcional `final` (el resultado).
  - `verificar`: `items` (2–4) con `veredicto` (`confirmado`, `sin-pruebas` o `falso`) y `claveVeredicto`: la afirmación entra con su `clave` mostrando "verificando…" y el sello cae cuando la voz dice `claveVeredicto`. Ideal para separar hechos de rumores en noticias.
  - Ejemplo con los tres: `content/estados-unidos-detuvo-sus-vuelos/guion.json`.
  - Cada elemento: `{ "texto": "Backend", "detalle": "Valida y procesa", "icono": "servidor", "clave": "valida" }`. Íconos: `pantalla`, `servidor`, `base-datos`, `api`, `cursor`, `imagen`, `formulario`, `menu`, `engrane`, `escudo`, `lista`, `capas`, `check`, `carrito`, `codigo`, `rayo`, `gota`, `usuario`, `nube`, `candado`, `avion`, `torre`, `alerta`, `reloj`, `antena`. Ejemplo completo: `content/frontend-vs-backend-que-es-cada-uno/guion.json`.
- Opcional, para la portada: `"portada": { "titulo": "...", "frase": "..." }`. Sin esto usa el título del gancho.
  - `"imagen": "carpeta/foto.png"` elige la foto del panel; sin esto usa la primera foto de las escenas.
  - `"rostro": { "src": "carpeta/persona.jpg", "nombre": "@usuario" }` pone la foto real de una persona en un círculo con su nombre, en la esquina del panel. Úsalo con fotos reales, por ejemplo el avatar público de quien creó el proyecto.

## Animaciones por concepto

Una escena con código puede llevar `animacion`: una animación junto al editor que explica la idea y se mueve con la ejecución real del código (render.ts lo ejecuta y calcula los datos; no se escriben a mano). Es opcional: los guiones sin ella se ven igual que antes.

```json
{
  "titulo": "Contar del 1 al 5",
  "narracion": "Empezamos en uno, repetimos mientras i sea menor o igual a cinco, y en cada vuelta imprimimos i. El resultado: uno, dos, tres, cuatro, cinco.",
  "codigo": "for (let i = 1; i <= 5; i++) {\n  console.log(i);\n}",
  "salida": "1\n2\n3\n4\n5",
  "animacion": {
    "tipo": "ciclo",
    "datos": {
      "variable": "i",
      "vueltas": 5,
      "claves": { "inicio": "Empezamos", "condicion": "mientras", "cambio": "en cada vuelta", "vueltas": "El resultado" }
    }
  }
}
```

Tipos (todos con `datos` opcional; `claves` son palabras de la narración, en orden, que hacen ocurrir cada momento cuando la voz las dice):

| Tipo | Para qué código | Qué se ve | `datos` |
|---|---|---|---|
| `ciclo` | `for` o `while` | Pista circular con condición, cuerpo y cambio | `variable`, `vueltas`, `claves: { inicio, condicion, cambio, vueltas }` |
| `variable` | declarar y cambiar valores | Cajas con etiqueta: el valor cae dentro, el viejo sale volando, la caja se apaga cuando la variable deja de existir | `variables` (máx. 3), `claves` (una por valor nuevo) |
| `arreglo` | crear, `push`, `pop`, `shift`, `unshift`, `lista[i]`, `for...of` | Casillas con índice que entran, salen y se recorren; una flecha marca la que se lee | `nombre`, `claves` (una por cambio o lectura) |
| `condicion` | un `if` (con o sin `else`) | Camino que se bifurca; la condición se llena con los valores reales y una ficha toma la rama | `rama` (`si`/`no`, la primera vez), `claves` (una por evaluación) |
| `funcion` | una función con nombre | Máquina: los argumentos llenan los parámetros, los engranes giran y el resultado sale por abajo | `nombre`, `resultado` (de la primera llamada, p. ej. `"5"` o `"\"Hola\""`), `claves` (entra y regresa de cada llamada) |
| `objeto` | crear, cambiar, agregar o leer propiedades | Ficha cuyas propiedades se despliegan; la que cambia voltea su valor y la que se lee se ilumina | `nombre`, `propiedades`, `claves` (una por cambio o lectura) |

- Sin `depurar`, la línea que se ejecuta se marca en el editor y cada línea de consola sale en el paso real que la imprimió. Sin claves, los pasos se reparten a lo largo de la escena.
- Ejemplo con los cinco tipos nuevos: `content/animaciones-muestra/guion.json`. Con voz real: `content/5-conceptos-animado/guion.json` y `content/api-animado/guion.json` (escena 4, objeto).

- `ciclo`: pista circular para un `for` o un `while`. Arriba se revisa la condición (dice **sí** o **no**), a la derecha corre el cuerpo (lo que imprime sale disparado a la consola), abajo a la izquierda cambia la variable y el contador del centro rebota con su valor nuevo. Al salir, la pista se pone verde; en un bucle infinito se pone roja y se acelera sin fin.
- Todo lo de `datos` es opcional. `variable` y `vueltas` (veces que entra al cuerpo) se comparan con la ejecución y `render` avisa si no coinciden.
- `claves`: cada parte entra cuando la voz dice su palabra (con los tiempos reales de ElevenLabs; sin ellos, se estima por la posición en el texto). Sin claves busca palabras como "empieza", "condición" o "en cada vuelta". `claves.vueltas` marca cuándo empiezan a correr las vueltas.
- Sin `depurar`, cada vuelta que imprime cae justo cuando su línea aparece en la consola. Con `depurar`, cada vuelta sigue los pasos reales de la ejecución y la animación ocupa el lugar del panel de variables (el contador muestra la variable del ciclo y hasta dos más).
- La animación ocupa una fila bajo el editor: cada línea de consola debe tener máximo 19 caracteres. Si el código y la animación no caben juntos, la cámara viaja entre los dos, así que no hay límite de líneas extra. El cuerpo del ciclo va en su propia línea.
- Ejemplos: `content/el-ciclo-for-animado/guion.json` (con y sin `depurar`, y un bucle infinito) y `content/contar-hacia-atras-animado/guion.json` (con tiempos reales de cada palabra).
- `npm run fotos -- <slug> [--sin-voz] [--en=12,30.5] [--bloque=2]` saca imágenes fijas en `out/fotos/<slug>/` para revisar sin renderizar todo.

## Cámara, profundidad y 3D

- **Paneles en 3D:** el editor y lo que va debajo (consola, animación o variables) son paneles con perspectiva: entran girando y, cuando la cámara mira al otro, se inclinan hacia atrás y se atenúan. Al final de la escena vuelven los dos de frente.
- **Cámara del escenario** (`src/escenario.ts`, `src/plano.ts`): mira al editor mientras se escribe, luego a la consola o a la animación. Si todo cabe en pantalla solo se acerca un poco; si el código y la animación no caben juntos, viaja entre ellos y lo que sale de cuadro se desvanece antes del título y del subtítulo. Por eso, junto a una animación, el código puede tener hasta las 10 líneas normales.
- **Parallax:** detrás del contenido pasa una capa de símbolos grandes a un tercio de la velocidad de la cámara, y delante unas formas por los bordes al 160 %. El fondo general sigue igual.
- **Momentos en 3D** (three.js, `src/components/Logo3D.tsx`): en el gancho (si no trae diagrama) el logo `</>` se arma con piezas que llegan volando; en el cierre flota arriba a la derecha con cubos en órbita.
- **Transiciones con sentido** (`src/transiciones.ts`, `src/components/Transicion.tsx`): en cada corte una pieza de la escena que termina despega y se transforma (morph con `@remotion/paths`) en una estrella al centro, donde cambia de número justo en el corte, y aterriza convertida en la pieza de la siguiente. La raya del título del gancho se vuelve el "1/4" de la primera escena, cada número de escena se vuelve el siguiente, y el último se vuelve el botón "+ Seguir" del cierre. Mientras viaja, la escena que sale se retira y la que entra aparece, así que el corte queda limpio.
- **Detalle de movimiento** (`src/components/Movimiento.tsx`): los valores y casillas que caen se aplastan al aterrizar (squash and stretch), lo que viaja rápido (argumentos de una función, valores que salen de un ciclo, la ficha del `if`) deja estela con `@remotion/motion-blur`, y los momentos de éxito (la consola termina, el ciclo sale, la función entrega su resultado, un `push`, el programa del depurador termina) sueltan partículas: confeti, chispas y un anillo.
- **Texto cinético en el gancho:** cada palabra del título llega desde un lado distinto girando en 3D, estirada y con estela de color; la palabra con número (o la más larga) se guarda para el final, en el color de acento y con un golpe de escala.
- El 3D usa WebGL con `angle` (lo recomendado por Remotion en escritorio). En una máquina sin GPU, define `REMOTION_GL=swangle` en `.env` (más lento).

## Depurador visual

Agrega `depurar` a una escena con código para mostrarla corriendo: la línea activa avanza, el panel enseña las variables y la consola se llena en el momento real. Los pasos salen de ejecutar el código de verdad, no se escriben a mano.

```json
{
  "titulo": "Y vuelve a aparecer",
  "narracion": "Ahora llamamos a contar. Mira: cuenta regresó.",
  "codigo": "...",
  "depurar": {
    "marcas": [
      { "frase": "Ahora llamamos", "linea": 9 },
      { "frase": "Mira: cuenta", "linea": 4, "vez": 1 }
    ]
  }
}
```

- Cada marca dice: cuando la voz diga `frase`, la ejecución llega a la vez número `vez` (1 por defecto) que corre `linea`. `"linea": 0` es el programa terminado. Sin marcas, los pasos se reparten parejo.
- Una variable que sobrevive a su función sale con la etiqueta **recordada** (un closure).
- `render` avisa si una marca no sirve, si los pasos van muy rápido o si el panel taparía el subtítulo.
- No sigue `async`, `await` ni generadores, ni código que dé más de 300 pasos: esa escena usa el editor normal y `render` te avisa.
- La animación solo se ve con `npm run preview` o `npm run render`: `npm run studio` muestra el editor normal.
- `"etiqueta": "JavaScript avanzado"` en el guion cambia el texto sobre el título del gancho.
- `npm run guion:avanzado -- "tema"` escribe guiones para este formato. Temas en `temas-codigo.md`.

## Personaje

En el video sale la foto de la marca en un círculo, con la boca ligada al volumen de la voz.

Opcional: con `"animado": true` en `personaje` dentro de `config/marca-codigo.json`, sale en su lugar un personaje animado en SVG (`src/components/PersonajeAnimado.tsx`) dibujado a partir del avatar de la marca: copete oscuro, pecas, sudadera negra con cordones morados y el logo `</>`, audífonos morados al cuello. Sale de un círculo del color de la escena (la cabeza y el brazo se salen del marco), respira, parpadea solo y la boca sigue el volumen real de la voz.

Sus poses salen de los momentos de cada escena (`src/personaje.ts`): **saluda** en el gancho, **señala** el código cuando se explica, **pulgar arriba** cuando sale el resultado o termina el ciclo, **sorpresa** con un bucle infinito, y en el cierre levanta el pulgar al aparecer el botón y se despide. Antes de cada pose hace un pequeño amago contrario (anticipación) y llega con rebote; al celebrar da un saltito con squash and stretch. Para revisarlo en grande: composición `PersonajePoses` en `npm run studio`.

La portada siempre usa la foto. La imagen y sus coordenadas siguen ahí: si cambias o recortas la imagen, actualiza `ancho` y `alto`, el círculo de la `cara` y la posición de la `boca`, todo en píxeles de la imagen original.

## Estructura

| Ruta | Qué es |
|---|---|
| `src/FiestaVideo.tsx` | Plantilla fiestas: gancho, tips numerados, cierre con CTA, subtítulos |
| `src/CodigoVideo.tsx` | Plantilla código: editor con resaltado de sintaxis, línea activa, consola, subtítulos |
| `src/components/EditorDepurador.tsx` | Editor animado del depurador visual: línea activa, variables y consola |
| `src/components/animaciones/` | Animaciones por concepto (`Ciclo.tsx`) y el selector por tipo (`index.tsx`) |
| `src/animaciones/` | Tiempos de cada animación (sin React): de la voz, de la consola o de los pasos reales |
| `scripts/animaciones.ts` | Ejecuta el código de una escena y calcula los datos de su animación; valida los datos del guion |
| `scripts/fotos.ts` | Imágenes fijas de momentos de un video (`npm run fotos`) |
| `src/escenario.ts`, `src/plano.ts` | Cámara del escenario: paneles, tomas y viaje entre editor y animación |
| `src/components/Escenario.tsx` | Paneles con perspectiva, ventana que recorta al viajar y capas de parallax |
| `src/components/Logo3D.tsx` | Logo en 3D (three.js) del gancho y el cierre |
| `src/components/PersonajeAnimado.tsx`, `src/personaje.ts` | Personaje animado en SVG y la línea de tiempo de sus poses |
| `scripts/navegador.ts` | Opciones de Chromium para renderizar (WebGL `angle`) |
| `src/depurador.ts` | Tiempos y medidas del depurador, compartidos con los validadores |
| `scripts/traza.ts` | Instrumenta el código con acorn y registra cada paso de su ejecución |
| `src/Portada.tsx` | Portada del canal código |
| `src/OracionVideo.tsx`, `src/PortadaOracion.tsx` | Video y portada de la oración diaria |
| `scripts/fondos-oracion.ts` | Descarga los paisajes de cada oración (Pexels, Pixabay o biblioteca propia) |
| `src/ComediaVideo.tsx`, `src/PortadaComedia.tsx` | Video y portada de comedia dev |
| `src/Navidad.tsx`, `src/PortadaNavidad.tsx` | Especial de Navidad |
| `src/medidas.ts` | Tamaño del código en pantalla, compartido con los validadores |
| `src/subtitulos.ts` | Convierte los tiempos de la voz en subtítulos palabra por palabra |
| `src/components/` | Personaje, íconos SVG, confeti, resaltado de JavaScript y diagramas animados (`Visual.tsx`) |
| `src/tematica.ts` | Temática de cada noticia y su estilo: colores, símbolos, clima y cortes |
| `src/composicion.ts` | Márgenes seguros, maquetación por tipo de escena, encuadre de fotos y encuestas del cierre |
| `src/components/noticia/` | Piezas de las noticias: encabezado, lista, foto protagonista, subtítulos y presentador, cierre |
| `src/components/Titulares.tsx` | Titular palabra por palabra con entrada y salida |
| `src/momentos.ts` | En qué segundo aparece cada elemento de un diagrama, según la voz |
| `scripts/guion.ts` | Prompts por canal y llamada a Claude; valida con zod y verifica el código |
| `scripts/voz.ts` | TTS por bloque (ElevenLabs u OpenAI) con tono y voz por canal, reintentos y reutilización |
| `scripts/portada.ts` | Genera la portada de un video |
| `scripts/sonidos.ts` | Sintetiza los sonidos del editor |
| `scripts/pruebas.test.ts` | Pruebas sin red ni créditos |
| `scripts/render.ts` | Elige la plantilla del canal; render H.264 1080×1920 30 fps y texto para publicar |

## Para que cuente en Creator Rewards

- El video debe durar **más de 1 minuto**: `voz` y `render` te avisan si no llega.
- Activa la etiqueta **"Contenido generado por IA"** al publicar (la voz es IA).
- Edita cada guion: la originalidad pesa en el pago, y es lo que separa tu canal de uno "de relleno".
- Publica cada canal desde su propia cuenta personal y pública, sin herramientas de seguidores o vistas falsas.
- Fiestas: nunca uses fotos o videos de niños reales.

## Notas técnicas

- Si Remotion no puede descargar su navegador, define `CHROME_PATH` en `.env`.
- El código se muestra sin ligaduras tipográficas, para que `<=` y `++` se vean tal cual se escriben.
- Con ElevenLabs, los subtítulos del canal código usan los tiempos reales de cada palabra y resaltan la que se está diciendo. Con OpenAI, o con voz generada antes de esta función, se reparten por longitud de texto.

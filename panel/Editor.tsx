import { Player, PlayerRef } from '@remotion/player';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FPS, framesPorBloque } from '../src/bloques';
import { Bloque, ErrorApi, Estado, Guion, Previa, Problema, Tarea, pedir } from './api';
import { Area, Campo, Objeto } from './Campos';
import { VISUALES, nombreDe, sinVacios } from './plantillas';

const COMPONENTES: Record<string, () => Promise<{ default: React.ComponentType<any> }>> = {
  codigo: () => import('../src/CodigoVideo').then((m) => ({ default: m.CodigoVideo as React.ComponentType<any> })),
  terror: () => import('../src/TerrorVideo').then((m) => ({ default: m.TerrorVideo as React.ComponentType<any> })),
  fiestas: () => import('../src/FiestaVideo').then((m) => ({ default: m.FiestaVideo as React.ComponentType<any> })),
};

/** Lo que se manda y se guarda: el guion sin los campos opcionales que quedaron vacíos. */
const paraGuardar = (g: Guion): Guion => {
  const bloque = (b: Bloque): Bloque => {
    const { titulo, narracion, ...resto } = b;
    return { titulo, narracion, ...sinVacios(resto) };
  };
  const { portada, etiqueta, ...resto } = g;
  return {
    ...resto,
    gancho: bloque(g.gancho),
    escenas: g.escenas.map(bloque),
    cierre: bloque(g.cierre),
    hashtags: g.hashtags.filter(Boolean),
    ...sinVacios({ portada, etiqueta }),
  } as Guion;
};

const nombreBloque = (ruta: (string | number)[]) =>
  ruta[0] === 'escenas' && typeof ruta[1] === 'number' ? `Escena ${ruta[1] + 1}` : typeof ruta[0] === 'string' ? nombreDe(ruta[0]) : 'Guion';

const explicar = (p: Problema) => {
  const resto = p.ruta
    .slice(p.ruta[0] === 'escenas' ? 2 : 1)
    .map((x) => (typeof x === 'number' ? String(x + 1) : x === 'visual' ? 'lo que se ve' : nombreDe(x).toLowerCase()))
    .join(', ');
  const unidad = p.origen === 'array' ? 'elementos' : p.origen === 'number' ? '' : 'caracteres';
  const que =
    p.codigo === 'too_big'
      ? `máximo ${p.maximo} ${unidad}`
      : p.codigo === 'too_small'
        ? p.minimo === 1
          ? 'falta llenarlo'
          : `mínimo ${p.minimo} ${unidad}`
        : p.codigo === 'invalid_type'
          ? 'falta llenarlo'
          : p.mensaje;
  return `${nombreBloque(p.ruta)}${resto ? `, ${resto}` : ''}: ${que}`;
};

const palabras = (t: string) => t.split(/\s+/).filter(Boolean).length;

type BloqueProps = {
  nombre: string;
  bloque: Bloque;
  alCambiar: (b: Bloque) => void;
  slug: string;
  canal: string;
  conVisual: boolean;
  esEscena: boolean;
  segundos?: number;
  alVer: () => void;
  acciones?: React.ReactNode;
};

const EditorBloque = ({ nombre, bloque, alCambiar, slug, canal, conVisual, esEscena, segundos, alVer, acciones }: BloqueProps) => {
  const poner = (k: string, v: any) => alCambiar({ ...bloque, [k]: v });
  const tipo: string = bloque.visual?.tipo ?? (bloque.codigo !== undefined ? 'codigo' : '');
  const elegir = (t: string) => {
    const { visual, codigo, salida, archivo, resaltar, depurar, animacion, ...resto } = bloque;
    if (t === 'codigo') alCambiar({ ...resto, codigo: '', salida: '', archivo: '' } as Bloque);
    else if (t) alCambiar({ ...resto, visual: { tipo: t, ...structuredClone(VISUALES[t].inicial) } } as Bloque);
    else alCambiar(resto as Bloque);
  };
  const cambiarTipo = (t: string) => {
    if (tipo && !confirm('Se borrará lo que se ve ahora en este bloque. ¿Cambiarlo?')) return;
    elegir(t);
  };
  return (
    <section className="bloque">
      <header>
        <h2>{nombre}</h2>
        <span className="nota num">
          {palabras(bloque.narracion)} palabras{segundos !== undefined && `, ${segundos.toFixed(1)} s`}
        </span>
        <span className="acciones">
          {acciones}
          <button type="button" className="texto" onClick={alVer}>
            Ver
          </button>
        </span>
      </header>
      <Campo nombre="Título en pantalla">{(id) => <input id={id} value={bloque.titulo} onChange={(e) => poner('titulo', e.target.value)} />}</Campo>
      <Campo nombre="Lo que dice la voz">{(id) => <Area id={id} valor={bloque.narracion} alCambiar={(v) => poner('narracion', v)} />}</Campo>

      {canal === 'codigo' && conVisual && (
        <>
          <Campo nombre="Lo que se ve">
            {(id) => (
              <select id={id} value={tipo} onChange={(e) => cambiarTipo(e.target.value)}>
                <option value="">Solo el título</option>
                {esEscena && <option value="codigo">Código en el editor</option>}
                {Object.entries(VISUALES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.nombre}
                  </option>
                ))}
              </select>
            )}
          </Campo>
          {bloque.visual && (
            <Objeto valor={bloque.visual} forma={VISUALES[tipo]?.forma} omitir={['tipo']} slug={slug} tipo={tipo} alCambiar={(v) => poner('visual', v)} />
          )}
          {!bloque.visual && bloque.codigo !== undefined && (
            <>
              <Campo nombre="Código" nota="Máximo 10 líneas de 35 caracteres">
                {(id) => <Area id={id} codigo valor={bloque.codigo} alCambiar={(v) => poner('codigo', v)} />}
              </Campo>
              <Campo nombre="Lo que imprime">{(id) => <Area id={id} codigo valor={bloque.salida ?? ''} alCambiar={(v) => poner('salida', v)} />}</Campo>
              <Campo nombre="Nombre del archivo" nota="Si lo pones, el código no se ejecuta">
                {(id) => <input id={id} value={bloque.archivo ?? ''} onChange={(e) => poner('archivo', e.target.value)} />}
              </Campo>
            </>
          )}
          {esEscena && (
            <details open={!!bloque.impacto?.frase || undefined}>
              <summary>Frase en grande</summary>
              <Objeto valor={bloque.impacto ?? {}} forma={{ frase: '', resaltar: '' }} slug={slug} alCambiar={(v) => poner('impacto', v)} />
            </details>
          )}
        </>
      )}
      {canal !== 'codigo' && Object.keys(bloque).length > 2 && (
        <details>
          <summary>Detalles de la escena</summary>
          <Objeto valor={bloque} omitir={['titulo', 'narracion']} slug={slug} alCambiar={alCambiar} />
        </details>
      )}
    </section>
  );
};

const Publicar = ({ guion, slug, estado }: { guion: Guion; slug: string; estado?: Estado }) => {
  const [copiado, setCopiado] = useState('');
  const texto = `${guion.descripcion}\n\n${guion.hashtags.join(' ')}`;
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado('Copiado');
    } catch {
      setCopiado('No se pudo copiar: selecciona el texto');
    }
    setTimeout(() => setCopiado(''), 2500);
  };
  if (!estado || estado.video === 'falta')
    return (
      <div className="vacio">
        <h2>Todavía no hay video</h2>
        <p>Revisa el guion, genera la voz y crea el video. Aparecerá aquí, listo para subir.</p>
      </div>
    );
  return (
    <div className="publicar">
      {estado.video === 'vieja' && <p className="aviso">Este video es de antes de tus últimos cambios.</p>}
      <div className="publicar-medios">
        <video key={estado.versionVideo} src={`/out/${slug}.mp4?v=${estado.versionVideo}`} controls preload="metadata" />
        {estado.portada !== 'falta' && <img src={`/out/${slug}-portada.png?v=${estado.versionPortada}`} alt="Portada del video" />}
      </div>
      <pre className="post">{texto}</pre>
      <div className="fila">
        <button type="button" className="primario" onClick={copiar}>
          {copiado || 'Copiar descripción'}
        </button>
        <button type="button" onClick={() => pedir('POST', `abrir/${slug}`).catch((e) => setCopiado(e.message))}>
          Abrir carpeta
        </button>
      </div>
    </div>
  );
};

export type ControlEditor = { haySinGuardar: () => boolean };

type Props = { slug: string; tarea: Tarea | null; alTarea: (t: Tarea) => void; alGuardar: () => void; control: React.MutableRefObject<ControlEditor | null> };

export const Editor = ({ slug, tarea, alTarea, alGuardar, control }: Props) => {
  const [guion, setGuion] = useState<Guion>();
  const [guardado, setGuardado] = useState('');
  const [version, setVersion] = useState(0);
  const [previa, setPrevia] = useState<Previa>();
  const [problemas, setProblemas] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [vista, setVista] = useState<'guion' | 'publicar'>('guion');
  const [ocupado, setOcupado] = useState(false);
  const [descartes, setDescartes] = useState(0);
  const player = useRef<PlayerRef>(null);
  const turno = useRef(0);

  const limpio = useMemo(() => guion && paraGuardar(guion), [guion]);
  const texto = useMemo(() => JSON.stringify(limpio), [limpio]);
  const cambios = !!guion && texto !== guardado;
  control.current = { haySinGuardar: () => cambios };

  useEffect(() => {
    let vivo = true;
    pedir<{ guion: Guion; version: number }>('GET', `videos/${slug}`)
      .then((d) => {
        if (!vivo) return;
        setGuion(d.guion);
        setGuardado(JSON.stringify(paraGuardar(d.guion)));
        setVersion(d.version);
        setError('');
      })
      .catch((e) => vivo && setError(e.message));
    return () => {
      vivo = false;
    };
  }, [slug, descartes]);

  // La vista previa se actualiza sola; se repite al terminar una tarea porque puede haber voz nueva
  const terminada = tarea && tarea.estado !== 'corriendo' ? tarea.id : 0;
  useEffect(() => {
    if (!limpio) return;
    const yo = ++turno.current;
    const reloj = setTimeout(async () => {
      try {
        const p = await pedir<Previa>('POST', `previa/${slug}`, limpio);
        if (yo !== turno.current) return;
        setPrevia(p);
        setProblemas([]);
      } catch (e) {
        if (yo !== turno.current) return;
        setProblemas(e instanceof ErrorApi && e.detalle ? e.detalle.map(explicar) : [(e as Error).message]);
      }
    }, 450);
    return () => clearTimeout(reloj);
  }, [texto, slug, terminada, version]);

  useEffect(() => {
    if (tarea?.estado === 'lista' && tarea.tipo === 'render' && tarea.slug === slug) setVista('publicar');
  }, [terminada]);

  const guardar = useCallback(async () => {
    if (!limpio) return false;
    setOcupado(true);
    try {
      const r = await pedir<{ version: number }>('PUT', `videos/${slug}`, { guion: limpio, version });
      setVersion(r.version);
      setGuardado(JSON.stringify(limpio));
      setError('');
      alGuardar();
      return true;
    } catch (e) {
      setError(e instanceof ErrorApi && e.detalle ? `No se guardó. ${e.detalle.map(explicar).join('. ')}` : (e as Error).message);
      return false;
    } finally {
      setOcupado(false);
    }
  }, [limpio, slug, version, alGuardar]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (cambios && !ocupado) void guardar();
      }
    };
    const salir = (e: BeforeUnloadEvent) => {
      if (cambios) e.preventDefault();
    };
    window.addEventListener('keydown', tecla);
    window.addEventListener('beforeunload', salir);
    return () => {
      window.removeEventListener('keydown', tecla);
      window.removeEventListener('beforeunload', salir);
    };
  }, [cambios, ocupado, guardar]);

  const correr = async (tipo: string) => {
    if (cambios && !(await guardar())) return;
    setOcupado(true);
    try {
      alTarea(await pedir<Tarea>('POST', 'tarea', { tipo, slug }));
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
    setOcupado(false);
  };

  const canal = guion?.canal ?? 'codigo';
  const canalReal = guion && !guion.canal ? 'fiestas' : canal;
  const cargar = useCallback(() => COMPONENTES[canalReal](), [canalReal]);

  if (!guion)
    return (
      <main className="vacio">
        <h1>{error ? 'No se pudo abrir' : 'Abriendo…'}</h1>
        {error && <p>{error}</p>}
      </main>
    );

  const frames = previa ? framesPorBloque(previa.props.timing.duraciones) : [];
  const total = frames.reduce((a, f) => a + f, 0);
  const inicio = (i: number) => frames.slice(0, i).reduce((a, f) => a + f, 0);
  const ver = (i: number) => {
    if (i >= frames.length) return;
    // Un segundo adentro, cuando ya entró lo que se ve
    player.current?.pause();
    player.current?.seekTo(Math.min(total - 1, inicio(i) + FPS));
  };
  const corriendo = tarea?.estado === 'corriendo';
  const bloqueado = corriendo || ocupado;
  const estado = previa?.estado;
  const tieneVoz = !!previa?.props.timing.conAudio;

  const ponerEscena = (i: number, b: Bloque) => setGuion({ ...guion, escenas: guion.escenas.map((e, j) => (j === i ? b : e)) });
  const mover = (i: number, d: number) => {
    const escenas = [...guion.escenas];
    [escenas[i], escenas[i + d]] = [escenas[i + d], escenas[i]];
    setGuion({ ...guion, escenas });
  };
  const nueva = (): Bloque => {
    const { titulo, narracion, ...resto } = guion.escenas.at(-1) ?? { titulo: '', narracion: '' };
    // Fiestas y terror exigen ícono o escenario: la escena nueva hereda el de la última
    const base = canalReal === 'codigo' ? {} : { icono: resto.icono, escenario: resto.escenario, luz: resto.luz };
    return { titulo: 'Escena nueva', narracion: 'Escribe aquí lo que dice la voz.', ...sinVacios(base) };
  };
  const seg = (i: number) => previa?.props.timing.duraciones[i];
  const pasos = [
    { nombre: 'Guion', estado: cambios ? 'sin guardar' : 'guardado', listo: !cambios },
    { nombre: 'Voz', estado: tieneVoz ? 'lista' : estado?.voz === 'falta' ? 'falta' : 'cambió el texto', listo: tieneVoz },
    {
      nombre: 'Video',
      estado: estado?.video === 'lista' && !cambios ? 'listo' : estado?.video === 'falta' ? 'falta' : 'por actualizar',
      listo: estado?.video === 'lista' && !cambios,
    },
  ];

  return (
    <>
      <main className="editor">
        <div className="titulo">
          <h1>{guion.gancho.titulo || slug}</h1>
          <div className="fila">
            <div className="segmentos" role="group" aria-label="Sección">
              <button type="button" aria-pressed={vista === 'guion'} onClick={() => setVista('guion')}>
                Guion
              </button>
              <button type="button" aria-pressed={vista === 'publicar'} onClick={() => setVista('publicar')}>
                Publicar
              </button>
            </div>
            <button type="button" disabled={!cambios || bloqueado} onClick={() => void guardar()}>
              {cambios ? 'Guardar' : 'Guardado'}
            </button>
          </div>
        </div>

        {error && (
          <p className="aviso malo" role="alert">
            {error}{' '}
            {error.includes('fuera de esta página') && (
              <button type="button" className="texto" onClick={() => setDescartes((n) => n + 1)}>
                Descartar lo mío y recargar
              </button>
            )}
          </p>
        )}
        {problemas.length > 0 && (
          <ul className="aviso malo" role="alert">
            {problemas.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
        {problemas.length === 0 && !!previa?.avisos.length && (
          <details className="aviso">
            <summary>
              {previa.avisos.length} {previa.avisos.length === 1 ? 'detalle por revisar' : 'detalles por revisar'}
            </summary>
            <ul>
              {previa.avisos.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </details>
        )}

        {vista === 'publicar' ? (
          <Publicar guion={guion} slug={slug} estado={estado && { ...estado, video: cambios && estado.video === 'lista' ? 'vieja' : estado.video }} />
        ) : (
          <>
            <EditorBloque
              nombre="Gancho"
              bloque={guion.gancho}
              alCambiar={(b) => setGuion({ ...guion, gancho: b })}
              slug={slug}
              canal={canalReal}
              conVisual
              esEscena={false}
              segundos={seg(0)}
              alVer={() => ver(0)}
            />
            {guion.escenas.map((e, i) => (
              <EditorBloque
                key={i}
                nombre={`Escena ${i + 1}`}
                bloque={e}
                alCambiar={(b) => ponerEscena(i, b)}
                slug={slug}
                canal={canalReal}
                conVisual
                esEscena
                segundos={seg(i + 1)}
                alVer={() => ver(i + 1)}
                acciones={
                  <>
                    <button type="button" className="texto" disabled={i === 0} onClick={() => mover(i, -1)}>
                      Subir
                    </button>
                    <button type="button" className="texto" disabled={i === guion.escenas.length - 1} onClick={() => mover(i, 1)}>
                      Bajar
                    </button>
                    <button
                      type="button"
                      className="texto"
                      onClick={() => confirm(`¿Quitar "${e.titulo}"?`) && setGuion({ ...guion, escenas: guion.escenas.filter((_, j) => j !== i) })}
                    >
                      Quitar
                    </button>
                  </>
                }
              />
            ))}
            <button type="button" className="agregar" onClick={() => setGuion({ ...guion, escenas: [...guion.escenas, nueva()] })}>
              Agregar escena
            </button>
            <EditorBloque
              nombre="Cierre"
              bloque={guion.cierre}
              alCambiar={(b) => setGuion({ ...guion, cierre: b })}
              slug={slug}
              canal={canalReal}
              conVisual={false}
              esEscena={false}
              segundos={seg(frames.length - 1)}
              alVer={() => ver(frames.length - 1)}
            />
            <section className="bloque">
              <header>
                <h2>Para publicar</h2>
              </header>
              <Campo nombre="Descripción">{(id) => <Area id={id} valor={guion.descripcion} alCambiar={(v) => setGuion({ ...guion, descripcion: v })} />}</Campo>
              <Campo nombre="Hashtags" nota="Separados por espacios, máximo 8">
                {(id) => <input id={id} value={guion.hashtags.join(' ')} onChange={(e) => setGuion({ ...guion, hashtags: e.target.value.split(' ') })} />}
              </Campo>
              {canalReal !== 'fiestas' && (
                <>
                  <Campo nombre="Etiqueta sobre el título">
                    {(id) => <input id={id} value={guion.etiqueta ?? ''} onChange={(e) => setGuion({ ...guion, etiqueta: e.target.value })} />}
                  </Campo>
                  <Campo nombre="Título de la portada">
                    {(id) => <input id={id} value={guion.portada?.titulo ?? ''} onChange={(e) => setGuion({ ...guion, portada: { ...guion.portada, titulo: e.target.value } })} />}
                  </Campo>
                  <Campo nombre="Frase de la portada">
                    {(id) => <input id={id} value={guion.portada?.frase ?? ''} onChange={(e) => setGuion({ ...guion, portada: { ...guion.portada, frase: e.target.value } })} />}
                  </Campo>
                </>
              )}
            </section>
          </>
        )}
      </main>

      <aside className="previa" aria-label="Vista previa">
        <div className="pantalla">
          {previa && total > 0 ? (
            <Player
              ref={player}
              key={`${slug}-${canalReal}-${tieneVoz ? version : 0}`}
              lazyComponent={cargar}
              inputProps={previa.props}
              durationInFrames={total}
              fps={FPS}
              compositionWidth={1080}
              compositionHeight={1920}
              style={{ width: '100%', height: '100%' }}
              controls
              initialFrame={Math.min(total - 1, FPS)}
              errorFallback={({ error: e }) => <p className="aviso malo">No se pudo mostrar: {e.message}</p>}
            />
          ) : (
            <p className="nota">{problemas.length ? 'Corrige lo marcado para ver el video' : 'Preparando la vista previa…'}</p>
          )}
        </div>

        <ol className="pasos">
          {pasos.map((p) => (
            <li key={p.nombre} className={p.listo ? 'listo' : undefined}>
              <span>{p.nombre}</span>
              <span className="nota">{p.estado}</span>
            </li>
          ))}
        </ol>

        <div className="botones">
          {canalReal === 'terror' && (
            <button type="button" disabled={bloqueado || problemas.length > 0} onClick={() => void correr('imagenes')}>
              Generar imágenes
            </button>
          )}
          <button type="button" className={tieneVoz ? undefined : 'primario'} disabled={bloqueado || !previa || problemas.length > 0 || tieneVoz} onClick={() => void correr('voz')}>
            {tieneVoz ? 'Voz lista' : 'Generar voz'}
          </button>
          <button type="button" className={tieneVoz && !pasos[2].listo ? 'primario' : undefined} disabled={bloqueado || !tieneVoz || problemas.length > 0} onClick={() => void correr('render')}>
            {pasos[2].listo ? 'Volver a crear' : 'Crear video'}
          </button>
        </div>
        {previa && (
          <p className="nota">
            {tieneVoz
              ? `Dura ${(total / FPS).toFixed(0)} segundos.`
              : `Durará unos ${(total / FPS).toFixed(0)} segundos. La voz gasta hasta ${previa.caracteres.toLocaleString('es-MX')} caracteres de tu plan; los bloques sin cambios no se cobran.`}
          </p>
        )}
      </aside>
    </>
  );
};

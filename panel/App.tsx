import { useCallback, useEffect, useRef, useState } from 'react';
import { ResumenVideo, Tarea, pedir } from './api';
import { ControlEditor, Editor } from './Editor';

const CANALES: Record<string, string> = { codigo: 'Programación y noticias', terror: 'Terror', fiestas: 'Fiestas' };

const Nuevo = ({ tarea, alTarea, alCrear }: { tarea: Tarea | null; alTarea: (t: Tarea) => void; alCrear: (slug: string) => void }) => {
  const [entrada, setEntrada] = useState('');
  const [canal, setCanal] = useState('codigo');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const limpia = entrada.trim();
  const esEnlace = /^https?:\/\/\S+$/i.test(limpia);
  const bloqueado = !limpia || enviando || tarea?.estado === 'corriendo';

  const hacer = async (f: () => Promise<void>) => {
    setEnviando(true);
    setError('');
    try {
      await f();
    } catch (e) {
      setError((e as Error).message);
    }
    setEnviando(false);
  };
  const escribir = () =>
    hacer(async () => alTarea(await pedir<Tarea>('POST', 'tarea', { tipo: 'guion', ...(esEnlace ? { url: limpia } : { tema: limpia, canal }) })));
  const enBlanco = () => hacer(async () => alCrear((await pedir<{ slug: string }>('POST', 'videos', { tema: limpia })).slug));

  return (
    <main className="nuevo">
      <h1>Nuevo video</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!bloqueado) void escribir();
        }}
      >
        <label htmlFor="entrada">Pega un enlace o escribe el tema</label>
        <input id="entrada" autoFocus autoComplete="off" placeholder="https://github.com/… o qué es una API" value={entrada} onChange={(e) => setEntrada(e.target.value)} />
        {!esEnlace && (
          <>
            <label htmlFor="canal">Tipo de video</label>
            <select id="canal" value={canal} onChange={(e) => setCanal(e.target.value)}>
              <option value="codigo">Programación desde cero</option>
              <option value="avanzado">JavaScript avanzado</option>
              <option value="terror">Historia de terror</option>
              <option value="fiestas">Fiestas infantiles</option>
            </select>
          </>
        )}
        <p className="nota">
          {esEnlace
            ? 'Claude lee la página, baja sus imágenes y escribe el guion. Usa saldo de tu API.'
            : 'Claude escribe el guion (usa saldo de tu API), o empieza en blanco y escríbelo tú, sin costo.'}
        </p>
        {error && (
          <p className="aviso malo" role="alert">
            {error}
          </p>
        )}
        <div className="fila">
          <button type="submit" className="primario" disabled={bloqueado}>
            Escribir guion
          </button>
          {!esEnlace && canal === 'codigo' && (
            <button type="button" disabled={!limpia || enviando} onClick={() => void enBlanco()}>
              Empezar en blanco
            </button>
          )}
        </div>
      </form>
    </main>
  );
};

const BarraTarea = ({ tarea, alCancelar, alCerrar }: { tarea: Tarea; alCancelar: () => void; alCerrar: () => void }) => {
  const corriendo = tarea.estado === 'corriendo';
  const [, tic] = useState(0);
  useEffect(() => {
    if (!corriendo) return;
    const r = setInterval(() => tic((n) => n + 1), 1000);
    return () => clearInterval(r);
  }, [corriendo]);
  const s = Math.max(0, Math.round(((tarea.fin ?? Date.now()) - tarea.inicio) / 1000));
  const tiempo = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const final = { lista: 'Listo', error: 'No se pudo', cancelada: 'Cancelado', corriendo: '' }[tarea.estado];
  return (
    <div className={`tarea ${tarea.estado}`} role="status">
      <div className="tarea-fila">
        <strong>{corriendo ? tarea.nombre : `${final}: ${tarea.nombre.toLowerCase()}`}</strong>
        <span className="nota num">
          {corriendo && tarea.avance !== undefined && `${Math.round(tarea.avance * 100)}%, `}
          {tiempo}
        </span>
        {corriendo ? (
          <button type="button" className="texto" onClick={alCancelar}>
            Cancelar
          </button>
        ) : (
          <button type="button" className="texto" onClick={alCerrar}>
            Cerrar
          </button>
        )}
      </div>
      {corriendo && <progress value={tarea.avance} max={1} aria-label={tarea.nombre} />}
      {tarea.estado === 'error' && <p className="error">{[...tarea.log].reverse().find((l) => l.includes('\u2716'))?.replace('\u2716', '').trim() ?? tarea.log.at(-1)}</p>}
      <details>
        <summary>Ver detalle</summary>
        <pre>{tarea.log.slice(-60).join('\n') || 'Empezando…'}</pre>
      </details>
    </div>
  );
};

/** Tres tramos, como la barra de avance de los videos: guion, voz y video. */
const Avance = ({ v }: { v: ResumenVideo }) => {
  const voz = v.estado.voz === 'lista';
  const video = v.estado.video === 'lista';
  const texto = video ? 'Video listo' : v.estado.video === 'vieja' ? 'Video por actualizar' : voz ? 'Falta el video' : 'Falta la voz';
  return (
    <span className="avance">
      <i className="si" />
      <i className={voz ? 'si' : ''} />
      <i className={video ? 'si' : ''} />
      <span className="nota">{texto}</span>
    </span>
  );
};

export const App = () => {
  const [videos, setVideos] = useState<ResumenVideo[]>();
  const [error, setError] = useState('');
  const [busca, setBusca] = useState('');
  const [slug, setSlug] = useState(() => location.hash.slice(1));
  const [tarea, setTarea] = useState<Tarea | null>(null);
  const [cerrada, setCerrada] = useState(0);
  const [menu, setMenu] = useState(false);
  const control = useRef<ControlEditor | null>(null);
  const anterior = useRef<Tarea | null>(null);

  const cargar = useCallback(() => {
    pedir<ResumenVideo[]>('GET', 'videos')
      .then((v) => {
        setVideos(v);
        setError('');
      })
      .catch((e) => setError(e.message));
  }, []);
  useEffect(cargar, [cargar]);

  const abrir = useCallback((s: string) => {
    if (control.current?.haySinGuardar() && !confirm('Tienes cambios sin guardar. ¿Salir sin guardarlos?')) return;
    control.current = null;
    location.hash = s;
    setSlug(s);
    setMenu(false);
  }, []);

  // Estado de la tarea: cada segundo mientras corre, más despacio si no
  const corriendo = tarea?.estado === 'corriendo';
  useEffect(() => {
    let vivo = true;
    const mirar = () =>
      pedir<Tarea | null>('GET', 'tarea')
        .then((t) => {
          if (!vivo) return;
          const antes = anterior.current;
          anterior.current = t;
          setTarea(t);
          setError('');
          if (antes?.estado === 'corriendo' && t && t.estado !== 'corriendo') {
            cargar();
            if (t.tipo === 'guion' && t.estado === 'lista' && t.slug && !control.current?.haySinGuardar()) abrir(t.slug);
          }
        })
        .catch((e) => vivo && setError(e.message));
    void mirar();
    const r = setInterval(mirar, corriendo ? 1000 : 5000);
    return () => {
      vivo = false;
      clearInterval(r);
    };
  }, [corriendo, cargar, abrir]);

  const ponerTarea = (t: Tarea) => {
    anterior.current = t;
    setTarea(t);
  };
  const norma = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const lista = videos?.filter((v) => norma(`${v.titulo} ${v.tema} ${v.slug} ${CANALES[v.canal]}`).includes(norma(busca.trim())));

  return (
    <div className="marco">
      <nav className={menu ? 'lateral abierto' : 'lateral'} aria-label="Videos">
        <div className="marca-producto">
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M3 2v16h5.5a8 8 0 0 0 0-16z" fill="#fff" />
            <path d="M7 6.5v7l5-3.5z" fill="#0c0c0d" />
          </svg>
          <span>Estudio DevMorado</span>
          <button type="button" className="texto menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
            {menu ? 'Cerrar' : 'Videos'}
          </button>
        </div>
        <div className="lateral-cuerpo">
          <button type="button" className={slug ? 'primario' : undefined} onClick={() => abrir('')}>
            Nuevo video
          </button>
          <input type="search" aria-label="Buscar video" placeholder="Buscar" value={busca} onChange={(e) => setBusca(e.target.value)} />
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <ul className="videos">
            {lista?.map((v) => (
              <li key={v.slug}>
                <button type="button" aria-current={v.slug === slug ? 'page' : undefined} onClick={() => v.slug !== slug && abrir(v.slug)}>
                  <span className="video-titulo">{v.titulo}</span>
                  <Avance v={v} />
                </button>
              </li>
            ))}
          </ul>
          {lista?.length === 0 && <p className="nota">{busca ? 'Ningún video coincide' : 'Aún no hay videos'}</p>}
          {!videos && !error && <p className="nota">Cargando…</p>}
        </div>
      </nav>

      {slug ? (
        <Editor key={slug} slug={slug} tarea={tarea} alTarea={ponerTarea} alGuardar={cargar} control={control} />
      ) : (
        <Nuevo
          tarea={tarea}
          alTarea={ponerTarea}
          alCrear={(s) => {
            cargar();
            abrir(s);
          }}
        />
      )}

      {tarea && tarea.id !== cerrada && (
        <BarraTarea tarea={tarea} alCancelar={() => pedir<Tarea>('DELETE', 'tarea').then(ponerTarea, (e) => setError(e.message))} alCerrar={() => setCerrada(tarea.id)} />
      )}
    </div>
  );
};

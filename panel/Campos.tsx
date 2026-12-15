import { ReactNode, useEffect, useId, useRef, useState } from 'react';
import { subir } from './api';
import { OPCIONES, TIPOS_LINEA, nombreDe } from './plantillas';

export const Campo = ({ nombre, nota, children }: { nombre: string; nota?: ReactNode; children: (id: string) => ReactNode }) => {
  const id = useId();
  return (
    <div className="campo">
      <div className="campo-cabeza">
        <label htmlFor={id}>{nombre}</label>
        {nota && <span className="nota">{nota}</span>}
      </div>
      {children(id)}
    </div>
  );
};

/** Área de texto que crece con lo que se escribe. */
export const Area = ({ valor, alCambiar, codigo, filas = 2, ...resto }: { filas?: number; id?: string; valor: string; alCambiar: (v: string) => void; codigo?: boolean; placeholder?: string }) => {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const ajustar = () => {
      const t = ref.current;
      if (!t) return;
      t.style.height = 'auto';
      t.style.height = `${t.scrollHeight + 2}px`;
    };
    ajustar();
    // Cambia de alto al cambiar de ancho o al cargar la letra
    const ojo = new ResizeObserver(ajustar);
    if (ref.current?.parentElement) ojo.observe(ref.current.parentElement);
    return () => ojo.disconnect();
  }, [valor]);
  return <textarea ref={ref} rows={filas} className={codigo ? 'codigo' : undefined} spellCheck={!codigo} value={valor} onChange={(e) => alCambiar(e.target.value)} {...resto} />;
};

const esClip = (src: string) => /\.(mp4|webm|mov)$/i.test(src);

const Medio = ({ id, valor, alCambiar, slug }: { id: string; valor: string; alCambiar: (v: string) => void; slug: string }) => {
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState('');
  const recibir = async (f?: File) => {
    if (!f) return;
    setSubiendo(true);
    setError('');
    try {
      alCambiar((await subir(slug, f)).src);
    } catch (e: any) {
      setError(e.message);
    }
    setSubiendo(false);
  };
  const url = '/' + valor.split('/').map(encodeURIComponent).join('/');
  return (
    <div
      className="medio"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        void recibir(e.dataTransfer.files[0]);
      }}
    >
      {valor && (esClip(valor) ? <video src={url} muted preload="metadata" /> : <img src={url} alt="" />)}
      <div className="medio-datos">
        {valor && <span className="nota ruta">{valor}</span>}
        <label className="boton" htmlFor={id}>
          {subiendo ? 'Subiendo…' : valor ? 'Cambiar archivo' : 'Elegir archivo'}
        </label>
        <input
          id={id}
          className="oculto"
          type="file"
          accept=".png,.jpg,.jpeg,.webp,.mp4,.webm,.mov"
          onChange={(e) => {
            void recibir(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        {error && <span className="error">{error}</span>}
      </div>
    </div>
  );
};

const LARGOS = new Set(['texto', 'resumen', 'titular', 'prompt', 'respuesta', 'descripcion', 'mensaje']);

/** Copia de una forma con todo vacío, para agregar un elemento a una lista. */
const vaciar = (f: any): any =>
  Array.isArray(f) ? [] : f && typeof f === 'object' ? Object.fromEntries(Object.entries(f).map(([k, v]) => [k, vaciar(v)])) : typeof f === 'number' ? undefined : '';

type Props = { valor: any; forma?: any; alCambiar: (v: any) => void; slug: string; tipo?: string; omitir?: string[] };

/** Formulario de un objeto cualquiera: muestra los campos de `forma` más los que ya traiga el guion. */
export const Objeto = ({ valor, forma = {}, alCambiar, slug, tipo, omitir = [] }: Props) => {
  const claves = [...new Set([...Object.keys(forma), ...Object.keys(valor ?? {})])].filter((k) => !omitir.includes(k));
  return (
    <div className="objeto">
      {claves.map((k) => (
        <Valor key={k} clave={k} valor={valor?.[k]} forma={forma[k]} slug={slug} tipo={tipo} alCambiar={(v) => alCambiar({ ...valor, [k]: v })} />
      ))}
    </div>
  );
};

const Valor = ({ clave, valor, forma, alCambiar, slug, tipo }: { clave: string; valor: any; forma: any; alCambiar: (v: any) => void; slug: string; tipo?: string }) => {
  const muestra = forma ?? valor;
  const nombre = nombreDe(clave);

  if (Array.isArray(muestra)) {
    const lista: any[] = valor ?? [];
    const formaItem = forma?.[0] ?? lista[0] ?? '';
    const poner = (i: number, v: any) => alCambiar(lista.map((x, j) => (j === i ? v : x)));
    return (
      <fieldset className="lista">
        <legend>{nombre}</legend>
        {lista.map((x, i) => (
          <div className="lista-fila" key={i}>
            {formaItem && typeof formaItem === 'object' ? (
              <Objeto valor={x} forma={formaItem} slug={slug} tipo={tipo} alCambiar={(v) => poner(i, v)} />
            ) : (
              <input aria-label={`${nombre}, ${i + 1}`} value={x ?? ''} onChange={(e) => poner(i, typeof formaItem === 'number' ? Number(e.target.value) : e.target.value)} />
            )}
            <button type="button" className="texto" aria-label={`Quitar de ${nombre}`} onClick={() => alCambiar(lista.filter((_, j) => j !== i))}>
              Quitar
            </button>
          </div>
        ))}
        <button type="button" className="texto" onClick={() => alCambiar([...lista, vaciar(formaItem)])}>
          Agregar a {nombre.toLowerCase()}
        </button>
      </fieldset>
    );
  }

  if (muestra && typeof muestra === 'object') {
    return (
      <fieldset className="lista">
        <legend>{nombre}</legend>
        <Objeto valor={valor ?? {}} forma={forma} slug={slug} tipo={tipo} alCambiar={alCambiar} />
      </fieldset>
    );
  }

  if (clave === 'src' || clave === 'imagen' || clave === 'junto') return <Campo nombre={nombre}>{(id) => <Medio id={id} valor={valor ?? ''} alCambiar={alCambiar} slug={slug} />}</Campo>;

  if (typeof muestra === 'boolean')
    return (
      <label className="marca">
        <input type="checkbox" checked={!!valor} onChange={(e) => alCambiar(e.target.checked)} /> {nombre}
      </label>
    );

  const opciones = clave === 'tipo' && tipo ? TIPOS_LINEA[tipo] : OPCIONES[clave];
  if (opciones)
    return (
      <Campo nombre={nombre}>
        {(id) => (
          <select id={id} value={valor ?? ''} onChange={(e) => alCambiar(e.target.value)}>
            <option value="">Ninguno</option>
            {[...new Set([...opciones, ...(valor ? [valor] : [])])].map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        )}
      </Campo>
    );

  if (typeof muestra === 'number')
    return (
      <Campo nombre={nombre} nota={clave === 'destacar' ? '0 es el primero' : undefined}>
        {(id) => <input id={id} type="number" step="any" value={valor ?? ''} onChange={(e) => alCambiar(e.target.value === '' ? undefined : Number(e.target.value))} />}
      </Campo>
    );

  return (
    <Campo nombre={nombre}>
      {(id) =>
        clave === 'codigo' || LARGOS.has(clave) ? (
          <Area id={id} filas={1} codigo={clave === 'codigo'} valor={valor ?? ''} alCambiar={alCambiar} />
        ) : (
          <input id={id} value={valor ?? ''} onChange={(e) => alCambiar(e.target.value)} />
        )
      }
    </Campo>
  );
};

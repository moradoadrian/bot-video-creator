export type EstadoPaso = 'falta' | 'vieja' | 'lista';
export type Estado = { voz: EstadoPaso; video: EstadoPaso; portada: EstadoPaso; versionVideo: number; versionPortada: number };
export type Canal = 'codigo' | 'terror' | 'fiestas';
export type ResumenVideo = { slug: string; titulo: string; tema: string; canal: Canal; fecha: number; estado: Estado };
export type Tarea = {
  id: number;
  tipo: string;
  slug?: string;
  nombre: string;
  estado: 'corriendo' | 'lista' | 'error' | 'cancelada';
  log: string[];
  avance?: number;
  inicio: number;
  fin?: number;
};
export type Problema = { ruta: (string | number)[]; codigo: string; mensaje: string; maximo?: number; minimo?: number; origen?: string };
/** El guion se edita como JSON suelto: el servidor lo valida con los mismos esquemas que usan los scripts. */
export type Bloque = { titulo: string; narracion: string; [k: string]: any };
export type Guion = { canal?: Canal; slug: string; gancho: Bloque; escenas: Bloque[]; cierre: Bloque; descripcion: string; hashtags: string[]; [k: string]: any };
export type Previa = { props: { guion: any; timing: { duraciones: number[]; conAudio: boolean }; marca: any }; avisos: string[]; estado: Estado; caracteres: number };

export class ErrorApi extends Error {
  constructor(
    public estado: number,
    mensaje: string,
    public detalle?: Problema[],
  ) {
    super(mensaje);
  }
}

export const pedir = async <T,>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> => {
  let r: Response;
  try {
    const esArchivo = cuerpo instanceof Blob;
    r = await fetch('/api/' + ruta, {
      method: metodo,
      headers: { 'x-panel': '1', ...(cuerpo !== undefined && !esArchivo ? { 'content-type': 'application/json' } : {}) },
      body: cuerpo === undefined ? undefined : esArchivo ? cuerpo : JSON.stringify(cuerpo),
    });
  } catch {
    throw new ErrorApi(0, 'Sin conexión con el panel. Revisa que siga abierta la ventana de npm run panel.');
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new ErrorApi(r.status, data.error ?? 'Algo salió mal', data.detalle);
  return data;
};

export const subir = (slug: string, archivo: File) => pedir<{ src: string }>('POST', `medios/${slug}?nombre=${encodeURIComponent(archivo.name)}`, archivo);

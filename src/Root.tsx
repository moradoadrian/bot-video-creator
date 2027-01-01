import React from 'react';
import { CalculateMetadataFunction, Composition } from 'remotion';
import { CodigoVideo } from './CodigoVideo';
import { FiestaVideo, FPS, framesPorBloque } from './FiestaVideo';
import { Portada } from './Portada';
import { PortadaTerror } from './PortadaTerror';
import { PersonajePoses } from './PersonajePoses';
import { TerrorVideo } from './TerrorVideo';
import { DURACION_NAVIDAD, Navidad } from './Navidad';
import { PortadaNavidad } from './PortadaNavidad';
import { OracionVideo } from './OracionVideo';
import { PortadaOracion } from './PortadaOracion';
import { ComediaDemo, DURACION_COMEDIA_DEMO, FPS_COMEDIA } from './ComediaDemo';
import { ComediaVideo } from './ComediaVideo';
import { PortadaComedia } from './PortadaComedia';
import { CerrajeriaVideo } from './CerrajeriaVideo';
import { PortadaCerrajeria } from './PortadaCerrajeria';
import { DURACION_SAVIA, FPS_SAVIA, SaviaPromo } from './SaviaPromo';
import { CerrajeriaProps, CodigoProps, ComediaProps, GuionCerrajeria, GuionCodigo, GuionComedia, GuionFiestas, GuionOracion, GuionTerror, OracionProps, TerrorProps, Timing, VideoProps } from './types';
import guionCodigo from '../content/el-ciclo-for-en-javascript-explicado-facil/guion.json';
import marca from '../config/marca.json';
import marcaCodigo from '../config/marca-codigo.json';
import guionTerror from '../content/demo-terror/guion.json';
import marcaTerror from '../config/marca-terror.json';
import guionOracion from '../content/demo-oracion/guion.json';
import marcaOracion from '../config/marca-oracion.json';
import guionComedia from '../content/demo-comedia/guion.json';
import marcaComedia from '../config/marca-comedia.json';
import guionCerrajeria from '../content/secretos-mecanicos-de-una-cerradura/guion.json';
import marcaCerrajeria from '../config/marca-cerrajeria.json';

// Solo para abrir la plantilla en Studio; render.ts siempre pasa el guion real.
const guionFiestas: GuionFiestas = {
  slug: 'plantilla-fiestas',
  tema: 'Plantilla de fiestas',
  gancho: { titulo: 'Plantilla de fiestas', narracion: 'Vista previa de la plantilla.' },
  escenas: [],
  cierre: { titulo: 'Fin de la vista previa', narracion: 'Vista previa de la plantilla.' },
  descripcion: '',
  hashtags: [],
};

// Sin audio: duraciones estimadas (~15 caracteres por segundo)
const estimado = (g: { gancho: { narracion: string }; escenas: { narracion: string }[]; cierre: { narracion: string } }): Timing => ({
  conAudio: false,
  duraciones: [g.gancho.narracion, ...g.escenas.map((e) => e.narracion), g.cierre.narracion].map((t) =>
    Math.max(2.5, t.length / 15),
  ),
});

const calcular = <P extends { timing: Timing }>(): CalculateMetadataFunction<P> => ({ props }) => ({
  durationInFrames: framesPorBloque(props.timing.duraciones).reduce((a, b) => a + b, 0),
});

const calcularComedia: CalculateMetadataFunction<ComediaProps> = ({ props }) => {
  const escenas = [props.guion.gancho, ...props.guion.escenas];
  const durs = props.timing.duraciones.map((d, i) => d + (i < escenas.length ? (escenas[i].pausaAntes ?? 0) : 0));
  return { durationInFrames: framesPorBloque(durs).reduce((a, b) => a + b, 0) };
};

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="FiestaVideo"
      component={FiestaVideo}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={FPS * 60}
      defaultProps={{ guion: guionFiestas as GuionFiestas, timing: estimado(guionFiestas), marca }}
      calculateMetadata={calcular<VideoProps>()}
    />
    <Composition
      id="CodigoVideo"
      component={CodigoVideo}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={FPS * 60}
      defaultProps={{ guion: guionCodigo as GuionCodigo, timing: estimado(guionCodigo), marca: marcaCodigo }}
      calculateMetadata={calcular<CodigoProps>()}
    />
    <Composition
      id="TerrorVideo"
      component={TerrorVideo}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={FPS * 60}
      defaultProps={{ guion: guionTerror as GuionTerror, timing: estimado(guionTerror), marca: marcaTerror }}
      calculateMetadata={calcular<TerrorProps>()}
    />
    <Composition
      id="OracionVideo"
      component={OracionVideo}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={FPS * 60}
      defaultProps={{ guion: guionOracion as GuionOracion, timing: estimado(guionOracion), marca: marcaOracion }}
      calculateMetadata={calcular<OracionProps>()}
    />
    <Composition
      id="PortadaOracion"
      component={PortadaOracion}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={1}
      defaultProps={{ guion: guionOracion as GuionOracion, marca: marcaOracion }}
    />
    <Composition id="Navidad" component={Navidad} width={1080} height={1920} fps={FPS} durationInFrames={DURACION_NAVIDAD} />
    <Composition id="SaviaPromo" component={SaviaPromo} width={1080} height={1920} fps={FPS_SAVIA} durationInFrames={DURACION_SAVIA} />
    <Composition id="ComediaDemo" component={ComediaDemo} width={1080} height={1920} fps={FPS_COMEDIA} durationInFrames={DURACION_COMEDIA_DEMO} />
    <Composition
      id="ComediaVideo"
      component={ComediaVideo}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={FPS * 60}
      defaultProps={{ guion: guionComedia as GuionComedia, timing: estimado(guionComedia), marca: marcaComedia }}
      calculateMetadata={calcularComedia}
    />
    <Composition
      id="PortadaComedia"
      component={PortadaComedia}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={1}
      defaultProps={{ guion: guionComedia as GuionComedia, marca: marcaComedia }}
    />
    <Composition
      id="CerrajeriaVideo"
      component={CerrajeriaVideo}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={FPS * 80}
      defaultProps={{ guion: guionCerrajeria as GuionCerrajeria, timing: estimado(guionCerrajeria), marca: marcaCerrajeria }}
      calculateMetadata={calcular<CerrajeriaProps>()}
    />
    <Composition
      id="PortadaCerrajeria"
      component={PortadaCerrajeria}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={1}
      defaultProps={{ guion: guionCerrajeria as GuionCerrajeria, marca: marcaCerrajeria }}
    />
    <Composition id="PortadaNavidad" component={PortadaNavidad} width={1080} height={1920} fps={FPS} durationInFrames={1} />
    <Composition id="PersonajePoses" component={PersonajePoses} width={720} height={720} fps={FPS} durationInFrames={FPS * 11} />
    <Composition
      id="Portada"
      component={Portada}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={1}
      defaultProps={{ guion: guionCodigo as GuionCodigo, marca: marcaCodigo }}
    />
    <Composition
      id="PortadaTerror"
      component={PortadaTerror}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={1}
      defaultProps={{ guion: guionTerror as GuionTerror, marca: marcaTerror }}
    />
  </>
);

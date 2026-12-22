import React from 'react';
import {
  AirplaneTilt,
  ArrowsLeftRight,
  Broadcast,
  CellTower,
  CheckCircle,
  Clock,
  Cloud,
  Code,
  Cpu,
  CursorClick,
  Database,
  DownloadSimple,
  Drop,
  GearSix,
  HardDrives,
  Headphones,
  Image as ImageIcon,
  Lightning,
  List,
  ListChecks,
  LockKey,
  Monitor,
  MusicNotes,
  NotePencil,
  ShieldCheck,
  ShoppingCart,
  SkipForward,
  SlidersHorizontal,
  Sparkle,
  Stack,
  TerminalWindow,
  User,
  UsersThree,
  Warning,
  WifiSlash,
  type Icon as PhosphorIcon,
} from '@phosphor-icons/react';
import {
  siAndroid,
  siAngular,
  siAnthropic,
  siApple,
  siArchlinux,
  siClaude,
  siCloudflare,
  siDiscord,
  siDocker,
  siElectron,
  siFirebase,
  siFirefox,
  siGit,
  siGithub,
  siGo,
  siGoogle,
  siGooglechrome,
  siIos,
  siJavascript,
  siKotlin,
  siKubernetes,
  siLinux,
  siMeta,
  siMongodb,
  siNextdotjs,
  siNodedotjs,
  siNvidia,
  siPhp,
  siPostgresql,
  siPython,
  siReact,
  siRedis,
  siRust,
  siSpotify,
  siSupabase,
  siSwift,
  siTailwindcss,
  siTelegram,
  siTwitch,
  siTypescript,
  siUbuntu,
  siVite,
  siVuedotjs,
  siYoutube,
  siYoutubemusic,
  siFortnite,
  siUnrealengine,
  siEpicgames,
  siCplusplus,
  type SimpleIcon,
} from 'simple-icons';
import { FONDO } from '../temaCodigo';
import { IconoCodigo } from '../types';

/** Mapeo de los 25 íconos del esquema a Phosphor Duotone. */
const PHOSPHOR_POR_TIPO: Record<IconoCodigo, PhosphorIcon> = {
  pantalla: Monitor,
  servidor: HardDrives,
  'base-datos': Database,
  api: ArrowsLeftRight,
  cursor: CursorClick,
  imagen: ImageIcon,
  formulario: NotePencil,
  menu: List,
  engrane: GearSix,
  escudo: ShieldCheck,
  lista: ListChecks,
  capas: Stack,
  check: CheckCircle,
  carrito: ShoppingCart,
  codigo: Code,
  rayo: Lightning,
  gota: Drop,
  usuario: User,
  nube: Cloud,
  candado: LockKey,
  avion: AirplaneTilt,
  torre: CellTower,
  alerta: Warning,
  reloj: Clock,
  antena: Broadcast,
};

/** Logos oficiales de marcas/tecnologías (tree-shakeable de simple-icons). */
const MARCAS: [RegExp, SimpleIcon][] = [
  [/\byoutube\s*music\b/i, siYoutubemusic],
  [/\bfortnite\b/i, siFortnite],
  [/\bunreal\b/i, siUnrealengine],
  [/\bepic\s*games\b/i, siEpicgames],
  [/c\+\+|\.cpp\b/i, siCplusplus],
  [/\bspotify\b/i, siSpotify],
  [/\belectron\b/i, siElectron],
  [/\brust\b/i, siRust],
  [/\bgithub\b/i, siGithub],
  [/\bchrome\b/i, siGooglechrome],
  [/\bfirefox\b/i, siFirefox],
  [/\bclaude\b/i, siClaude],
  [/\banthropic\b/i, siAnthropic],
  [/\bapple\b|\bmacos\b|\biphone\b/i, siApple],
  [/\bios\b/i, siIos],
  [/\bandroid\b/i, siAndroid],
  [/\bpython\b/i, siPython],
  [/\btypescript\b/i, siTypescript],
  [/\bjavascript\b|\bjs\b/i, siJavascript],
  [/\bnode(?:\.js|js)?\b/i, siNodedotjs],
  [/\bnext(?:\.js|js)?\b/i, siNextdotjs],
  [/\breact\b/i, siReact],
  [/\bvue(?:\.js|js)?\b/i, siVuedotjs],
  [/\bangular\b/i, siAngular],
  [/\btailwind\b/i, siTailwindcss],
  [/\bvite\b/i, siVite],
  [/\bdocker\b/i, siDocker],
  [/\bkubernetes\b|\bk8s\b/i, siKubernetes],
  [/\blinux\b/i, siLinux],
  [/\bubuntu\b/i, siUbuntu],
  [/\barch\s*linux\b/i, siArchlinux],
  [/\btelegram\b/i, siTelegram],
  [/\bdiscord\b/i, siDiscord],
  [/\btwitch\b/i, siTwitch],
  [/\byoutube\b/i, siYoutube],
  [/\bmeta\b/i, siMeta],
  [/\bnvidia\b/i, siNvidia],
  [/\bgoogle\b/i, siGoogle],
  [/\bphp\b/i, siPhp],
  [/\bpostgres(?:ql)?\b/i, siPostgresql],
  [/\bmongodb\b/i, siMongodb],
  [/\bredis\b/i, siRedis],
  [/\bsupabase\b/i, siSupabase],
  [/\bfirebase\b/i, siFirebase],
  [/\bcloudflare\b/i, siCloudflare],
  [/\bswift\b/i, siSwift],
  [/\bkotlin\b/i, siKotlin],
  [/\bgolang\b/i, siGo],
  [/\bgit\b/i, siGit],
];

/** Refinamiento semántico con Phosphor Duotone para conceptos que antes caían en íconos genéricos. */
const CONTEXTO_PHOSPHOR: [RegExp, PhosphorIcon][] = [
  [/ecualizador|bandas|presets/i, SlidersHorizontal],
  [/escuchar\s+juntos|juntos|personas|equipo|comunidad/i, UsersThree],
  [/sin\s+internet|offline|sin\s+conexi[oó]n/i, WifiSlash],
  [/descarg/i, DownloadSimple],
  [/salta|saltar|omitir|skip/i, SkipForward],
  [/aud[ií]fonos|sonido|audio/i, Headphones],
  [/m[uú]sica|canci[oó]n|playlist|karaoke|letras/i, MusicNotes],
  [/terminal|consola|comando|cli/i, TerminalWindow],
  [/inteligencia\s+artificial|\bia\b|agente|prompt|llm/i, Sparkle],
  [/procesador|chip|cpu|gpu|memoria|ram/i, Cpu],
];

const limpiarAcentos = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export const buscarMarca = (texto?: string): SimpleIcon | null => {
  if (!texto) return null;
  const limpio = limpiarAcentos(texto);
  for (const [re, icono] of MARCAS) {
    if (re.test(limpio)) return icono;
  }
  return null;
};

const buscarContexto = (texto?: string): PhosphorIcon | null => {
  if (!texto) return null;
  for (const [re, Icono] of CONTEXTO_PHOSPHOR) {
    if (re.test(texto)) return Icono;
  }
  return null;
};

/** Logo vectorial de una marca tecnológica (de simple-icons). */
export const LogoMarca: React.FC<{ icono: SimpleIcon; color: string; size: number }> = ({ icono, color, size }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color} aria-label={icono.title}>
    <path d={icono.path} />
  </svg>
);

export const IconoCodigoVista: React.FC<{ tipo: IconoCodigo; color: string; size: number; contexto?: string }> = ({
  tipo,
  color,
  size,
  contexto,
}) => {
  const marca = buscarMarca(contexto);
  if (marca) return <LogoMarca icono={marca} color={color} size={size * 0.92} />;
  const Semantico = buscarContexto(contexto);
  const Componente = Semantico ?? PHOSPHOR_POR_TIPO[tipo] ?? Code;
  return <Componente size={size} color={color} weight="duotone" />;
};

/**
 * Medallón Dark Glass translúcido con brillo del color de acento e ícono Phosphor Duotone
 * (o logo vectorial oficial si el texto menciona una tecnología/marca conocida).
 */
export const IconoCirculo: React.FC<{ tipo?: IconoCodigo; fondo: string; tinta: string; size: number; contexto?: string }> = ({
  tipo,
  fondo,
  tinta,
  size,
  contexto,
}) => {
  const enBannerClaro = fondo === FONDO;
  const colorIcono = enBannerClaro ? tinta : fondo;
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.34,
        background: enBannerClaro
          ? FONDO
          : `linear-gradient(145deg, ${fondo}38 0%, ${fondo}14 100%)`,
        border: enBannerClaro
          ? '1.5px solid rgba(244, 241, 255, 0.2)'
          : `1.5px solid ${fondo}7A`,
        boxShadow: enBannerClaro
          ? '0 10px 24px rgba(0, 0, 0, 0.35)'
          : `inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 12px 28px ${fondo}2E`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flex: `0 0 ${size}px`,
        boxSizing: 'border-box',
      }}
    >
      {(tipo || contexto) && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            filter: enBannerClaro ? 'none' : `drop-shadow(0 0 10px ${fondo}55)`,
          }}
        >
          <IconoCodigoVista tipo={tipo ?? 'codigo'} color={colorIcono} size={size * 0.58} contexto={contexto} />
        </div>
      )}
    </div>
  );
};

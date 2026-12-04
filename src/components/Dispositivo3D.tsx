/**
 * Escena 3D real en WebGL con @remotion/three + @react-three/drei:
 * Un dispositivo (laptop, tablet o celular) con chasis metálico oscuro y reflejos de estudio
 * procedurales (<Environment> + <Lightformer>, 100% offline) mostrando una captura real en pantalla.
 */
import { Environment, Lightformer, RoundedBox } from '@react-three/drei';
import { ThreeCanvas } from '@remotion/three';
import React, { useEffect, useState } from 'react';
import { continueRender, delayRender, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import * as THREE from 'three';
import { TENUE, TEXTO, TINTA, TITULO } from '../temaCodigo';
import { Visual } from '../types';

const ANCHO = 885;
const ALTO = 900;

type Forma = 'laptop' | 'tablet' | 'celular';

/** Carga la captura como textura WebGL avisando a Remotion para que nunca salga un cuadro vacío. */
const useTexturaRemotion = (src: string) => {
  const [textura, setTextura] = useState<THREE.Texture | null>(null);
  const [handle] = useState(() => delayRender(`textura-3d-${src}`));

  useEffect(() => {
    let cancelado = false;
    const loader = new THREE.TextureLoader();
    loader.load(
      src,
      (tex) => {
        if (cancelado) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        setTextura(tex);
        continueRender(handle);
      },
      undefined,
      () => {
        if (!cancelado) continueRender(handle);
      },
    );
    return () => {
      cancelado = true;
    };
  }, [src, handle]);

  return textura;
};

const MallaDispositivo: React.FC<{ forma: Forma; textura: THREE.Texture | null; acento: string }> = ({
  forma,
  textura,
  acento,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const entra = spring({ frame: frame + 4, fps, config: { damping: 16, stiffness: 120 } });
  const giroY = (1 - entra) * -0.85 + Math.sin(t * 0.75) * 0.24;
  const giroX = (forma === 'laptop' ? 0.14 : 0.06) + (1 - entra) * 0.32 + Math.cos(t * 0.55) * 0.05;
  const flota = Math.sin(t * 1.25) * 0.1 + (1 - entra) * -0.9;

  // Dimensiones por forma de dispositivo
  const pantalla =
    forma === 'celular'
      ? { w: 2.05, h: 4.1, z: 0.16, r: 0.22 }
      : forma === 'tablet'
        ? { w: 4.3, h: 2.95, z: 0.14, r: 0.18 }
        : { w: 4.4, h: 2.75, z: 0.11, r: 0.12 };

  const margen = forma === 'celular' ? 0.14 : 0.18;

  return (
    <group rotation={[giroX, giroY, 0]} position={[0, flota + (forma === 'laptop' ? 0.78 : 0.35), 0]} scale={0.78 + 0.14 * entra}>
      {/* Chasis principal metálico oscuro */}
      <RoundedBox args={[pantalla.w, pantalla.h, pantalla.z]} radius={pantalla.r} smoothness={4}>
        <meshStandardMaterial color="#2C2652" metalness={0.74} roughness={0.2} />
      </RoundedBox>

      {/* Marco fino luminoso alrededor de la pantalla */}
      <mesh position={[0, 0, pantalla.z / 2 + 0.002]}>
        <planeGeometry args={[pantalla.w - margen * 0.85, pantalla.h - margen * 0.85]} />
        <meshStandardMaterial color="#0A0816" roughness={0.18} metalness={0.2} />
      </mesh>

      {/* Pantalla emisiva con la captura real */}
      <mesh position={[0, 0, pantalla.z / 2 + 0.008]}>
        <planeGeometry args={[pantalla.w - margen * 1.25, pantalla.h - margen * 1.25]} />
        {textura ? (
          <meshBasicMaterial map={textura} toneMapped={false} />
        ) : (
          <meshStandardMaterial color="#15122A" emissive={acento} emissiveIntensity={0.2} />
        )}
      </mesh>

      {/* Base de teclado si es laptop */}
      {forma === 'laptop' && (
        <group position={[0, -pantalla.h / 2 - 0.04, 1.38]} rotation={[0.04, 0, 0]}>
          <RoundedBox args={[pantalla.w + 0.24, 0.12, 2.8]} radius={0.04} smoothness={3}>
            <meshStandardMaterial color="#362F64" metalness={0.76} roughness={0.22} />
          </RoundedBox>
          {/* Zona teclado oscura */}
          <mesh position={[0, 0.062, -0.25]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[pantalla.w - 0.35, 1.4]} />
            <meshStandardMaterial color="#120E26" roughness={0.5} metalness={0.2} />
          </mesh>
          {/* Trackpad sutil */}
          <mesh position={[0, 0.062, 0.86]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.35, 0.72]} />
            <meshStandardMaterial color="#241F44" roughness={0.25} metalness={0.55} />
          </mesh>
          {/* Luz de acento sutil en el borde frontal */}
          <mesh position={[0, 0.01, 1.41]}>
            <boxGeometry args={[1.1, 0.028, 0.02]} />
            <meshStandardMaterial color={acento} emissive={acento} emissiveIntensity={2.0} />
          </mesh>
        </group>
      )}

      {/* Isla dinámica si es celular */}
      {forma === 'celular' && (
        <mesh position={[0, pantalla.h / 2 - 0.28, pantalla.z / 2 + 0.012]}>
          <boxGeometry args={[0.62, 0.13, 0.01]} />
          <meshBasicMaterial color="#05040C" />
        </mesh>
      )}
    </group>
  );
};

export const Dispositivo3D: React.FC<{
  v: Extract<Visual, { tipo: 'dispositivo3d' }>;
  acento: string;
  paleta: string[];
}> = ({ v, acento, paleta }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const src = staticFile(v.imagen);
  const textura = useTexturaRemotion(src);
  const sTexto = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 17, stiffness: 180 } });
  const forma: Forma = v.forma ?? 'laptop';

  return (
    <div style={{ position: 'relative', width: ANCHO, height: ALTO }}>
      {/* Aura luminosa detrás del dispositivo 3D */}
      <div
        style={{
          position: 'absolute',
          left: ANCHO / 2 - 340,
          top: ALTO / 2 - 320,
          width: 680,
          height: 620,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${acento}33 0%, ${paleta[0] ?? acento}14 42%, transparent 72%)`,
          pointerEvents: 'none',
        }}
      />

      <ThreeCanvas width={ANCHO} height={ALTO} camera={{ position: [0, 0.35, 8.2], fov: 34 }} style={{ position: 'absolute', inset: 0 }}>
        <ambientLight intensity={0.45} />
        <directionalLight position={[4, 6, 6]} intensity={1.7} color="#F4F1FF" />
        <pointLight position={[-5, 2, 3]} intensity={24} color={acento} />
        <pointLight position={[5, -2, -2]} intensity={20} color="#B79CFF" />
        {/* Estudio procedural 100% offline para reflejos reales sobre el chasis metálico */}
        <Environment resolution={256}>
          <Lightformer form="rect" intensity={2.2} color="#F4F1FF" position={[0, 6, 4]} scale={[10, 2, 1]} target={[0, 0, 0]} />
          <Lightformer form="rect" intensity={2.6} color={acento} position={[-6, 1, 2]} scale={[3, 8, 1]} target={[0, 0, 0]} />
          <Lightformer form="rect" intensity={2.0} color="#B79CFF" position={[6, -1, -2]} scale={[3, 8, 1]} target={[0, 0, 0]} />
        </Environment>
        <MallaDispositivo forma={forma} textura={textura} acento={acento} />
      </ThreeCanvas>

      {/* Rótulo flotante Dark Glass en la base */}
      {(v.titulo || v.detalle) && (
        <div
          style={{
            position: 'absolute',
            left: 56,
            right: 56,
            bottom: 24,
            display: 'flex',
            alignItems: 'center',
            gap: 18,
            background: 'rgba(14, 12, 30, 0.84)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            border: `1.5px solid ${acento}66`,
            borderRadius: 24,
            padding: '18px 26px',
            boxShadow: `inset 0 1px 0 rgba(244,241,255,0.22), 0 18px 44px rgba(0,0,0,0.55), 0 0 32px ${acento}24`,
            opacity: Math.min(1, sTexto * 1.6),
            transform: `translateY(${(1 - sTexto) * 28}px)`,
          }}
        >
          <div style={{ width: 6, alignSelf: 'stretch', borderRadius: 3, background: acento, boxShadow: `0 0 14px ${acento}` }} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {v.titulo && <div style={{ fontFamily: TITULO, fontWeight: 800, fontSize: 40, lineHeight: 1.08, color: TINTA }}>{v.titulo}</div>}
            {v.detalle && <div style={{ fontFamily: TEXTO, fontWeight: 600, fontSize: 25, lineHeight: 1.2, color: TENUE }}>{v.detalle}</div>}
          </div>
        </div>
      )}
    </div>
  );
};

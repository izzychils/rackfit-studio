import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useRef } from 'react';
import { NeutralToneMapping, PerspectiveCamera } from 'three';
import { LOOKS } from '@/content/outfits';
import { PRESETS } from '@/domain/avatar/profile';
import { lookOutfit } from '@/features/looks/wear';
import { lookProfile } from '@/features/studio/look';
import { Figure } from '@/three/figure/Figure';
import { frame } from '@/three/scene/framing';
import { Lights } from '@/three/scene/Lights';
import { isPreparing } from '@/three/scene/use-compiled';

/** A dressed mannequin, framed exactly as LookScene frames it. */
export default function LookStill({ lookId }: { lookId: string }) {
  const look = LOOKS.find((l) => l.id === lookId);
  if (!look) throw new Error(`No look called "${lookId}"`);
  const height = PRESETS[look.preset].heightCm / 100;
  return (
    <div style={{ position: 'fixed', inset: 0 }}>
      <style>{'html, body { background: transparent !important; }'}</style>
      <Canvas
        shadows="variance"
        dpr={2}
        camera={{ fov: 24, near: 0.1, far: 30 }}
        gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true, toneMapping: NeutralToneMapping }}
      >
        <Lights focus={[0, 0.95, 0]} />
        <Photographer height={height} pieces={look.pieces.length} />
        <group rotation={[0, 0.35, 0]}>
          <Figure profile={lookProfile(look)} outfit={lookOutfit(look)} still />
        </group>
      </Canvas>
    </div>
  );
}

/** Waits until every piece is on before it says the picture can be taken. */
function Photographer({ height, pieces }: { height: number; pieces: number }) {
  const { camera, size, scene } = useThree();
  const settled = useRef(0);
  useFrame(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const none = { top: 0, right: 0, bottom: 0, left: 0 };
    const { x, y, z } = frame(camera, size, none, { x: 0, y: height / 2 + 0.01, width: 0.98, height: height + 0.2 });
    camera.position.set(x, y, z);
    camera.rotation.set(0, 0, 0);
    let dressed = 0;
    scene.traverse((o) => {
      if (o.name === 'shell') dressed++;
    });
    settled.current = dressed >= pieces && !isPreparing(scene) ? settled.current + 1 : 0;
    if (settled.current === 20) document.title = 'ready';
  });
  return null;
}

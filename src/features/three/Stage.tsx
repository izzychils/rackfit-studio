'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useMemo, type ReactNode } from 'react';
import { NeutralToneMapping } from 'three';
import { Lights } from './Lights';

interface StageProps {
  children: ReactNode;
  /** The wall only belongs behind things that hang or sit against it. */
  wall: boolean;
  /** Where the key light points. */
  focus: readonly [number, number, number];
  /** Called once the device has proved it cannot keep up. */
  onTooSlow: () => void;
  onLost: () => void;
}

/** The only WebGL canvas. It draws nothing while nothing moves. */
export function Stage({ children, wall, focus, onTooSlow, onLost }: StageProps) {
  return (
    <Canvas
      frameloop="demand"
      shadows="variance"
      dpr={[1, 2]}
      camera={{ fov: 24, near: 0.1, far: 30, position: [0, 0, 5] }}
      gl={{ antialias: true, alpha: true, toneMapping: NeutralToneMapping }}
      // Neutral tone mapping exists for product colour: it leaves hues alone.
      // The text controls beside it carry the same information.
      aria-hidden
      onCreated={({ gl }) =>
        gl.domElement.addEventListener('webglcontextlost', () => {
          // Closing the canvas also loses its context. Only a canvas that is
          // still on the page has really failed.
          if (gl.domElement.isConnected) onLost();
        })
      }
    >
      <Lights focus={focus} />
      <FrameBudget onTooSlow={onTooSlow} />
      {wall && (
        <mesh position={[0, 0, -0.17]} receiveShadow>
          <planeGeometry args={[16, 8]} />
          <shadowMaterial color="#4a3350" opacity={0.24} transparent />
        </mesh>
      )}
      {children}
    </Canvas>
  );
}

const SLOW_FPS = 22;
const SAMPLE_SECONDS = 2.5;

/**
 * Watches real frame times while things move. It first gives up resolution and
 * shadows, and only then asks for the 2D view.
 */
function FrameBudget({ onTooSlow }: { onTooSlow: () => void }) {
  const { setDpr, gl, invalidate } = useThree();
  const sample = useMemo(() => ({ time: 0, frames: 0, step: 0, warm: 0 }), []);
  useFrame((_, dt) => {
    // A long gap means the stage was idle, and the first second is loading.
    if (dt > 0.4 || document.hidden) return;
    sample.warm += dt;
    if (sample.warm < 1.5) return;
    sample.time += dt;
    sample.frames++;
    if (sample.time < SAMPLE_SECONDS) return;
    const fps = sample.frames / sample.time;
    sample.time = sample.frames = 0;
    if (fps >= SLOW_FPS) return;
    sample.step++;
    if (sample.step === 1) setDpr(1);
    else if (sample.step === 2) {
      gl.shadowMap.enabled = false;
      setDpr(0.8);
    } else if (sample.step === 4) onTooSlow();
    invalidate();
  });
  return null;
}

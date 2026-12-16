'use client';

import { Canvas } from '@react-three/fiber';
import type { ReactNode } from 'react';
import { NeutralToneMapping } from 'three';
import { FrameBudget } from './FrameBudget';
import { Lights } from './Lights';
import { Wind } from './Wind';

interface StageProps {
  children: ReactNode;
  /** The wall only belongs behind things that hang or sit against it. */
  wall: boolean;
  /** Where the key light points. */
  focus: readonly [number, number, number];
  /** Stops the air for anyone who has asked for less motion. */
  still: boolean;
  /** Called once the device has proved it cannot keep up. */
  onTooSlow: () => void;
  onLost: () => void;
}

/** The canvas every 3D scene shares. It draws only when something moves. */
export function Stage({ children, wall, focus, still, onTooSlow, onLost }: StageProps) {
  return (
    <Canvas
      frameloop="demand"
      shadows="variance"
      dpr={[1, 1.75]}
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
      <Wind still={still} />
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

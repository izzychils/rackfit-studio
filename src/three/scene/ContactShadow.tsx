import { useEffect, useMemo } from 'react';
import { CanvasTexture } from 'three';

/** A painted shadow under the feet: cheaper than a light, and always steady. */
export function ContactShadow({ width = 0.9, depth = 0.62 }: { width?: number; depth?: number }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const c = canvas.getContext('2d');
    if (c) {
      const g = c.createRadialGradient(64, 64, 4, 64, 64, 64);
      g.addColorStop(0, 'rgba(43,32,52,0.55)');
      g.addColorStop(0.45, 'rgba(43,32,52,0.2)');
      g.addColorStop(1, 'rgba(43,32,52,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    }
    return new CanvasTexture(canvas);
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0.04]} renderOrder={-1}>
      <planeGeometry args={[width, depth]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} />
    </mesh>
  );
}

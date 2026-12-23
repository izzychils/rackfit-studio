import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useRef } from 'react';
import { Box3, NeutralToneMapping, PerspectiveCamera, Vector3, type Group } from 'three';
import { wardrobe } from '@/content';
import { displayPath } from '@/content/manifest';
import type { Colorway, Product } from '@/domain/catalog/schema';
import { Lights } from '@/three/scene/Lights';
import { isPreparing } from '@/three/scene/use-compiled';
import { useGarment } from '@/three/garment/use-garment';

export default function ProductStill({ variantId }: { variantId: string }) {
  const variant = wardrobe.findVariant(variantId);
  if (!variant) throw new Error(`Nothing to render for "${variantId}"`);
  return (
    <div style={{ position: 'fixed', inset: 0 }}>
      <style>{'html, body { background: transparent !important; }'}</style>
      <Canvas
        shadows="variance"
        dpr={2}
        camera={{ fov: 18, near: 0.1, far: 20 }}
        gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true, toneMapping: NeutralToneMapping }}
      >
        <Lights focus={[0, variant.product.asset.kind === 'shoe' ? 0 : -0.4, 0]} />
        <Suspense fallback={null}>
          <Subject path={displayPath(variant.product)} {...variant} />
        </Suspense>
      </Canvas>
    </div>
  );
}

function Subject({ path, product, colorway }: { path: string; product: Product; colorway: Colorway }) {
  const group = useRef<Group>(null);
  const { camera } = useThree();
  const frames = useRef(0);
  const first = useGarment(path, product, colorway, { animate: false, reach: 0 });
  const second = useGarment(path, product, colorway, { animate: false, reach: 0 });
  const { kind } = product.asset;
  const shoe = kind === 'shoe';
  // Round things say more from a little to one side.
  const yaw = shoe ? 0.8 : kind === 'headwear' || kind === 'eyewear' ? 0.5 : 0;

  useFrame(({ scene }) => {
    if (!group.current || !(camera instanceof PerspectiveCamera)) return;
    // Every frame, because the canvas can reset its camera while it settles.
    const box = new Box3().setFromObject(group.current);
    const centre = box.getCenter(new Vector3());
    const extent = box.getSize(new Vector3());
    const half = Math.max(extent.x, extent.y) * 0.54;
    const distance = half / Math.tan((camera.fov * Math.PI) / 360) + extent.z / 2;
    camera.position.set(centre.x, centre.y + (shoe ? distance * 0.2 : 0), distance);
    camera.lookAt(centre);
    if (!isPreparing(scene)) frames.current++;
    if (frames.current === 12) document.title = 'ready';
  });

  return (
    <group ref={group} rotation={[0, yaw, 0]}>
      <primitive object={first} position={shoe ? [0.058, 0, 0.012] : [0, 0, 0]} />
      {shoe && <primitive object={second} position={[-0.058, 0, -0.028]} scale={[-1, 1, 1]} />}
    </group>
  );
}

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useRef } from 'react';
import { Box3, NeutralToneMapping, PerspectiveCamera, Vector3, type Group } from 'three';
import { catalog } from '@/content';
import manifest from '@/content/asset-manifest.json';
import type { AssetManifest } from '@/domain/catalog/assets';
import type { Colorway, Product } from '@/domain/catalog/schema';
import { Lights } from '@/features/three/Lights';
import { useGarment } from '@/features/three/use-garment';

const assets = manifest as unknown as AssetManifest;

export default function Still({ variantId }: { variantId: string }) {
  const variant = catalog.findVariant(variantId);
  const path = variant && assets.products[variant.product.id]?.display?.path;
  if (!variant || !path) throw new Error(`Nothing to render for "${variantId}"`);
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
          <Subject path={path} {...variant} />
        </Suspense>
      </Canvas>
    </div>
  );
}

function Subject({ path, product, colorway }: { path: string; product: Product; colorway: Colorway }) {
  const group = useRef<Group>(null);
  const { camera } = useThree();
  const frames = useRef(0);
  const first = useGarment(path, product, colorway, false);
  const second = useGarment(path, product, colorway, false);
  const shoe = product.asset.kind === 'shoe';

  useFrame(() => {
    if (!group.current || !(camera instanceof PerspectiveCamera)) return;
    // Every frame, because the canvas can reset its camera while it settles.
    const box = new Box3().setFromObject(group.current);
    const centre = box.getCenter(new Vector3());
    const extent = box.getSize(new Vector3());
    const half = Math.max(extent.x, extent.y) * 0.54;
    const distance = half / Math.tan((camera.fov * Math.PI) / 360) + extent.z / 2;
    camera.position.set(centre.x, centre.y + (shoe ? distance * 0.2 : 0), distance);
    camera.lookAt(centre);
    frames.current++;
    if (frames.current === 12) document.title = 'ready';
  });

  return (
    <group ref={group} rotation={[0, shoe ? 0.8 : 0, 0]}>
      <primitive object={first} position={shoe ? [0.058, 0, 0.012] : [0, 0, 0]} />
      {shoe && <primitive object={second} position={[-0.058, 0, -0.028]} scale={[-1, 1, 1]} />}
    </group>
  );
}

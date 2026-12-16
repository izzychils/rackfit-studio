import { useMemo } from 'react';
import { CatmullRomCurve3, TubeGeometry, Vector3 } from 'three';
import { hangsByWaist } from '@/domain/catalog/kinds';
import type { Product } from '@/domain/catalog/schema';

/** Distance from the rail's centre down to a garment's origin. */
export const DROP = 0.118;
export const RAIL_RADIUS = 0.0095;

const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);

const hook = new TubeGeometry(
  new CatmullRomCurve3([
    v(0, -0.004),
    v(0, 0.05),
    v(0.004, 0.078),
    v(0.0185, 0.1),
    v(0.0165, 0.126),
    v(0, 0.1335),
    v(-0.0165, 0.125),
    v(-0.0185, 0.108),
  ]),
  40,
  0.0019,
  8,
);

function Metal() {
  return <meshStandardMaterial color="#c3c4cb" metalness={0.9} roughness={0.28} />;
}

/** Half the width of hanger that can be seen inside a collar, in metres. */
const VISIBLE = 0.086;

function WoodHanger({ halfWidth }: { halfWidth: number }) {
  const shoulders = useMemo(() => {
    // Follows the bar the cloth was draped over, but stops just past the neck
    // opening. The rest is always covered, and thin cloth can dip through it.
    const at = (x: number) => v(x, -0.006 - 0.05 * Math.min(1, Math.abs(x) / halfWidth) ** 1.6);
    const curve = new CatmullRomCurve3([at(-VISIBLE), at(-VISIBLE / 2), at(0), at(VISIBLE / 2), at(VISIBLE)]);
    return new TubeGeometry(curve, 48, 0.0062, 10);
  }, [halfWidth]);
  return (
    <mesh geometry={shoulders} castShadow>
      <meshStandardMaterial color="#c79f6e" roughness={0.55} />
    </mesh>
  );
}

function ClipHanger({ halfWidth }: { halfWidth: number }) {
  return (
    <group position={[0, 0.006, 0]}>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.0032, 0.0032, halfWidth * 2, 10]} />
        <Metal />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * halfWidth * 0.82, -0.012, 0]} castShadow>
          <boxGeometry args={[0.022, 0.038, 0.034]} />
          <meshStandardMaterial color="#2b2630" roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

/** The right hanger for a product, with its hook reaching up to the rail. */
export function Hanger({ product }: { product: Product }) {
  const size = product.sizes.find((s) => s.id === product.defaultSizeId);
  return (
    <group>
      <mesh geometry={hook} position={[0, DROP - 0.1335 + RAIL_RADIUS, 0]} castShadow>
        <Metal />
      </mesh>
      {hangsByWaist(product.asset.kind) ? (
        <ClipHanger halfWidth={((size?.garment.waist ?? 86) / 400) * 0.86} />
      ) : (
        <WoodHanger halfWidth={Math.min(0.205, (size?.garment.shoulder ?? 48) / 200 - 0.015)} />
      )}
    </group>
  );
}

export function Rail() {
  return (
    <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
      <cylinderGeometry args={[RAIL_RADIUS, RAIL_RADIUS, 14, 20]} />
      <Metal />
    </mesh>
  );
}

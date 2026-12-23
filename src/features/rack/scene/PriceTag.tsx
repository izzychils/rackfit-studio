import { useEffect, useMemo } from 'react';
import { formatPrice } from '@/domain/catalog/price';
import type { Product } from '@/domain/catalog/schema';
import { drawPriceTag } from './price-tag';

/** A paper tag on a string, hung from the hook. */
export function PriceTag({ product, drop }: { product: Product; drop: number }) {
  const price = formatPrice(product.price);
  const { placeholder } = product.price;
  const texture = useMemo(() => {
    const font = getComputedStyle(document.documentElement).getPropertyValue('--font-text') || 'sans-serif';
    return drawPriceTag(price, placeholder ? 'Sample price' : '', font);
  }, [price, placeholder]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <group position={[0, -drop, 0.3]}>
      <mesh position={[0, -0.012, 0]}>
        <cylinderGeometry args={[0.0006, 0.0006, 0.03, 5]} />
        <meshBasicMaterial color="#8c8391" />
      </mesh>
      <mesh position={[0, -0.067, 0]} castShadow>
        <planeGeometry args={[0.058, 0.087]} />
        <meshStandardMaterial map={texture} roughness={0.9} />
      </mesh>
    </group>
  );
}

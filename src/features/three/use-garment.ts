import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Colorway, Product } from '@/domain/catalog/schema';
import { Garment } from './garment';
import { useModel } from './loader';

/** A garment that follows its colourway and cleans up after itself. */
export function useGarment(path: string, product: Product, colorway: Colorway, animate: boolean): Garment {
  const { scene } = useModel(path);
  const invalidate = useThree((s) => s.invalidate);
  const { finish } = product.asset;
  const [initial] = useState(colorway);
  const garment = useMemo(() => new Garment(scene, finish, initial), [scene, finish, initial]);
  const shown = useRef<Garment | null>(null);

  useEffect(() => () => garment.dispose(), [garment]);
  useEffect(() => {
    // Only a garment already on screen pours. A new size arrives in colour.
    garment.setColorway(colorway, animate && shown.current === garment);
    shown.current = garment;
    invalidate();
  }, [garment, colorway, animate, invalidate]);
  useFrame((_, dt) => {
    if (garment.tick(Math.min(dt, 0.05))) invalidate();
  });
  return garment;
}

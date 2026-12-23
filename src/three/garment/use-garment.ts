import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Colorway, Product } from '@/domain/catalog/schema';
import { useCompiled } from '../scene/use-compiled';
import type { Print } from '../shaders/print';
import { Garment } from './garment';
import { useModel } from './loader';

interface Options {
  /** Pours new colours in instead of switching at once. */
  animate: boolean;
  /** Largest ripple in the wind, in metres. */
  reach?: number;
  print?: Print;
}

/** A garment that follows its colourway and cleans up after itself. */
export function useGarment(
  path: string,
  product: Product,
  colorway: Colorway,
  { animate, reach = 0.012, print }: Options,
): Garment {
  const { scene } = useModel(path);
  const invalidate = useThree((s) => s.invalidate);
  const { finish } = product.asset;
  const [initial] = useState(colorway);
  const garment = useMemo(() => new Garment(scene, finish, initial, print), [scene, finish, initial, print]);
  const shown = useRef<Garment | null>(null);
  useCompiled(garment);

  useEffect(() => () => garment.dispose(), [garment]);
  useEffect(() => {
    garment.breeze.reach.value = reach;
  }, [garment, reach]);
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

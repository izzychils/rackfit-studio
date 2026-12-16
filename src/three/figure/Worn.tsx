import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { displayPath } from '@/content/manifest';
import type { Selection } from '@/domain/catalog/catalog';
import { useGarment } from '../garment/use-garment';
import type { Under } from '../shaders/layer';
import type { Print } from '../shaders/print';
import { easeInfluences, type Influences } from './influences';

/** Worn cloth ripples less than cloth on a hanger. */
const WORN_REACH = 0.009;

interface DrapedProps {
  path: string;
  selection: Selection;
  influences: Influences;
  still: boolean;
  /** How it sits beneath whatever covers it. */
  under?: Under;
  print?: Print;
}

/** A sized garment, following the body through its blend shapes. */
export function Draped({ path, selection, influences, still, under, print }: DrapedProps) {
  const garment = useGarment(path, selection.product, selection.colorway, {
    animate: !still,
    reach: WORN_REACH,
    ...(print && { print }),
  });
  const { hem, narrow, depth = 0 } = under ?? {};
  const invalidate = useThree((s) => s.invalidate);
  const current = useRef<Record<string, number>>({});
  useEffect(() => {
    garment.wearUnder({ ...(hem !== undefined && { hem }), ...(narrow !== undefined && { narrow }), depth });
    invalidate();
  }, [garment, hem, narrow, depth, invalidate]);
  useFrame((_, dt) => {
    if (easeInfluences(current.current, influences, still, Math.min(dt, 0.1))) invalidate();
    garment.setInfluences(current.current);
  });
  return <primitive object={garment} />;
}

interface AttachedProps {
  selection: Selection;
  still: boolean;
  position: readonly [number, number, number];
  scale: number;
  yaw?: number;
  mirrored?: boolean;
  /** Depth given up to a trouser leg that falls over it, in metres. */
  giveWay?: number;
}

/** A one-size piece fixed to a point on the body. */
export function Attached({ selection, still, position, scale, yaw = 0, mirrored = false, giveWay = 0 }: AttachedProps) {
  const item = useGarment(displayPath(selection.product), selection.product, selection.colorway, {
    animate: !still,
    reach: 0.004,
  });
  useEffect(() => item.wearUnder({ depth: giveWay }), [item, giveWay]);
  return (
    <primitive object={item} position={[...position]} rotation={[0, yaw, 0]} scale={[mirrored ? -scale : scale, scale, scale]} />
  );
}

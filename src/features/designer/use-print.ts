import { useCallback, useEffect, useState } from 'react';
import { CanvasTexture, LinearMipmapLinearFilter, SRGBColorSpace, Vector4 } from 'three';
import { createPrint, type Print } from '@/three/shaders/print';
import { ARTBOARD, PRINT_AREA, PRINT_SCALE, SIDES, type Side } from './artboard';

function textureFor(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = ARTBOARD.width * PRINT_SCALE;
  canvas.height = ARTBOARD.height * PRINT_SCALE;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  // Blended before filtering, or every edge would pick up a dark fringe.
  texture.premultiplyAlpha = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 8;
  return texture;
}

interface Shirt {
  print: Print;
  sides: Record<Side, CanvasTexture>;
}

/** Carries artwork from the flat canvas to the cloth, one texture per side. */
export function usePrint(shoulderHeight: number): {
  print: Print | null;
  draw: (side: Side, art: HTMLCanvasElement) => void;
  version: number;
} {
  const [shirt] = useState<Shirt | null>(() => {
    if (typeof document === 'undefined') return null;
    const sides = { front: textureFor(), back: textureFor() };
    const print = createPrint(new Vector4());
    print.front.value = sides.front;
    print.back.value = sides.back;
    return { print, sides };
  });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const { x, y, width, height } = PRINT_AREA;
    shirt?.print.area.value.set(x, y + shoulderHeight, width, height);
  }, [shirt, shoulderHeight]);
  useEffect(() => () => SIDES.forEach((s) => shirt?.sides[s].dispose()), [shirt]);

  const draw = useCallback(
    (side: Side, art: HTMLCanvasElement) => {
      if (!shirt) return;
      stamp(shirt.sides[side], art);
      setVersion((v) => v + 1);
    },
    [shirt],
  );
  // Moving the shirt to a mannequin moves the print too, so it counts as a change.
  return { print: shirt?.print ?? null, draw, version: version + shoulderHeight };
}

function stamp(texture: CanvasTexture, art: HTMLCanvasElement): void {
  const target = texture.image as HTMLCanvasElement;
  const context = target.getContext('2d');
  if (!context) return;
  context.clearRect(0, 0, target.width, target.height);
  context.drawImage(art, 0, 0, target.width, target.height);
  texture.needsUpdate = true;
}

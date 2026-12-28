import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { wardrobe } from '@/content';
import { defaultProfile, PRESETS, type PresetId } from '@/domain/avatar/profile';
import type { Selection } from '@/domain/catalog/catalog';
import type { Product } from '@/domain/catalog/schema';
import { figureModels, pieceModels } from '@/drawn/describe';
import { Draughtsman } from '@/drawn/draw';
import type { ArtworkSide, Model } from '@/drawn/types';

/** The view for browsers without 3D, drawn here with the real files and looked at pixel by pixel. */
const files = async (path: string): Promise<ArrayBuffer> => {
  const file = await readFile(`public${path}`);
  return file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;
};
const draughtsman = new Draughtsman(files);
const WIDTH = 60;
const HEIGHT = 110;

async function draw(models: readonly Model[], y: number, away: number, yaw = 0): Promise<Uint8ClampedArray> {
  const view = { x: 0, y: 0, width: WIDTH, height: HEIGHT };
  const scene = { models, view, camera: { x: 0, y, z: away }, tilt: 0, yaw, grounded: false };
  return (await draughtsman.draw({ width: WIDTH, height: HEIGHT, scenes: [scene] })).pixels;
}
const wholeBody = (preset: PresetId, outfit: readonly Selection[], yaw = 0, print?: string) =>
  draw(figureModels(defaultProfile(preset), outfit, print), 0.92, 5, yaw);

const count = (pixels: Uint8ClampedArray, is: (r: number, g: number, b: number, a: number) => boolean): number => {
  let found = 0;
  for (let i = 0; i < pixels.length; i += 4) if (is(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!, pixels[i + 3]!)) found++;
  return found;
};
const filled = (pixels: Uint8ClampedArray) => count(pixels, (_r, _g, _b, a) => a > 128);
const different = (a: Uint8ClampedArray, b: Uint8ClampedArray): number => {
  let found = 0;
  for (let i = 0; i < a.length; i += 4)
    if (
      Math.abs(a[i]! - b[i]!) +
        Math.abs(a[i + 1]! - b[i + 1]!) +
        Math.abs(a[i + 2]! - b[i + 2]!) +
        Math.abs(a[i + 3]! - b[i + 3]!) >
      24
    )
      found++;
  return found;
};
const wear = (product: Product, size: number): Selection => ({
  product,
  colorway: product.colorways[0]!,
  size: product.sizes.at(size)!,
});

describe('the view without 3D', () => {
  const presets = Object.keys(PRESETS) as PresetId[];
  it.each(wardrobe.products.map((p) => [p.id, p] as const))(
    'shows %s on its own and on both mannequins, in every size',
    async (_id, product) => {
      // Small things like glasses are only a few pixels of a whole body.
      expect(
        filled(await draw(pieceModels(product, product.colorways[0]!), product.asset.kind === 'shoe' ? 0.05 : -0.3, 3)),
      ).toBeGreaterThan(12);
      for (const preset of presets) {
        const bare = await wholeBody(preset, []);
        for (const size of product.sizes.keys())
          expect(
            different(await wholeBody(preset, [wear(product, size)]), bare),
            `${preset} ${product.sizes[size]!.id}`,
          ).toBeGreaterThan(3);
      }
    },
    20_000,
  );

  it('shows that an XXL is larger than an S, and that a larger body is larger', async () => {
    const tee = wardrobe.find('anchor-tee')!;
    const small = filled(await wholeBody('man', [wear(tee, 0)]));
    expect(filled(await wholeBody('man', [wear(tee, -1)]))).toBeGreaterThan(small);
    const { dimensions, ...rest } = defaultProfile('man');
    const broad = { ...rest, dimensions: { ...dimensions, chest: dimensions.chest + 16, waist: dimensions.waist + 20 } };
    expect(filled(await draw(figureModels(broad, [wear(tee, 0)]), 0.92, 5))).toBeGreaterThan(small);
  });

  it('prints a design on the side it was made for, and only there', async () => {
    const side = (r: number, g: number, b: number): ArtworkSide => ({
      width: 4,
      height: 4,
      pixels: new Uint8ClampedArray(Array.from({ length: 16 }, () => [r, g, b, 255]).flat()),
    });
    const name = 'a-test';
    draughtsman.keep({ name, area: [-0.15, 1.05, 0.3, 0.36], front: side(230, 20, 20), back: side(20, 40, 230) });
    const tee = wear(wardrobe.find('anchor-tee')!, 1);
    const red = (p: Uint8ClampedArray) => count(p, (r, g, b) => r > 90 && r > 2.5 * g && r > 2.5 * b);
    const blue = (p: Uint8ClampedArray) => count(p, (r, g, b) => b > 90 && b > 2 * r && b > 2 * g);
    const front = await wholeBody('man', [tee], 0, name);
    const back = await wholeBody('man', [tee], Math.PI, name);
    expect(red(front)).toBeGreaterThan(40);
    expect(blue(front)).toBe(0);
    expect(blue(back)).toBeGreaterThan(40);
    expect(red(back)).toBe(0);
    // Taking the artwork away takes it off the tee.
    draughtsman.keep({ name, area: [-0.15, 1.05, 0.3, 0.36], front: null, back: null });
    expect(red(await wholeBody('man', [tee], 0, name))).toBe(0);
  });
});

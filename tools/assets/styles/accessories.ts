import { buildBeanie } from '../accessories/beanie.ts';
import { buildBucketHat, buildCap } from '../accessories/hats.ts';
import { buildSunglasses } from '../accessories/sunglasses.ts';
import { buildTote } from '../accessories/tote.ts';
import type { Body } from '../body/index.ts';
import type { Parts } from '../surface/geo.ts';

/** Builders for pieces that come in one size. */
export const accessoryBuilders: Record<string, (body: Body) => Parts> = {
  'ribline-beanie': buildBeanie,
  'signal-cap': buildCap,
  'shade-bucket': buildBucketHat,
  'prism-sunglasses': buildSunglasses,
  'market-tote': () => buildTote(),
};

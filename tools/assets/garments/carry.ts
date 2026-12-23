import { MORPHS, type Morph, type PresetId } from '../../../src/domain/avatar/profile.ts';
import { blended, blendedField, largestIn, mannequin, type Reach } from '../body/mannequin.ts';
import { bindToSurface } from '../core/closest.ts';
import { gradient, type SdfGrid } from '../core/sdf.ts';
import { diffuse } from '../surface/smooth.ts';

/** Coarser than the field the cloth is draped on. It only has to find skin that shows. */
const CELL = 0.012;
/** Cloth that has been stretched lies this close to the skin, at least. */
const CLEAR = 0.006;

interface Carry {
  x: Float64Array;
  quads: Uint32Array;
  presetId: PresetId;
  /** Where the real cloth stops, for every measurement this garment follows. */
  reach: Reach;
}

export interface Carried {
  /** How far each measurement moves the cloth from its limit to the largest body. */
  moves: Map<Morph, Float64Array>;
  /** Skin of the largest body there is, to check against. */
  largest: SdfGrid;
}

/**
 * Takes cloth that has run out along with the skin under it. Every point keeps
 * its place on the body, so chest, waist and hip can be added up in any mix and
 * the cloth still covers what it covered. Draping them one by one and adding
 * the results does not have that property: their folds add up as well.
 */
export function carryPast({ x, quads, presetId, reach }: Carry): Carried {
  const rest = mannequin(presetId);
  const followed = MORPHS.filter((m) => reach[m] !== undefined);
  const bound = bindToSurface(x, blended(presetId, reach), rest.index, 0.03);
  const largest = blendedField(presetId, Object.fromEntries(followed.map((m) => [m, 1])), CELL);
  const moves = new Map<Morph, Float64Array>();
  for (const morph of followed) {
    const left = 1 - reach[morph]!;
    if (left <= 0) continue;
    const skin = largestIn(presetId, morph).position.map((v, i) => (v - rest.position[i]!) * left);
    // Spreads the pull through the cloth, for example where the arm meets the body.
    moves.set(morph, diffuse3(Float64Array.from(bound.sample(skin, 3)), quads, 6));
  }
  const end = x.slice();
  for (const move of moves.values()) for (let i = 0; i < end.length; i++) end[i]! += move[i]!;
  share(moves, clear(end, quads, largest));
  return { moves, largest };
}

/** What it takes to bring every point out of the skin, spread softly over its neighbours. */
function clear(x: Float64Array, quads: Uint32Array, skin: SdfGrid): Float64Array {
  const at = (a: number, b: number, c: number) => skin.sample(a, b, c);
  const now = x.slice();
  for (let round = 0; round < 8; round++) {
    let push: Float64Array = new Float64Array(x.length);
    for (let i = 0; i < x.length; i += 3) {
      const [a, b, c] = [now[i]!, now[i + 1]!, now[i + 2]!];
      const short = CLEAR - at(a, b, c);
      if (short <= 0) continue;
      const n = gradient(at, a, b, c, CELL);
      for (let k = 0; k < 3; k++) push[i + k] = n[k]! * Math.min(short, 0.03);
    }
    // The first rounds are soft, the last ones make sure.
    if (round < 5) push = diffuse3(push, quads, 3);
    for (let i = 0; i < now.length; i++) now[i]! += push[i]!;
  }
  return now.map((v, i) => v - x[i]!);
}

/** Gives the correction to the measurements in proportion to how far each one moved the cloth there. */
function share(moves: Map<Morph, Float64Array>, correction: Float64Array): void {
  const size = (m: Float64Array, i: number) => Math.hypot(m[i]!, m[i + 1]!, m[i + 2]!) + 1e-4;
  const all = [...moves.values()];
  for (let i = 0; i < correction.length; i += 3) {
    const sizes = all.map((m) => size(m, i));
    const total = sizes.reduce((a, b) => a + b, 0);
    all.forEach((m, j) => {
      for (let k = 0; k < 3; k++) m[i + k]! += (correction[i + k]! * sizes[j]!) / total;
    });
  }
}

function diffuse3(value: Float64Array, quads: Uint32Array, passes: number): Float64Array {
  const axes = [0, 1, 2].map((k) =>
    diffuse(
      Float64Array.from({ length: value.length / 3 }, (_, v) => value[v * 3 + k]!),
      quads,
      passes,
    ),
  );
  return value.map((_, i) => axes[i % 3]![(i / 3) | 0]!);
}

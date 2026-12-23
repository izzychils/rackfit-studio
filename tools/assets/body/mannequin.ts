import { MORPHS, PRESETS, type Morph, type MorphRecord, type PresetId } from '../../../src/domain/avatar/profile.ts';
import { meshField } from '../core/mesh-field.ts';
import type { SdfGrid } from '../core/sdf.ts';
import { BODY_BOUNDS, makeBody, restDims, type Body } from './index.ts';

/** Keeps the last few of something that is slow to make and large to hold on to. */
function remember<T>(kept: number, make: (key: string) => T): (key: string) => T {
  const recent = new Map<string, T>();
  return (key) => {
    const value = recent.get(key) ?? make(key);
    recent.delete(key);
    recent.set(key, value);
    const oldest = recent.keys().next().value;
    if (recent.size > kept && oldest !== undefined) recent.delete(oldest);
    return value;
  };
}

const bodies = remember(8, (key) => {
  const [presetId, dims] = JSON.parse(key) as [PresetId, MorphRecord];
  return makeBody(presetId, dims);
});

/** The slimmest body with some of its measurements changed. Building one takes seconds, so they are reused. */
export const mannequin = (presetId: PresetId, change: Partial<MorphRecord> = {}): Body => {
  const { chest, waist, hip, shoulder } = { ...restDims(presetId), ...change };
  return bodies(JSON.stringify([presetId, { chest, waist, hip, shoulder }]));
};

/** The largest body in one measurement, and the slimmest in the others. */
export const largestIn = (presetId: PresetId, morph: Morph): Body =>
  mannequin(presetId, { [morph]: PRESETS[presetId].range[morph][1] });

/** How far each measurement goes, from the slimmest body (0) to the largest (1). */
export type Reach = Partial<Record<Morph, number>>;

/**
 * Skin of any body in between, the way the app makes it: blend shapes added to
 * the slimmest one. Cloth draped on this lies right on what the shopper sees.
 */
export function blended(presetId: PresetId, reach: Reach): Float32Array {
  const rest = mannequin(presetId).position;
  const out = rest.slice();
  for (const morph of MORPHS) {
    const w = reach[morph] ?? 0;
    if (w === 0) continue;
    const { position } = largestIn(presetId, morph);
    for (let i = 0; i < out.length; i++) out[i]! += (position[i]! - rest[i]!) * w;
  }
  return out;
}

const fields = remember(6, (key) => {
  const [presetId, reach, cell] = JSON.parse(key) as [PresetId, Reach, number];
  return meshField(blended(presetId, reach), mannequin(presetId).index, BODY_BOUNDS, cell, 2);
});

/** Distance to the skin of a blended body. */
export function blendedField(presetId: PresetId, reach: Reach, cell = 0.009): SdfGrid {
  const parts = MORPHS.flatMap((m) => (reach[m] ? [[m, reach[m]] as const] : []));
  return fields(JSON.stringify([presetId, Object.fromEntries(parts), cell]));
}

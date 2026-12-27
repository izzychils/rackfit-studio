import type { BodyMeasurements, FitPoint } from '../measurements.ts';

/** Body dimensions the avatar can change. Each one is a blend shape in the mesh. */
export const MORPHS = ['chest', 'waist', 'hip', 'shoulder'] as const;
export type Morph = (typeof MORPHS)[number];
export type MorphRecord = Record<Morph, number>;

export const PRESET_IDS = ['man', 'woman'] as const;
export type PresetId = (typeof PRESET_IDS)[number];

export interface AvatarPreset {
  id: PresetId;
  label: string;
  heightCm: number;
  /** Dimensions at rest, i.e. when the preset is first chosen. */
  defaults: MorphRecord;
  /** Authored range. The mesh is never pushed outside it. */
  range: Record<Morph, readonly [min: number, max: number]>;
  /** How far the mannequin can be made shorter or taller, in cm. */
  heights: readonly [min: number, max: number];
  /** Of the body at rest. The thigh follows the hip, and the inseam follows the height. */
  legs: { thigh: number; inseam: number };
}

export const PRESETS: Record<PresetId, AvatarPreset> = {
  man: {
    id: 'man',
    label: 'Man',
    heightCm: 178,
    defaults: { chest: 98, waist: 84, hip: 98, shoulder: 45 },
    range: { chest: [88, 124], waist: [72, 120], hip: [88, 124], shoulder: [41, 51] },
    heights: [165, 195],
    legs: { thigh: 53, inseam: 80 },
  },
  woman: {
    id: 'woman',
    label: 'Woman',
    heightCm: 168,
    defaults: { chest: 94, waist: 76, hip: 102, shoulder: 41 },
    range: { chest: [80, 124], waist: [62, 116], hip: [88, 130], shoulder: [36, 46] },
    heights: [155, 183],
    legs: { thigh: 55, inseam: 76.5 },
  },
};

/** Mannequin finishes. Deliberately neutral names: they are not a user attribute. */
export const SKIN_TONES = [
  { id: 'tone-1', label: 'Tone 1', hex: '#ecd8c9' },
  { id: 'tone-2', label: 'Tone 2', hex: '#d4b197' },
  { id: 'tone-3', label: 'Tone 3', hex: '#ad876b' },
  { id: 'tone-4', label: 'Tone 4', hex: '#845f49' },
  { id: 'tone-5', label: 'Tone 5', hex: '#5a3f33' },
  { id: 'tone-6', label: 'Tone 6', hex: '#3a2a24' },
] as const;
export type SkinToneId = (typeof SKIN_TONES)[number]['id'];

/**
 * Where the body numbers came from. Only "measured" may be spoken about as the
 * shopper's own body. Presets and sliders describe the avatar and nothing else.
 */
export type ProfileSource = 'preset' | 'slider' | 'measured';

/** Everything about a body that can be set. Lengths move the whole figure; the rest are blend shapes. */
export const BODY_POINTS = ['height', ...MORPHS, 'inseam'] as const;
export type BodyPoint = (typeof BODY_POINTS)[number];

export interface AvatarProfile {
  presetId: PresetId;
  dimensions: MorphRecord;
  heightCm: number;
  inseamCm: number;
  /** Which numbers the shopper typed in from a tape measure. */
  measured: readonly BodyPoint[];
  skinToneId: SkinToneId;
}

export function defaultProfile(presetId: PresetId = 'man', skinToneId: SkinToneId = 'tone-3'): AvatarProfile {
  const { defaults, heightCm, legs } = PRESETS[presetId];
  return { presetId, dimensions: { ...defaults }, heightCm, inseamCm: legs.inseam, measured: [], skinToneId };
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function isInAuthoredRange(presetId: PresetId, morph: Morph, cm: number): boolean {
  const [min, max] = PRESETS[presetId].range[morph];
  return cm >= min && cm <= max;
}

/** 0 at the bottom of the authored range, 1 at the top. */
export function morphInfluence(presetId: PresetId, morph: Morph, cm: number): number {
  const [min, max] = PRESETS[presetId].range[morph];
  return (clamp(cm, min, max) - min) / (max - min);
}

export function profileInfluences(profile: AvatarProfile): MorphRecord {
  const at = (m: Morph) => morphInfluence(profile.presetId, m, profile.dimensions[m]);
  return { chest: at('chest'), waist: at('waist'), hip: at('hip'), shoulder: at('shoulder') };
}

/**
 * One "body volume" control that moves chest, waist and hip together along the
 * authored range. 0.5 is the preset default, so the slider starts centred.
 */
export function applyVolume(profile: AvatarProfile, volume: number): AvatarProfile {
  const t = clamp(volume, 0, 1);
  const along = (morph: Morph) => between(profile.presetId, morph, t);
  return {
    ...profile,
    dimensions: { ...profile.dimensions, chest: along('chest'), waist: along('waist'), hip: along('hip') },
    measured: profile.measured.filter((m) => m !== 'chest' && m !== 'waist' && m !== 'hip'),
  };
}

/** Starting points only. They describe a mannequin, not a kind of person. */
export const BUILDS = [
  { id: 'slim', label: 'Slim', volume: 0.2, shoulder: 0.35 },
  { id: 'regular', label: 'Regular', volume: 0.5, shoulder: 0.5 },
  { id: 'plus', label: 'Plus', volume: 0.82, shoulder: 0.7 },
] as const;
export type BuildId = (typeof BUILDS)[number]['id'];

/** Between the ends of the authored range, with the body at rest in the middle. */
function between(presetId: PresetId, morph: Morph, t: number): number {
  const { range, defaults } = PRESETS[presetId];
  const [min, max] = range[morph];
  const mid = defaults[morph];
  return Math.round(t < 0.5 ? min + (mid - min) * (t / 0.5) : mid + (max - mid) * ((t - 0.5) / 0.5));
}

export function applyBuild(profile: AvatarProfile, id: BuildId): AvatarProfile {
  const build = BUILDS.find((b) => b.id === id)!;
  const grown = applyVolume(profile, build.volume);
  return {
    ...grown,
    dimensions: { ...grown.dimensions, shoulder: between(profile.presetId, 'shoulder', build.shoulder) },
    measured: grown.measured.filter((m) => m !== 'shoulder'),
  };
}

/** The build these numbers are, if nobody has moved them since. */
export const buildOf = (profile: AvatarProfile): BuildId | null =>
  BUILDS.find(({ id }) => {
    const { dimensions } = applyBuild(profile, id);
    return MORPHS.every((m) => dimensions[m] === profile.dimensions[m]);
  })?.id ?? null;

const toHalf = (cm: number) => Math.round(cm * 2) / 2;

export const bodyValue = (profile: AvatarProfile, point: BodyPoint): number =>
  point === 'height' ? profile.heightCm : point === 'inseam' ? profile.inseamCm : profile.dimensions[point];

/** What a slider can reach. A typed measurement may go further, and is compared as it is. */
export function bodyRange(presetId: PresetId, point: BodyPoint): readonly [min: number, max: number] {
  const { heights, legs, heightCm, range } = PRESETS[presetId];
  if (point === 'height') return heights;
  if (point === 'inseam')
    return [Math.round((legs.inseam * heights[0]) / heightCm) - 4, Math.round((legs.inseam * heights[1]) / heightCm) + 4];
  return range[point];
}

export function setDimension(profile: AvatarProfile, point: BodyPoint, cm: number, source: 'slider' | 'measured'): AvatarProfile {
  const others = profile.measured.filter((m) => m !== point);
  const measured = source === 'measured' ? [...others, point] : others;
  if (point === 'inseam') return { ...profile, inseamCm: cm, measured };
  if (point === 'height') {
    // Longer bodies have longer legs, until somebody measures theirs.
    const { legs, heightCm } = PRESETS[profile.presetId];
    const inseamCm = measured.includes('inseam') ? profile.inseamCm : toHalf((legs.inseam * cm) / heightCm);
    return { ...profile, heightCm: cm, inseamCm, measured };
  }
  return { ...profile, dimensions: { ...profile.dimensions, [point]: cm }, measured };
}

/** How much taller the mannequin stands than it was modelled. */
export function statureOf({ presetId, heightCm }: Pick<AvatarProfile, 'presetId' | 'heightCm'>): number {
  const preset = PRESETS[presetId];
  return clamp(heightCm, ...preset.heights) / preset.heightCm;
}

export function bodyMeasurements({ presetId, dimensions, inseamCm }: AvatarProfile): BodyMeasurements {
  const { legs, defaults } = PRESETS[presetId];
  return { ...dimensions, thigh: toHalf((legs.thigh * dimensions.hip) / defaults.hip), inseam: inseamCm };
}

/** Nobody is asked for their thigh. It is worked out from the hip, so it is only as good as that. */
export function isMeasured(profile: AvatarProfile, point: FitPoint): boolean {
  return profile.measured.includes(point === 'thigh' ? 'hip' : point);
}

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
  /** Not adjustable in this build, but needed to compare trousers. */
  fixed: { thigh: number; inseam: number };
}

export const PRESETS: Record<PresetId, AvatarPreset> = {
  man: {
    id: 'man',
    label: 'Man',
    heightCm: 178,
    defaults: { chest: 98, waist: 84, hip: 98, shoulder: 45 },
    range: { chest: [88, 124], waist: [72, 120], hip: [88, 124], shoulder: [41, 51] },
    fixed: { thigh: 53, inseam: 80 },
  },
  woman: {
    id: 'woman',
    label: 'Woman',
    heightCm: 168,
    defaults: { chest: 94, waist: 76, hip: 102, shoulder: 41 },
    range: { chest: [80, 124], waist: [62, 116], hip: [88, 130], shoulder: [36, 46] },
    fixed: { thigh: 55, inseam: 76.5 },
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

export interface AvatarProfile {
  presetId: PresetId;
  dimensions: MorphRecord;
  /** Which dimensions the shopper typed in from a tape measure. */
  measured: readonly Morph[];
  skinToneId: SkinToneId;
}

export function defaultProfile(presetId: PresetId = 'man', skinToneId: SkinToneId = 'tone-3'): AvatarProfile {
  return { presetId, dimensions: { ...PRESETS[presetId].defaults }, measured: [], skinToneId };
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function clampToPreset(presetId: PresetId, morph: Morph, cm: number): number {
  const [min, max] = PRESETS[presetId].range[morph];
  return clamp(cm, min, max);
}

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
  const preset = PRESETS[profile.presetId];
  const t = clamp(volume, 0, 1);
  const along = (morph: Morph) => {
    const [min, max] = preset.range[morph];
    const mid = preset.defaults[morph];
    return Math.round(t < 0.5 ? min + (mid - min) * (t / 0.5) : mid + (max - mid) * ((t - 0.5) / 0.5));
  };
  return {
    ...profile,
    dimensions: { ...profile.dimensions, chest: along('chest'), waist: along('waist'), hip: along('hip') },
    measured: profile.measured.filter((m) => m === 'shoulder'),
  };
}

export function setDimension(profile: AvatarProfile, morph: Morph, cm: number, source: 'slider' | 'measured'): AvatarProfile {
  const others = profile.measured.filter((m) => m !== morph);
  return {
    ...profile,
    dimensions: { ...profile.dimensions, [morph]: cm },
    measured: source === 'measured' ? [...others, morph] : others,
  };
}

export function bodyMeasurements(profile: AvatarProfile): BodyMeasurements {
  return { ...profile.dimensions, ...PRESETS[profile.presetId].fixed };
}

export function isMeasured(profile: AvatarProfile, point: FitPoint): boolean {
  return (profile.measured as readonly FitPoint[]).includes(point);
}

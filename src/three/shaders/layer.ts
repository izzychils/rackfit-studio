import { Vector3 } from 'three';

/**
 * Lets one garment sit under another. Each was draped on the bare body, so on
 * their own they would fight for the same few millimetres.
 */
export interface Layer {
  /** Height of the hem above it, how far it narrows there, and how far back it gives way. */
  under: { value: Vector3 };
  /** The part a jacket hides: from this height, to this height, this far out to each side. */
  hidden: { value: Vector3 };
}

/** Far above any garment, so nothing is covered. */
const UNCOVERED = 1e6;
/** How far it carries on inside the hem before it is left out, in metres. */
const OVERLAP = 0.09;

export interface Under {
  /** Height of the covering hem, in metres. */
  hem?: number;
  /** Share of its width it keeps once it is inside. */
  narrow?: number;
  /** Depth given up to whatever covers it, in metres. The silhouette never moves. */
  depth: number;
  /** What a jacket hides. The sleeves of a top still show under a vest, so it has a width. */
  hidden?: { from: number; to: number; half: number };
}

export const createLayer = (): Layer => ({
  under: { value: new Vector3(UNCOVERED, 1, 0) },
  hidden: { value: new Vector3(0, 0, 0) },
});

export function setLayer(layer: Layer, { hem = UNCOVERED, narrow = 1, depth, hidden }: Under): void {
  layer.under.value.set(hem, narrow, depth);
  layer.hidden.value.set(hidden?.from ?? 0, hidden?.to ?? 0, hidden?.half ?? 0);
}

export const layerUniforms = (layer: Layer) => ({ uUnder: layer.under, uHidden: layer.hidden });

export const layerPars = /* glsl */ `
uniform vec3 uUnder;
uniform vec3 uHidden;
`;

/** Draws the cloth in towards the body as it passes under the hem. */
const drawIn = (height: string) => /* glsl */ `
{
  float inside = smoothstep(uUnder.x - 0.13, uUnder.x + 0.02, ${height});
  float width = mix(1.0, uUnder.y, inside);
  transformed.xz = (transformed.xz * uUnit + uOrigin.xz) * width;
  transformed.xz = (transformed.xz - uOrigin.xz) / uUnit;
}
`;

export const layerPosition = drawIn('vGarment.y');

/** The same for the shadow pass. Without it, a waistband casts its shadow through the top that covers it. */
export const layerShadow = `vPlace = position.xy * uUnit + uOrigin.xy;\n${drawIn('vPlace.y')}`;

export const layerDepth = /* glsl */ `
{
  vec4 behind = projectionMatrix * (mvPosition - vec4(0.0, 0.0, uUnder.z, 0.0));
  gl_Position.z = behind.z / behind.w * gl_Position.w;
}
`;

const discardAt = (at: string) => /* glsl */ `
if (${at}.y > uUnder.x + ${OVERLAP}) discard;
if (${at}.y > uHidden.x && ${at}.y < uHidden.y && abs(${at}.x) < uHidden.z) discard;`;

export const layerDiscard = discardAt('vGarment');
export const layerShadowDiscard = discardAt('vPlace');

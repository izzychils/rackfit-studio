import { Vector3 } from 'three';

/**
 * Lets one garment sit under another. Both were draped on the bare body, so
 * on their own they would fight for the same few millimetres.
 */
export interface Layer {
  /** Height of the hem above it, how far it narrows there, and how far back it gives way. */
  under: { value: Vector3 };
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
}

export const createLayer = (): Layer => ({ under: { value: new Vector3(UNCOVERED, 1, 0) } });

export const setLayer = (layer: Layer, { hem = UNCOVERED, narrow = 1, depth }: Under): void =>
  void layer.under.value.set(hem, narrow, depth);

export const layerPars = /* glsl */ `uniform vec3 uUnder;`;

/** Draws the cloth in towards the body as it passes under the hem. */
export const layerPosition = /* glsl */ `
{
  float inside = smoothstep(uUnder.x - 0.13, uUnder.x + 0.02, vGarment.y);
  float width = mix(1.0, uUnder.y, inside);
  transformed.xz = (transformed.xz * uUnit + uOrigin.xz) * width;
  transformed.xz = (transformed.xz - uOrigin.xz) / uUnit;
}
`;

export const layerDepth = /* glsl */ `
{
  vec4 behind = projectionMatrix * (mvPosition - vec4(0.0, 0.0, uUnder.z, 0.0));
  gl_Position.z = behind.z / behind.w * gl_Position.w;
}
`;

export const layerDiscard = /* glsl */ `if (vGarment.y > uUnder.x + ${OVERLAP}) discard;`;

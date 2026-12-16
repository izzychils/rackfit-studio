import type { Color } from 'three';
import { Vector2 } from 'three';

/** Shared by every material on one garment, so the colour line crosses them together. */
export interface Wipe {
  /** 0 shows the old colour, 1 the new one. */
  progress: { value: number };
  /** Height range the line travels through, in metres. */
  range: { value: Vector2 };
  time: { value: number };
}

export const createWipe = (): Wipe => ({
  progress: { value: 1 },
  range: { value: new Vector2(-1, 0) },
  time: { value: 0 },
});

export const wipeUniforms = (w: Wipe, previous: { value: Color }) => ({
  uPrevious: previous,
  uWipe: w.progress,
  uWipeRange: w.range,
  uWipeTime: w.time,
});

export const wipePars = /* glsl */ `
uniform vec3 uPrevious;
uniform float uWipe;
uniform vec2 uWipeRange;
uniform float uWipeTime;

// The new colour runs down the cloth like dye, with an uneven front.
vec3 pour(vec3 next, vec3 p) {
  if (uWipe >= 1.0) return next;
  float level = mix(uWipeRange.y + 0.05, uWipeRange.x - 0.05, uWipe);
  level += sin(p.x * 13.0 + uWipeTime * 5.0) * 0.016 + sin(p.x * 29.0 - uWipeTime * 7.0) * 0.006;
  return mix(uPrevious, next, smoothstep(-0.002, 0.002, p.y - level));
}
`;

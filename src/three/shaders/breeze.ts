import { Vector2, Vector3 } from 'three';

/**
 * Moves cloth in the wind on the GPU. The colour pass and the shadow pass run
 * the same code with the same uniforms, so a shadow never lags its garment.
 *
 * Vertex green says how freely a point can move: 0 at a pinned shoulder seam
 * or where cloth lies on skin, 1 at a loose hem.
 */

/** Shared by everything on screen. Scenes advance it once per frame. */
export const wind = {
  time: { value: 0 },
  strength: { value: 0 },
  /** Turned off for the rest of the visit on a device that cannot keep up. */
  allowed: true,
};

export interface Breeze {
  /** Sideways and forward pull from the hanger's own movement, in metres. */
  gust: { value: Vector2 };
  /** Largest ripple, in metres. Worn cloth ripples less than hung cloth. */
  reach: { value: number };
  /** Keeps neighbours from moving as one. */
  seed: { value: number };
  /** Metres per unit of the file's quantised positions, and their origin. */
  unit: { value: number };
  origin: { value: Vector3 };
}

export const createBreeze = (seed: number): Breeze => ({
  gust: { value: new Vector2() },
  reach: { value: 0.012 },
  seed: { value: seed },
  unit: { value: 1 },
  origin: { value: new Vector3() },
});

export const breezeUniforms = (b: Breeze) => ({
  uTime: wind.time,
  uWind: wind.strength,
  uGust: b.gust,
  uReach: b.reach,
  uSeed: b.seed,
  uUnit: b.unit,
  uOrigin: b.origin,
});

export const breezePars = /* glsl */ `
uniform float uTime;
uniform float uWind;
uniform vec2 uGust;
uniform float uReach;
uniform float uSeed;
uniform float uUnit;
uniform vec3 uOrigin;

// Offset at p, and how it changes across x and y, for correcting normals.
vec3 breeze(vec3 p, float free, out vec3 acrossX, out vec3 acrossY) {
  float t = uTime + uSeed * 7.0;
  float a = p.x * 6.5 + p.y * 7.5 - t * 1.9 + uSeed * 3.0;
  float b = p.x * -9.0 + p.y * 12.0 + p.z * 5.0 - t * 2.9;
  float c = p.y * 5.0 - t * 1.4 + uSeed;
  float amount = uWind * uReach * free;
  float lag = free * free;
  vec3 offset = vec3(
    amount * 0.42 * sin(c) + lag * uGust.x,
    -lag * dot(uGust, uGust) * 1.6,
    amount * (0.66 * sin(a) + 0.34 * sin(b)) + lag * uGust.y
  );
  acrossX = vec3(0.0, 0.0, amount * (0.66 * 6.5 * cos(a) - 0.34 * 9.0 * cos(b)));
  acrossY = vec3(amount * 0.42 * 5.0 * cos(c), 0.0, amount * (0.66 * 7.5 * cos(a) + 0.34 * 12.0 * cos(b)));
  return offset;
}
`;

/**
 * Runs after blend shapes have been added to the normal. The offset is kept for
 * the position step further down, so the waves are only worked out once.
 */
export const breezeNormal = /* glsl */ `
vec3 acrossX, acrossY;
vec3 blown = breeze(position * uUnit + uOrigin, color.g, acrossX, acrossY);
objectNormal = normalize(objectNormal - vec3(dot(acrossX, objectNormal), dot(acrossY, objectNormal), 0.0));
`;

/** Runs after blend shapes have been added to the position. */
export const breezePosition = /* glsl */ `transformed += blown / uUnit;`;

/** The same for the shadow pass, which has no normals to correct. */
export const breezeDepth = /* glsl */ `
vec3 acrossX, acrossY;
transformed += breeze(position * uUnit + uOrigin, color.g, acrossX, acrossY) / uUnit;
`;

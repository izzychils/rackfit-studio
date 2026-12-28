/**
 * The light of the 3D view, worked out by hand: the same studio room, the same
 * key light and the same way of turning light into screen colours.
 */

/**
 * What a matt white surface sends back when it is lit by the studio room in
 * three/scene/studio-room.ts, as nine numbers per colour. It depends only on
 * which way the surface faces, so the room was measured once.
 */
const ROOM = [
  [3.2576, 3.0925, 3.0903],
  [1.2852, 1.2914, 1.3201],
  [0.611, 0.5933, 0.5714],
  [-0.3329, -0.2706, -0.1676],
  [-0.1318, -0.1196, -0.1017],
  [0.2136, 0.2057, 0.1956],
  [-0.2719, -0.2699, -0.2739],
  [-0.1227, -0.1128, -0.0952],
  [0.0325, 0.0215, 0.0364],
] as const;
const ROOM_LEVEL = 0.55;

/** From the subject towards the key light. */
export const TO_KEY = (() => {
  const [x, y, z] = [-0.85, 1.35, 3.2];
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length] as const;
})();
const KEY = [1.7 / Math.PI, 1.62 / Math.PI, 1.57 / Math.PI] as const;

/** Room light on one surface, into `out`. */
export function roomLight(x: number, y: number, z: number, out: Float32Array): void {
  for (let c = 0; c < 3; c++)
    out[c] = Math.max(
      0,
      ROOM_LEVEL *
        (0.282095 * ROOM[0][c]! +
          0.488603 * (ROOM[1][c]! * y + ROOM[2][c]! * z + ROOM[3][c]! * x) +
          1.092548 * (ROOM[4][c]! * x * y + ROOM[5][c]! * y * z + ROOM[7][c]! * x * z) +
          0.315392 * ROOM[6][c]! * (3 * z * z - 1) +
          0.546274 * ROOM[8][c]! * (x * x - y * y)),
    );
}

export interface Finish {
  roughness: number;
  sheen: number;
  metal: boolean;
}

const room = new Float32Array(3);
const seen = new Float32Array(3);

/**
 * Light on one point. `out` gets what the colour is multiplied by, in red,
 * green and blue, and then the white that is added on top.
 *
 * It runs for tens of thousands of points in every picture, so it takes plain
 * numbers: making a small list for each would cost more than the light itself.
 *
 * @param nx which way it faces, and `vx` the way to the eye. Both have length 1.
 * @param key how much of the key light reaches it, from 0 to 1.
 * @param folds baked light, darker inside folds.
 */
export function lightPoint(
  nx: number,
  ny: number,
  nz: number,
  vx: number,
  vy: number,
  vz: number,
  key: number,
  folds: number,
  { roughness, sheen, metal }: Finish,
  out: Float32Array,
  at: number,
): void {
  const facing = Math.max(0, nx * vx + ny * vy + nz * vz);
  const lit = Math.max(0, nx * TO_KEY[0] + ny * TO_KEY[1] + nz * TO_KEY[2]) * key;
  // What a gloss would show: the room in the mirrored direction, blurred.
  roomLight(2 * facing * nx - vx, 2 * facing * ny - vy, 2 * facing * nz - vz, seen);
  // How much of it is reflected, after Karis. Rough cloth hardly does.
  const r = 1 - roughness;
  const curve = Math.min(r * r, 2 ** (-9.28 * facing)) * r + 0.0425 - 0.0275 * roughness;
  const near = -1.04 * curve + 1.04 - 0.572 * roughness;
  const edge = 1.04 * curve - 0.04 + 0.022 * roughness;
  // The key light's own highlight.
  const hx = vx + TO_KEY[0];
  const hy = vy + TO_KEY[1];
  const hz = vz + TO_KEY[2];
  const halfway = Math.max(0, (nx * hx + ny * hy + nz * hz) / Math.hypot(hx, hy, hz));
  const a2 = Math.max(0.002, roughness ** 4);
  const spread = halfway * halfway * (a2 - 1) + 1;
  const highlight = Math.min(4, (a2 / (Math.PI * spread * spread)) * 0.25 * lit * 1.7);

  if (metal) {
    for (let c = 0; c < 3; c++) out[at + c] = (seen[c]! * (near + edge) * 1.3 + highlight) * folds;
    out[at + 3] = 0;
    return;
  }
  roomLight(nx, ny, nz, room);
  const rim = (1 - facing) ** 3 * sheen;
  for (let c = 0; c < 3; c++) out[at + c] = (room[c]! + KEY[c]! * lit + rim * 0.75) * folds;
  out[at + 3] = seen[1]! * (0.04 * near + edge) + highlight * 0.04 + rim * 0.06 * folds;
}

const STEPS = 4096;
/** Light to screen numbers. */
const TO_SCREEN = Uint8ClampedArray.from({ length: STEPS + 1 }, (_, i) => {
  const l = i / STEPS;
  return 255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055);
});

const START = 0.8 - 0.04;
const SOFTEN = 0.15;

/** Light as one screen pixel. Leaves hues alone and only holds back what is too bright: three.js's neutral curve. */
export function toPixel(r: number, g: number, b: number): number {
  const least = Math.min(r, g, b);
  const offset = least < 0.08 ? least - 6.25 * least * least : 0.04;
  r -= offset;
  g -= offset;
  b -= offset;
  const peak = Math.max(r, g, b);
  if (peak >= START) {
    const room = 1 - START;
    const held = 1 - (room * room) / (peak + room - START);
    const scale = held / peak;
    const wash = 1 - 1 / (SOFTEN * (peak - held) + 1);
    r = r * scale + (held - r * scale) * wash;
    g = g * scale + (held - g * scale) * wash;
    b = b * scale + (held - b * scale) * wash;
  }
  const at = (v: number) => TO_SCREEN[v <= 0 ? 0 : v >= 1 ? STEPS : (v * STEPS) | 0]!;
  return (255 << 24) | (at(b) << 16) | (at(g) << 8) | at(r);
}

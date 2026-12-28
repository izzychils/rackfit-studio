import { TO_KEY } from './light';
import type { Shaped } from './shape';

const [WIDTH, HEIGHT] = [224, 320];
/** Cloth lies this close to the body, so anything nearer does not count as being in the way. */
const NEAR = 0.016;

/** Twice the area, in map points, below which a triangle is no more than a dot. */
const SPECK = 1.2;
const BESIDE = [0, -1, 1, -WIDTH, WIDTH] as const;

/** Two directions across the light, to lay the map out on. */
const [ACROSS, UP] = (() => {
  const [x, y, z] = TO_KEY;
  const flat = Math.hypot(x, z);
  const across = [z / flat, 0, -x / flat] as const;
  return [across, [y * across[2], z * across[0] - x * across[2], -y * across[0]] as const];
})();

/** How much of the key light reaches a point, from 0 to 1. */
export type Shade = (x: number, y: number, z: number) => number;

/** Looks at the figure from the light and remembers what it saw first. Everything behind that is in shadow. */
export function castShadow(pieces: readonly Shaped[], cos: number, sin: number): Shade {
  let [left, right, low, high] = [Infinity, -Infinity, Infinity, -Infinity];
  const laid = pieces
    .filter((p) => p.part.slot !== 'stitch')
    .map(({ part, position, mirrored }) => {
      const spots = new Float32Array(position.length);
      for (let i = 0; i < position.length; i += 3) {
        const x = position[i]! * cos + position[i + 2]! * sin;
        const y = position[i + 1]!;
        const z = position[i + 2]! * cos - position[i]! * sin;
        const u = (spots[i] = x * ACROSS[0] + z * ACROSS[2]);
        const v = (spots[i + 1] = x * UP[0] + y * UP[1] + z * UP[2]);
        spots[i + 2] = x * TO_KEY[0] + y * TO_KEY[1] + z * TO_KEY[2];
        if (u < left) left = u;
        if (u > right) right = u;
        if (v < low) low = v;
        if (v > high) high = v;
      }
      return { index: part.index, spots, facing: mirrored ? -1 : 1 };
    });
  const [toX, toY] = [(WIDTH - 4) / (right - left), (HEIGHT - 4) / (high - low)];
  const map = new Float32Array(WIDTH * HEIGHT).fill(-Infinity);
  for (const { index, spots, facing } of laid) {
    for (let i = 0; i < spots.length; i += 3) {
      spots[i] = (spots[i]! - left) * toX + 2;
      spots[i + 1] = (spots[i + 1]! - low) * toY + 2;
    }
    for (let t = 0; t < index.length; t += 3) fill(map, spots, facing, index[t]! * 3, index[t + 1]! * 3, index[t + 2]! * 3);
  }
  return (x, y, z) => {
    const u = Math.round((x * ACROSS[0] + z * ACROSS[2] - left) * toX + 2);
    const v = Math.round((x * UP[0] + y * UP[1] + z * UP[2] - low) * toY + 2);
    const depth = x * TO_KEY[0] + y * TO_KEY[1] + z * TO_KEY[2] + NEAR;
    if (u < 2 || v < 2 || u >= WIDTH - 2 || v >= HEIGHT - 2) return 1;
    let open = 0;
    // A few looks around it make the edge soft.
    for (let dv = -2; dv <= 2; dv++) for (let du = -2; du <= 2; du++) if (map[(v + dv) * WIDTH + u + du]! <= depth) open++;
    return open / 25;
  };
}

function fill(map: Float32Array, p: Float32Array, facing: number, a: number, b: number, c: number): void {
  const ax = p[a]!;
  const ay = p[a + 1]!;
  const bx = p[b]!;
  const by = p[b + 1]!;
  const cx = p[c]!;
  const cy = p[c + 1]!;
  const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  // What faces away from the light is behind something that faces it.
  if (area * facing <= 0) return;
  const depth = Math.max(p[a + 2]!, p[b + 2]!, p[c + 2]!);
  if (Math.abs(area) < SPECK) {
    const at = Math.round((ay + by + cy) / 3) * WIDTH + Math.round((ax + bx + cx) / 3);
    for (const near of BESIDE) if (map[at + near]! < depth) map[at + near] = depth;
    return;
  }
  const x0 = Math.ceil(Math.min(ax, bx, cx) - 0.5);
  const x1 = Math.floor(Math.max(ax, bx, cx) + 0.5);
  const y0 = Math.ceil(Math.min(ay, by, cy) - 0.5);
  const y1 = Math.floor(Math.max(ay, by, cy) + 0.5);
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const wa = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area;
      const wb = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area;
      // A little generous, so that no light leaks through between two triangles.
      if (wa < -0.35 || wb < -0.35 || wa + wb > 1.35) continue;
      const at = y * WIDTH + x;
      if (map[at]! < depth) map[at] = depth;
    }
}

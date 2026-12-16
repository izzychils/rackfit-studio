import { clamp, lerp, smoothstep } from '../core/sdf.ts';

/**
 * Turns a human head into a mannequin's. The surface is read as one radius per
 * direction, ears and eye sockets are removed, and what is left is softened
 * until only the planes of a face remain: brow, nose, chin.
 */

const ROWS = 180;
const COLS = 360;
const TAU = Math.PI * 2;

/** Map index. A step past either pole comes down the other side. */
const cell = (r: number, c: number) => {
  const over = r < 0 || r >= ROWS;
  const row = r < 0 ? -1 - r : r >= ROWS ? 2 * ROWS - 1 - r : r;
  const col = over ? c + COLS / 2 : c;
  return row * COLS + (((col % COLS) + COLS) % COLS);
};

function blur(map: Float64Array, degrees: (row: number, col: number) => number, passes: number): Float64Array {
  let now = map;
  for (let pass = 0; pass < passes; pass++) {
    // Along each row, then down each column, correcting for the poles.
    for (const along of [true, false]) {
      const next = new Float64Array(map.length);
      for (let r = 0; r < ROWS; r++) {
        const shrink = Math.max(0.12, Math.sin(((r + 0.5) / ROWS) * Math.PI));
        for (let c = 0; c < COLS; c++) {
          const reach = Math.min(60, Math.round(along ? degrees(r, c) / shrink : degrees(r, c)));
          let sum = 0;
          for (let k = -reach; k <= reach; k++) sum += now[along ? cell(r, c + k) : cell(r + k, c)]!;
          next[r * COLS + c] = sum / (reach * 2 + 1);
        }
      }
      now = next;
    }
  }
  return now;
}

/** Smallest or largest value within a disc, for removing narrow bumps. */
function extreme(map: Float64Array, degrees: number, pick: (a: number, b: number) => number): Float64Array {
  let now = map;
  for (const along of [true, false]) {
    const next = new Float64Array(map.length);
    for (let r = 0; r < ROWS; r++) {
      const shrink = Math.max(0.12, Math.sin(((r + 0.5) / ROWS) * Math.PI));
      for (let c = 0; c < COLS; c++) {
        const reach = Math.min(90, Math.round(along ? degrees / shrink : degrees));
        let v = now[r * COLS + c]!;
        for (let k = -reach; k <= reach; k++) v = pick(v, now[along ? cell(r, c + k) : cell(r + k, c)]!);
        next[r * COLS + c] = v;
      }
    }
    now = next;
  }
  return now;
}

export interface HeadFrame {
  centre: readonly [number, number, number];
  /** Height of the underside of the chin, and of the hairline at the nape. */
  chin: number;
  nape: number;
}

type V3 = readonly [number, number, number];

const direction = (r: number, c: number): V3 => {
  const polar = ((r + 0.5) / ROWS) * Math.PI;
  const turn = (c / COLS) * TAU;
  return [Math.sin(polar) * Math.sin(turn), Math.cos(polar), Math.sin(polar) * Math.cos(turn)];
};

/** Bilinear lookup of a radius in any direction. */
function read(map: Float64Array, d: V3): number {
  const r = (Math.acos(clamp(d[1], -1, 1)) / Math.PI) * ROWS - 0.5;
  const c = (Math.atan2(d[0], d[2]) / TAU) * COLS;
  const [r0, c0] = [Math.floor(r), Math.floor(c)];
  const [tr, tc] = [r - r0, c - c0];
  return lerp(
    lerp(map[cell(r0, c0)]!, map[cell(r0, c0 + 1)]!, tc),
    lerp(map[cell(r0 + 1, c0)]!, map[cell(r0 + 1, c0 + 1)]!, tc),
    tr,
  );
}

/** Outermost surface along every direction from the centre of the head. */
function outerRadius(position: Float64Array, index: Uint32Array, centre: V3, skip: (p: V3) => boolean): Float64Array {
  const map = new Float64Array(ROWS * COLS);
  for (let i = 0; i < index.length; i += 3) {
    const t = [0, 1, 2].map((k): V3 => {
      const v = index[i + k]! * 3;
      return [position[v]! - centre[0], position[v + 1]! - centre[1], position[v + 2]! - centre[2]];
    });
    if (t.some(skip)) continue;
    const [a, b, c] = t as [V3, V3, V3];
    const spots = t.map((p) => {
      const l = Math.hypot(...p) || 1;
      return [(Math.acos(p[1] / l) / Math.PI) * ROWS - 0.5, (Math.atan2(p[0], p[2]) / TAU) * COLS] as const;
    });
    const base = spots[0]![1];
    const cols = spots.map((s) => base + ((((s[1] - base) % COLS) + COLS * 1.5) % COLS) - COLS / 2);
    let [r0, r1] = [Math.min(...spots.map((s) => s[0])), Math.max(...spots.map((s) => s[0]))];
    let [c0, c1] = [Math.min(...cols), Math.max(...cols)];
    // A triangle over the crown covers every column of the rows above it.
    if (c1 - c0 > COLS / 4) {
      [c0, c1] = [0, COLS - 1];
      if (r0 < ROWS / 2) r0 = 0;
      else r1 = ROWS - 1;
    }
    const e1: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const e2: V3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    for (let r = Math.max(0, Math.floor(r0)); r <= Math.min(ROWS - 1, Math.ceil(r1)); r++)
      for (let k = Math.floor(c0); k <= Math.ceil(c1); k++) {
        // Moller-Trumbore, from the origin.
        const d = direction(r, k);
        const [hx, hy, hz] = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]];
        const det = e1[0] * hx + e1[1] * hy + e1[2] * hz;
        if (Math.abs(det) < 1e-14) continue;
        const u = -(a[0] * hx + a[1] * hy + a[2] * hz) / det;
        const [qx, qy, qz] = [-(a[1] * e1[2] - a[2] * e1[1]), -(a[2] * e1[0] - a[0] * e1[2]), -(a[0] * e1[1] - a[1] * e1[0])];
        const v = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
        if (u < -0.02 || v < -0.02 || u + v > 1.02) continue;
        const distance = (e2[0] * qx + e2[1] * qy + e2[2] * qz) / det;
        const at = cell(r, k);
        if (distance > map[at]!) map[at] = distance;
      }
  }
  return map;
}

/**
 * Pulls the mouth, nostrils and eye sockets flat. Whatever lies well beneath
 * the outer skin relaxes until it is a membrane across its own opening.
 */
export function sealCavities(position: Float64Array, index: Uint32Array, near: readonly number[][], frame: HeadFrame): void {
  const low = frame.chin - 0.075;
  const outer = outerRadius(position, index, frame.centre, (p) => p[1] + frame.centre[1] < low);
  const hidden: number[] = [];
  for (let v = 0; v < near.length; v++) {
    const p: V3 = [0, 1, 2].map((k) => position[v * 3 + k]! - frame.centre[k]!) as unknown as V3;
    if (p[1] + frame.centre[1] < low + 0.015) continue;
    const l = Math.hypot(...p) || 1;
    if (l < read(outer, [p[0] / l, p[1] / l, p[2] / l]) - 0.0045) hidden.push(v);
  }
  for (let pass = 0; pass < 400; pass++)
    for (const v of hidden)
      for (let k = 0; k < 3; k++) position[v * 3 + k] = near[v]!.reduce((s, n) => s + position[n * 3 + k]!, 0) / near[v]!.length;
}

export function smoothHead(position: Float64Array, index: Uint32Array, frame: HeadFrame): void {
  const [cx, cy, cz] = frame.centre;
  /** Height of the line that parts head from neck: under the chin, up to the nape. */
  const lineAt = (z: number) => lerp(frame.nape, frame.chin, clamp((z + 0.075) / 0.15, 0, 1));
  const map = outerRadius(position, index, frame.centre, (p) => p[1] + cy < lineAt(p[2]) - 0.012);

  // Below the line nothing was read, so the jaw's last row carries on down.
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      if (map[cell(r, c)]! > 0) continue;
      const near = [cell(r, c - 1), cell(r, c + 1), cell(r - 1, c), cell(r + 1, c)].map((k) => map[k]!).filter((v) => v > 0);
      map[cell(r, c)] = near.length > 0 ? near.reduce((a, b) => a + b, 0) / near.length : map[cell(r - 1, c)]!;
    }

  // Ears: an opening removes anything narrower than the disc, only at the sides.
  const opened = extreme(extreme(map, 15, Math.min), 15, Math.max);
  // Eye sockets and the mouth: a closing fills narrow hollows, only in front.
  const closed = extreme(extreme(map, 9, Math.max), 9, Math.min);
  const shaped = map.map((v, i) => {
    const d = direction(Math.floor(i / COLS), i % COLS);
    const side = smoothstep(0.6, 0.84, Math.abs(d[0]));
    const front = smoothstep(0.35, 0.7, d[2]) * (1 - side);
    return lerp(lerp(v, closed[i]!, front * 0.65), opened[i]!, side);
  });
  const soft = blur(
    shaped,
    (r, c) => {
      const d = direction(r, c);
      const face = smoothstep(0.45, 0.8, d[2]) * smoothstep(-0.75, -0.5, d[1]);
      return lerp(7, 2.8, face);
    },
    3,
  );
  for (let i = 0; i < position.length; i += 3) {
    const p = [position[i]! - cx, position[i + 1]! - cy, position[i + 2]! - cz] as const;
    const line = lineAt(p[2]);
    const w = smoothstep(line - 0.012, line + 0.022, position[i + 1]!);
    if (w === 0) continue;
    const l = Math.hypot(...p) || 1;
    const d = [p[0] / l, p[1] / l, p[2] / l] as const;
    const radius = lerp(l, read(soft, d), w);
    position[i] = cx + d[0] * radius;
    position[i + 1] = cy + d[1] * radius;
    position[i + 2] = cz + d[2] * radius;
  }
}

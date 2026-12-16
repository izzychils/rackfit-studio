/**
 * Reads a body the way a tape does: around the outside, level, pulled straight
 * across any hollow. That is the convex hull of the section, not its outline.
 */

type Point = [x: number, z: number];

function hull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o: Point, a: Point, b: Point) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const p of list) {
      while (out.length > 1 && turn(out[out.length - 2]!, out[out.length - 1]!, p) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/** Where the surface crosses height y. `keep` chooses which triangles count. */
export function section(
  position: ArrayLike<number>,
  index: ArrayLike<number>,
  y: number,
  keep: (vertex: number) => boolean = () => true,
): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < index.length; i += 3) {
    const t = [index[i]!, index[i + 1]!, index[i + 2]!] as const;
    const h = t.map((v) => position[v * 3 + 1]! - y);
    if ((h[0]! > 0 && h[1]! > 0 && h[2]! > 0) || (h[0]! < 0 && h[1]! < 0 && h[2]! < 0)) continue;
    if (!t.every(keep)) continue;
    for (let k = 0; k < 3; k++) {
      const [a, b] = [k, (k + 1) % 3];
      if (h[a]! > 0 === h[b]! > 0) continue;
      const s = h[a]! / (h[a]! - h[b]!);
      const [p, q] = [t[a]! * 3, t[b]! * 3];
      out.push([position[p]! + (position[q]! - position[p]!) * s, position[p + 2]! + (position[q + 2]! - position[p + 2]!) * s]);
    }
  }
  return out;
}

export function tape(points: Point[]): number {
  if (points.length < 3) return 0;
  const ring = hull(points);
  return ring.reduce((sum, p, i) => {
    const q = ring[(i + 1) % ring.length]!;
    return sum + Math.hypot(p[0] - q[0], p[1] - q[1]);
  }, 0);
}

/** Circumference in metres at height y. */
export function girth(
  position: ArrayLike<number>,
  index: ArrayLike<number>,
  y: number,
  keep?: (vertex: number) => boolean,
): number {
  return tape(section(position, index, y, keep));
}

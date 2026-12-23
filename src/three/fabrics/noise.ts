export type Noise = (x: number, y: number) => number;

/** Value noise that repeats every `period` lattice cells, so tiles join up. */
export function tilingNoise(seed: number, period: number): Noise {
  // Every texel asks for four corners, so the corners are worked out once.
  const cells = new Float64Array(period * period);
  for (let y = 0; y < period; y++)
    for (let x = 0; x < period; x++) {
      const h = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
      cells[y * period + x] = h - Math.floor(h);
    }
  const wrap = (v: number) => ((v % period) + period) % period;
  const smooth = (t: number) => t * t * (3 - 2 * t);
  return (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = smooth(x - xi);
    const fy = smooth(y - yi);
    const [left, right] = [wrap(xi), wrap(xi + 1)];
    const [above, below] = [wrap(yi) * period, wrap(yi + 1) * period];
    const a = cells[above + left]!;
    const b = cells[below + left]!;
    const top = a + (cells[above + right]! - a) * fx;
    const bottom = b + (cells[below + right]! - b) * fx;
    return top + (bottom - top) * fy;
  };
}

/** Noise at whole-number frequencies, cached per frequency. */
export function noiseBank(seed: number): (u: number, v: number, frequency: number) => number {
  const bank = new Map<number, Noise>();
  return (u, v, frequency) => {
    let noise = bank.get(frequency);
    if (!noise) bank.set(frequency, (noise = tilingNoise(seed + frequency, frequency)));
    return noise(u * frequency, v * frequency);
  };
}

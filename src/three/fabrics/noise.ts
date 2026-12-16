export type Noise = (x: number, y: number) => number;

/** Value noise that repeats every `period` lattice cells, so tiles join up. */
export function tilingNoise(seed: number, period: number): Noise {
  const hash = (x: number, y: number) => {
    const h = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
    return h - Math.floor(h);
  };
  const wrap = (v: number) => ((v % period) + period) % period;
  const smooth = (t: number) => t * t * (3 - 2 * t);
  return (x, y) => {
    const [xi, yi] = [Math.floor(x), Math.floor(y)];
    const [fx, fy] = [smooth(x - xi), smooth(y - yi)];
    const at = (dx: number, dy: number) => hash(wrap(xi + dx), wrap(yi + dy));
    const top = at(0, 0) + (at(1, 0) - at(0, 0)) * fx;
    const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * fx;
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

import { edgesOf } from '../cloth/model.ts';

/**
 * Irons out the last millimetre of solver noise without shrinking the cloth:
 * one step in, one step out (Taubin). Open edges are smoothed along themselves,
 * so a hem stays a clean line and never turns ragged.
 */
export function smoothCloth(x: Float64Array, quads: ArrayLike<number>, passes = 4): Float64Array {
  const n = x.length / 3;
  const inner: number[][] = Array.from({ length: n }, () => []);
  const rim: number[][] = Array.from({ length: n }, () => []);
  for (const { a, b, faces } of edgesOf(quads, n)) {
    inner[a]!.push(b);
    inner[b]!.push(a);
    if (faces === 1) {
      rim[a]!.push(b);
      rim[b]!.push(a);
    }
  }
  let now = x.slice();
  for (let pass = 0; pass < passes; pass++)
    for (const amount of [0.5, -0.52]) {
      const next = now.slice();
      for (let v = 0; v < n; v++) {
        const near = rim[v]!.length > 0 ? rim[v]! : inner[v]!;
        if (near.length < 2) continue;
        for (let k = 0; k < 3; k++) {
          let s = 0;
          for (const w of near) s += now[w * 3 + k]!;
          next[v * 3 + k]! += (s / near.length - now[v * 3 + k]!) * amount;
        }
      }
      now = next;
    }
  // Edges take two more passes: the eye finds a wobbly hem before anything else.
  for (let pass = 0; pass < 3; pass++) {
    const next = now.slice();
    for (let v = 0; v < n; v++)
      if (rim[v]!.length === 2)
        for (let k = 0; k < 3; k++)
          next[v * 3 + k] = now[v * 3 + k]! * 0.5 + (now[rim[v]![0]! * 3 + k]! + now[rim[v]![1]! * 3 + k]!) * 0.25;
    now = next;
  }
  return now;
}

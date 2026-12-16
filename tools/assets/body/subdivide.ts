/** One Catmull-Clark step. Topology is fixed, so it applies to any pose. */
export interface Subdivision {
  vertices: number;
  /** Quads, four indices each. */
  face: Uint32Array;
  apply: (position: ArrayLike<number>) => Float64Array;
  /** Carries a per-vertex value through, such as a region mask. */
  spread: (value: ArrayLike<number>) => Float32Array;
}

export function subdivision(face: ArrayLike<number>, vertices: number): Subdivision {
  const faces = face.length / 4;
  const edgeOf = new Map<number, number>();
  const edges: { a: number; b: number; faces: number[] }[] = [];
  const valence = new Uint8Array(vertices);
  const edge = (a: number, b: number, f: number) => {
    const key = Math.min(a, b) * vertices + Math.max(a, b);
    let e = edgeOf.get(key);
    if (e === undefined) {
      e = edges.length;
      edgeOf.set(key, e);
      edges.push({ a, b, faces: [] });
      valence[a]!++;
      valence[b]!++;
    }
    edges[e]!.faces.push(f);
    return e;
  };
  const out: number[] = [];
  const corner = (f: number, k: number) => face[f * 4 + (k & 3)]!;
  for (let f = 0; f < faces; f++) {
    const e = [0, 1, 2, 3].map((k) => edge(corner(f, k), corner(f, k + 1), f));
    for (let k = 0; k < 4; k++)
      out.push(corner(f, k), vertices + faces + e[k]!, vertices + f, vertices + faces + e[(k + 3) & 3]!);
  }
  const total = vertices + faces + edges.length;

  const apply = (p: ArrayLike<number>): Float64Array => {
    const q = new Float64Array(total * 3);
    for (let f = 0; f < faces; f++)
      for (let k = 0; k < 4; k++) for (let c = 0; c < 3; c++) q[(vertices + f) * 3 + c]! += p[corner(f, k) * 3 + c]! / 4;
    const sumF = new Float64Array(vertices * 3);
    const sumE = new Float64Array(vertices * 3);
    const countF = new Uint8Array(vertices);
    for (let f = 0; f < faces; f++)
      for (let k = 0; k < 4; k++) {
        const v = corner(f, k);
        countF[v]!++;
        for (let c = 0; c < 3; c++) sumF[v * 3 + c]! += q[(vertices + f) * 3 + c]!;
      }
    edges.forEach((e, i) => {
      for (let c = 0; c < 3; c++) {
        const mid = (p[e.a * 3 + c]! + p[e.b * 3 + c]!) / 2;
        sumE[e.a * 3 + c]! += mid;
        sumE[e.b * 3 + c]! += mid;
        const [f, g] = e.faces;
        q[(vertices + faces + i) * 3 + c] =
          g === undefined ? mid : (mid * 2 + q[(vertices + f!) * 3 + c]! + q[(vertices + g) * 3 + c]!) / 4;
      }
    });
    for (let v = 0; v < vertices; v++) {
      const n = valence[v]!;
      for (let c = 0; c < 3; c++) {
        const own = p[v * 3 + c]!;
        q[v * 3 + c] =
          n === 0 || countF[v] === 0 ? own : (sumF[v * 3 + c]! / countF[v]! + (2 * sumE[v * 3 + c]!) / n + (n - 3) * own) / n;
      }
    }
    return q;
  };
  const spread = (value: ArrayLike<number>): Float32Array => {
    const q = new Float32Array(total);
    for (let v = 0; v < vertices; v++) q[v] = value[v]!;
    for (let f = 0; f < faces; f++) for (let k = 0; k < 4; k++) q[vertices + f]! += value[corner(f, k)]! / 4;
    edges.forEach((e, i) => (q[vertices + faces + i] = (value[e.a]! + value[e.b]!) / 2));
    return q;
  };
  return { vertices: total, face: Uint32Array.from(out), apply, spread };
}

export function triangulate(face: ArrayLike<number>): Uint32Array {
  const index = new Uint32Array((face.length / 4) * 6);
  for (let f = 0; f < face.length / 4; f++) {
    const [a, b, c, d] = [face[f * 4]!, face[f * 4 + 1]!, face[f * 4 + 2]!, face[f * 4 + 3]!];
    index.set([a, b, c, a, c, d], f * 6);
  }
  return index;
}

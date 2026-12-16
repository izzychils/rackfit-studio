import { PRESETS, type Morph, type PresetId } from '../../../../src/domain/avatar/profile.ts';
import type { GarmentMeasurements } from '../../../../src/domain/catalog/schema.ts';
import { makeBody, restDims, type Body } from '../../body/index.ts';
import { blendCollider, gridCollider } from '../../cloth/colliders.ts';
import { VertexPool, type ClothModel, type Hold, type Panel } from '../../cloth/model.ts';
import { Cloth } from '../../cloth/solver.ts';
import { lerp, smoothstep, type SdfGrid, type Vec3 } from '../../core/sdf.ts';
import { addPart, type Parts } from '../../surface/geo.ts';
import { clothParts, Surface, withTargets, type SurfaceOptions } from '../../surface/surface.ts';
import { button, panelEdge, patch, spotLine, stitches, turnedEdge } from '../../surface/trims.ts';
import { ellipseLength } from '../ellipse.ts';
import { penetration, type Fitted } from '../fitted.ts';

export interface SkirtStyle {
  bend: number;
  /** Cloth thickness in cm. */
  thickness: number;
  /** Knife pleats around the whole skirt. 0 means none. */
  pleats: number;
}

interface CutSkirt {
  model: ClothModel;
  front: Panel;
  back: Panel;
  length: number;
}

/** A front and a back, joined at the side seams. y = 0 is the hem. */
function cut(m: GarmentMeasurements, style: SkirtStyle, body: Body | undefined, cell: number): CutSkirt {
  const need = (k: keyof GarmentMeasurements) => {
    const v = m[k];
    if (v === undefined) throw new Error(`Skirt pattern needs "${k}"`);
    return v / 100;
  };
  const [waist, hip, hem, length] = [need('waist'), need('hip'), need('hem'), need('length')];
  // Cut as part of a ring, so every thread from waist to hem is equally long
  // and the fullness falls evenly all the way round.
  const sector = Math.max(0.02, (hem - waist) / 2 / length);
  const inner = waist / 2 / sector;
  const widthAt = (y: number) => sector * (inner + length - y);
  if (widthAt(length - 0.2) * 2 < hip) throw new Error('This hem is too narrow to pass over the hip it is cut for');
  const nu = Math.round(hem / 2 / cell) + 1;
  const nv = Math.round(length / 0.0155) + 1;
  const pool = new VertexPool();
  const rise = body ? body.skeleton.y.waist - 0.02 - length : -length;
  const make = (side: 1 | -1, other?: Panel): Panel => {
    const grid = new Int32Array(nu * nv);
    const flat = new Float64Array(nu * nv * 2);
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const k = j * nu + i;
        const y = (j / (nv - 1)) * length;
        const u = (i / (nu - 1)) * 2 - 1;
        const r = inner + length - y;
        flat[k * 2] = r * Math.sin((u * sector) / 2);
        flat[k * 2 + 1] = inner + length - r * Math.cos((u * sector) / 2);
        if (other && (i === 0 || i === nu - 1)) {
          grid[k] = other.grid[k]!;
          continue;
        }
        // Start as a slim tube with the spare width folded into a wave.
        const ratio = body ? 0.8 : 0.3;
        const around = widthAt(y) * 2;
        const slim = Math.min(around, lerp(around, Math.max(hip * 1.07, waist * 1.1), smoothstep(length, length - 0.16, y)));
        const a = slim / ellipseLength(1, ratio);
        const spare = (around / slim) ** 2 - 1;
        const wave = style.pleats > 0 ? (slim / style.pleats / (2 * Math.PI)) * Math.sqrt(Math.max(0, 2 * spare)) : 0;
        const ripple = Math.min(0.045, wave) * Math.cos((u + 1) * 0.5 * style.pleats * Math.PI);
        const phi = (u * Math.PI) / 2;
        const p: Vec3 = [
          (a + ripple) * Math.sin(phi),
          y + rise,
          side * (a * ratio + ripple) * Math.cos(phi) + (body ? 0.002 : 0),
        ];
        grid[k] = pool.add(p, style.thickness / 200 + 0.0035);
      }
    return { id: side > 0 ? 'front' : 'back', nu, nv, grid, flat, facing: side, bend: style.bend, material: () => 'shell' };
  };
  const front = make(1);
  const back = make(-1, front);
  const holds: Hold[] = [];
  const pinned: number[] = [];
  for (const p of [front, back])
    for (let j = nv - 4; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const v = p.grid[j * nu + i]!;
        if (body) holds.push({ v, p: [0, (j / (nv - 1)) * length + rise, 0], n: [0, 1, 0], k: 0.3 });
        else if (j === nv - 1) pinned.push(v);
      }
  const tapes = [front, back].map((p) => ({
    loop: Array.from({ length: nu }, (_, i) => p.grid[(nv - 1) * nu + i]!),
    rest: Array.from({ length: nu - 1 }, () => (waist / 2 / (nu - 1)) * 0.985),
  }));
  return {
    model: {
      position: Float64Array.from(pool.position),
      offset: Float64Array.from(pool.offset),
      panels: [front, back],
      holds,
      pinned,
      tapes,
    },
    front,
    back,
    length,
  };
}

function skin({ model, front, back, length }: CutSkirt, style: SkirtStyle, x: Float64Array, options: SurfaceOptions): Parts {
  const s = new Surface(model, x, options);
  const parts = clothParts(s);
  const rowAt = (y: number) => (y / length) * (front.nv - 1);
  const last = front.nu - 1;
  for (const p of [front, back]) {
    addPart(parts, 'shell', turnedEdge(s, p, ...panelEdge(p, 'bottom'), style.thickness / 100 + 0.003));
    addPart(parts, 'stitch', stitches(s, p, spotLine([0, rowAt(0.02)], [last, rowAt(0.02)], last * 2)));
    addPart(
      parts,
      'trim',
      patch(s, p, (a, b) => [a * last, lerp(rowAt(length - 0.038), p.nv - 1, b)], last, 4, 0.0024),
    );
    for (const y of [length - 0.034, length - 0.004])
      addPart(parts, 'stitch', stitches(s, p, spotLine([0, rowAt(y)], [last, rowAt(y)], last), 0.0032));
  }
  addPart(parts, 'button', button(s, front, last * 0.94, rowAt(length - 0.019), 0.0066, 0.0062));
  return parts;
}

export function fitSkirt(presetId: PresetId, m: GarmentMeasurements, style: SkirtStyle): Fitted | undefined {
  const { range } = PRESETS[presetId];
  const limits: Record<Morph, number> = {
    chest: range.chest[1],
    shoulder: range.shoulder[1],
    waist: Math.min(range.waist[1], Math.floor(m.waist ?? 0)),
    hip: Math.min(range.hip[1], Math.floor((m.hip ?? 0) - 2)),
  };
  if (limits.waist < range.waist[0] || limits.hip < range.hip[0]) return undefined;
  const body = makeBody(presetId, restDims(presetId));
  const grid = body.field(0.009);
  const piece = cut(m, style, body, 0.0135);
  const options = (g: SdfGrid): SurfaceOptions => ({
    freedom: (p) =>
      smoothstep(0.012, 0.08, g.sample(p[0], p[1], p[2])) * smoothstep(body.skeleton.y.hip, body.skeleton.y.crotch - 0.25, p[1]),
    solid: (x, y, z) => g.sample(x, y, z) < 0,
  });
  const cloth = new Cloth(piece.model, { thickness: 0.0105 });
  cloth.run(220, [{ ...gridCollider(grid, 0.05), maxPush: 0.006 }], { iterations: 8, damping: 0.94, gravity: 1.5 });
  cloth.run(1200, [gridCollider(grid, 0.25)]);
  cloth.run(700, [gridCollider(grid, 0.6)], { damping: 0.97, drag: 0.4 });
  const settled = cloth.x.slice();
  const base = skin(piece, style, settled, options(grid));
  let clip = penetration(settled, grid);
  const targets = (['waist', 'hip'] as const).map((morph) => {
    const [min, max] = range[morph];
    const size = limits[morph];
    if (size <= min) return { name: morph as string, parts: base, gain: 0 };
    const full = makeBody(presetId, { ...restDims(presetId), [morph]: size }).field(0.009);
    const grown = new Cloth({ ...piece.model, position: settled }, { thickness: 0.0105 }, cloth);
    const t = { value: 0 };
    grown.run(500, [blendCollider(grid, full, t, 0.5)], {
      damping: 0.96,
      drag: 0.3,
      onStep: (i) => (t.value = Math.min(1, i / 320)),
    });
    clip = Math.max(clip, penetration(grown.x, full));
    return { name: morph as string, parts: skin(piece, style, grown.x, options(full)), gain: (max - min) / (size - min) };
  });
  return { parts: withTargets(base, targets), limits, clipMm: clip * 1000 };
}

/** Clipped by the waistband. Origin: top of the waistband. */
export function hangSkirt(m: GarmentMeasurements, style: SkirtStyle): Parts {
  const piece = cut(m, style, undefined, 0.0135);
  const cloth = new Cloth(piece.model, { thickness: 0.0115 });
  cloth.run(1200, [], { damping: 0.988 });
  cloth.run(500, [], { damping: 0.965, drag: 0.4 });
  return skin(piece, style, cloth.x, { freedom: (p) => smoothstep(-0.06, -piece.length, p[1]) ** 1.1 });
}

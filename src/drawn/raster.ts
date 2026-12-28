import { smoothstep } from '@/lib/math';
import { lightPoint, toPixel } from './light';
import type { Shade } from './shadow';
import type { Shaped } from './shape';
import { FIELD_OF_VIEW, type Artwork, type ArtworkSide, type Scene } from './types';

/** The picture being drawn: one number per pixel, and how near whatever is there is. */
export interface Sheet {
  width: number;
  height: number;
  pixels: Uint32Array;
  /** One over the distance, so larger is nearer. 0 is empty. */
  near: Float32Array;
}

/** Skin loses against cloth that rests on it, in metres. */
const SKIN_BACK = 0.01;
/** How far a tucked-in piece carries on inside a hem before it is left out, in metres. */
const OVERLAP = 0.09;
/** The inside of a garment is seen in its own shade. */
const INSIDE = 0.58;

/** Where the eye is, and how the world lands on the sheet. */
export function lens({ view, camera, tilt, yaw }: Scene) {
  const [cosTilt, sinTilt] = [Math.cos(tilt), Math.sin(tilt)];
  return {
    cos: Math.cos(yaw),
    sin: Math.sin(yaw),
    cosTilt,
    sinTilt,
    eye: [camera.x, camera.y + sinTilt * camera.z, cosTilt * camera.z] as const,
    zoom: view.height / 2 / Math.tan((FIELD_OF_VIEW * Math.PI) / 360),
    midX: view.x + view.width / 2,
    midY: view.y + view.height / 2,
  };
}
export type Lens = ReturnType<typeof lens>;

/** Draws one part of one piece. What is already there and nearer stays. */
export function drawPart(sheet: Sheet, { view }: Scene, look: Lens, piece: Shaped, shade: Shade, art?: Artwork): void {
  const { part, model, position, normal, facing, mirrored } = piece;
  const { index, position: base, color: baked } = part;
  const { cos, sin, cosTilt, sinTilt, zoom, midX, midY } = look;
  const [eyeX, eyeY, eyeZ] = look.eye;
  const { width, pixels, near } = sheet;
  const { skin, under } = model;
  const coat = model.coats[part.slot]!;
  const [red, green, blue] = coat.color;
  const back = skin ? SKIN_BACK : (under?.depth ?? 0);
  const count = position.length / 3;

  // Every point once: turned, and where it lands.
  const turned = new Float32Array(count * 3);
  const onSheet = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i += 3) {
    const x = position[i]! * cos + position[i + 2]! * sin;
    const y = position[i + 1]!;
    const z = position[i + 2]! * cos - position[i]! * sin;
    turned[i] = x;
    turned[i + 1] = y;
    turned[i + 2] = z;
    const dy = y - eyeY;
    const dz = z - eyeZ;
    const up = dy * cosTilt - dz * sinTilt;
    const away = -(dy * sinTilt + dz * cosTilt);
    onSheet[i] = midX + ((x - eyeX) / away) * zoom;
    onSheet[i + 1] = midY - (up / away) * zoom;
    onSheet[i + 2] = 1 / (away + back);
  }

  const lit = new Float32Array(count * 4);
  const done = new Uint8Array(count);
  const own = new Float32Array(4);
  /** Light on a point, the first time that something needs it. */
  const light = (v: number): void => {
    if (done[v]) return;
    done[v] = 1;
    const i = v * 3;
    const nx = normal[i]! * cos + normal[i + 2]! * sin;
    const ny = normal[i + 1]!;
    const nz = normal[i + 2]! * cos - normal[i]! * sin;
    const x = turned[i]!;
    const y = turned[i + 1]!;
    const z = turned[i + 2]!;
    const ex = eyeX - x;
    const ey = eyeY - y;
    const ez = eyeZ - z;
    const far = Math.sqrt(ex * ex + ey * ey + ez * ez);
    const key = shade(x + nx * 0.01, y + ny * 0.01, z + nz * 0.01);
    lightPoint(nx, ny, nz, ex / far, ey / far, ez / far, key, skin ? 1 : baked[i]!, coat, lit, v * 4);
  };

  const hem = under?.hem === undefined ? Infinity : under.hem + OVERLAP;
  const hidden = under?.hidden;
  const [coverFrom, coverTo] = skin?.covered ?? [1, 0];
  const ruled = skin !== undefined || hem < Infinity || hidden !== undefined;
  const print = part.slot === 'shell' ? art : undefined;
  const [left, right, top, bottom] = [view.x, view.x + view.width - 1, view.y, view.y + view.height - 1];

  for (let t = 0; t < index.length; t += 3) {
    const a = index[t]!;
    const b = index[t + 1]!;
    const c = index[t + 2]!;
    const ax = onSheet[a * 3]!;
    const ay = onSheet[a * 3 + 1]!;
    const bx = onSheet[b * 3]!;
    const by = onSheet[b * 3 + 1]!;
    const cx = onSheet[c * 3]!;
    const cy = onSheet[c * 3 + 1]!;
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (area === 0) continue;
    // Down is up on a sheet, so the front of a triangle runs the other way round.
    const inside = area > 0 !== mirrored;
    if (inside && skin) continue;
    const x0 = Math.max(left, Math.ceil(Math.min(ax, bx, cx) - 0.5));
    const x1 = Math.min(right, Math.floor(Math.max(ax, bx, cx) - 0.5));
    const y0 = Math.max(top, Math.ceil(Math.min(ay, by, cy) - 0.5));
    const y1 = Math.min(bottom, Math.floor(Math.max(ay, by, cy) - 0.5));
    if (x0 > x1 || y0 > y1) continue;

    const az = onSheet[a * 3 + 2]!;
    const bz = onSheet[b * 3 + 2]!;
    const cz = onSheet[c * 3 + 2]!;
    // Most triangles turn out to be behind something. Only one that shows is worth lighting.
    let seen = false;
    const from = inside ? own : lit;
    const la = inside ? 0 : a * 4;
    const lb = inside ? 0 : b * 4;
    const lc = inside ? 0 : c * 4;

    const over = 1 / area;
    const ax1 = (by - cy) * over;
    const ay1 = (cx - bx) * over;
    const bx1 = (cy - ay) * over;
    const by1 = (ax - cx) * over;
    const px = x0 + 0.5;
    const py = y0 + 0.5;
    let rowA = ((bx - px) * (cy - py) - (by - py) * (cx - px)) * over;
    let rowB = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) * over;
    for (let y = y0; y <= y1; y++, rowA += ay1, rowB += by1) {
      let wa = rowA;
      let wb = rowB;
      let i = y * width + x0;
      for (let x = x0; x <= x1; x++, i++, wa += ax1, wb += bx1) {
        const wc = 1 - wa - wb;
        if (wa < -1e-4 || wb < -1e-4 || wc < -1e-4) continue;
        const depth = az * wa + bz * wb + cz * wc;
        if (depth <= near[i]!) continue;

        let r = red;
        let g = green;
        let bl = blue;
        if (ruled) {
          const gy = base[a * 3 + 1]! * wa + base[b * 3 + 1]! * wb + base[c * 3 + 1]! * wc;
          if (skin) {
            if (gy < skin.shod) continue;
            if (gy > coverFrom && gy < coverTo && baked[a * 3 + 2]! * wa + baked[b * 3 + 2]! * wb + baked[c * 3 + 2]! * wc < 0.5)
              continue;
            const layered = smoothstep(0.48, 0.52, baked[a * 3]! * wa + baked[b * 3]! * wb + baked[c * 3]! * wc);
            if (layered > 0) {
              r += (skin.layer[0] - r) * layered;
              g += (skin.layer[1] - g) * layered;
              bl += (skin.layer[2] - bl) * layered;
            }
          } else {
            if (gy > hem) continue;
            if (hidden && gy > hidden.from && gy < hidden.to) {
              const gx = base[a * 3]! * wa + base[b * 3]! * wb + base[c * 3]! * wc;
              if (Math.abs(gx) < hidden.half) continue;
            }
          }
        }
        if (print && facing) {
          const front = facing[a]! * wa + facing[b]! * wb + facing[c]! * wc;
          const side = front > 0 ? print.front : print.back;
          if (side) {
            const u = (base[a * 3]! * wa + base[b * 3]! * wb + base[c * 3]! * wc - print.area[0]) / print.area[2];
            const v = (base[a * 3 + 1]! * wa + base[b * 3 + 1]! * wb + base[c * 3 + 1]! * wc - print.area[1]) / print.area[3];
            if (u > 0 && u < 1 && v > 0 && v < 1) {
              const ink = inkAt(side, front > 0 ? u : 1 - u, 1 - v) * smoothstep(0.12, 0.3, Math.abs(front));
              if (ink > 0) {
                r += (INK[0]! - r) * ink;
                g += (INK[1]! - g) * ink;
                bl += (INK[2]! - bl) * ink;
              }
            }
          }
        }
        if (!seen) {
          seen = true;
          if (inside) insideLight(a, b, c);
          else {
            light(a);
            light(b);
            light(c);
          }
        }
        near[i] = depth;
        const plain = from[la + 3]! * wa + from[lb + 3]! * wb + from[lc + 3]! * wc;
        pixels[i] = toPixel(
          r * (from[la]! * wa + from[lb]! * wb + from[lc]! * wc) + plain,
          g * (from[la + 1]! * wa + from[lb + 1]! * wb + from[lc + 1]! * wc) + plain,
          bl * (from[la + 2]! * wa + from[lb + 2]! * wb + from[lc + 2]! * wc) + plain,
        );
      }
    }
  }

  /** The inside is a small part of any picture, so a whole triangle gets one light. */
  function insideLight(a: number, b: number, c: number): void {
    const i = a * 3;
    const j = b * 3;
    const k = c * 3;
    const x = normal[i]! + normal[j]! + normal[k]!;
    const y = normal[i + 1]! + normal[j + 1]! + normal[k + 1]!;
    const z = normal[i + 2]! + normal[j + 2]! + normal[k + 2]!;
    const length = -(Math.hypot(x, y, z) || 1);
    const folds = ((baked[i]! + baked[j]! + baked[k]!) / 3) * INSIDE;
    const nx = (x * cos + z * sin) / length;
    lightPoint(nx, y / length, (z * cos - x * sin) / length, 0, 0, 1, 0.3, folds, coat, own, 0);
  }
}

const INK = new Float32Array(3);
const STRAIGHT = Float32Array.from({ length: 256 }, (_, i) => {
  const s = i / 255;
  return s < 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
});

/** The artwork's colour at a point, into `INK`, and how much of it covers the cloth. */
function inkAt({ width, height, pixels }: ArtworkSide, u: number, v: number): number {
  const x = u * width - 0.5;
  const y = v * height - 0.5;
  const [x0, y0] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [x - x0, y - y0];
  let [r, g, b, cover] = [0, 0, 0, 0];
  for (let k = 0; k < 4; k++) {
    const [dx, dy] = [k & 1, k >> 1];
    const at = (clampTo(y0 + dy, height) * width + clampTo(x0 + dx, width)) * 4;
    const share = (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy) * (pixels[at + 3]! / 255);
    r += STRAIGHT[pixels[at]!]! * share;
    g += STRAIGHT[pixels[at + 1]!]! * share;
    b += STRAIGHT[pixels[at + 2]!]! * share;
    cover += share;
  }
  if (cover < 0.001) return 0;
  INK[0] = r / cover;
  INK[1] = g / cover;
  INK[2] = b / cover;
  return cover;
}

const clampTo = (v: number, size: number) => (v < 0 ? 0 : v >= size ? size - 1 : v);

/** A soft shadow on the floor under the feet, wherever nothing else was drawn. */
export function drawFloor(sheet: Sheet, { view }: Scene, { eye, zoom, midX, midY, cosTilt, sinTilt }: Lens): void {
  const [HALF_WIDTH, HALF_DEPTH, FORWARD] = [0.45, 0.31, 0.04];
  for (let y = Math.floor(midY); y < view.y + view.height; y++) {
    const up = -(y + 0.5 - midY) / zoom;
    // The way from the eye through this row, until it meets the floor.
    const [dy, dz] = [up * cosTilt - sinTilt, -up * sinTilt - cosTilt];
    if (dy >= 0) continue;
    const far = -eye[1] / dy;
    const z = (eye[2] + dz * far - FORWARD) / HALF_DEPTH;
    if (z * z >= 1) continue;
    for (let x = view.x; x < view.x + view.width; x++) {
      const i = y * sheet.width + x;
      if (sheet.near[i]! > 0) continue;
      const across = (eye[0] + ((x + 0.5 - midX) / zoom) * far) / HALF_WIDTH;
      const r = Math.sqrt(across * across + z * z);
      if (r >= 1) continue;
      const strength = r < 0.45 ? 0.55 - (0.35 * r) / 0.45 : 0.2 * (1 - (r - 0.45) / 0.55);
      sheet.pixels[i] = (Math.round(strength * 255) << 24) | (52 << 16) | (32 << 8) | 43;
    }
  }
}

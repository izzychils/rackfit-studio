import type { DesignDocument, SavedDesign } from '@/domain/shop/contract';
import { savedDesignSchema } from '@/domain/shop/contract';
import { isInside } from '@/domain/shop/placement';
import { callShop } from '@/features/cart/api';
import { ARTBOARD, PRINT_CM, SIDES, type Side } from './artboard';
import { isEmpty, type Sheet, type Sheets } from './draft';
import { markOf } from './objects';
import { shirtShape } from './shirt-shape';

/** Hosts refuse requests over about 4.5 MB, so all the pictures together stay under this. */
const MOST_BYTES = 4_000_000;
const SHARPNESS = [4.5, 3.5, 2.5];

export interface Finished {
  sides: Partial<Record<Side, { marks: ReturnType<typeof markOf>[]; art: (sharpness: number) => HTMLCanvasElement }>>;
  /** Sides with something hanging over the edge. */
  outside: Side[];
}

/** Draws both sides again on canvases of their own. No guides, no handles: only the artwork. */
export async function finish(sheets: Sheets): Promise<Finished> {
  const { StaticCanvas } = await import('fabric');
  const made: Finished = { sides: {}, outside: [] };
  for (const side of SIDES) {
    const sheet: Sheet | undefined = sheets[side];
    if (isEmpty(sheet)) continue;
    const canvas = new StaticCanvas(undefined, { ...ARTBOARD });
    await canvas.loadFromJSON(sheet!);
    canvas.renderAll();
    const marks = canvas.getObjects().map(markOf);
    if (!marks.every((m) => isInside(m, PRINT_CM))) made.outside.push(side);
    made.sides[side] = { marks, art: (sharpness) => canvas.toCanvasElement(sharpness) };
  }
  return made;
}

// Browsers that cannot write WebP hand back a PNG, which is accepted as well.
const toBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('empty'))), 'image/webp', 0.95));

/** The shirt with the design on it, for the cart. */
function previewOf(side: Side, color: string, art: HTMLCanvasElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 560;
  const c = canvas.getContext('2d')!;
  // 92 cm across, with the neck a little below the top.
  c.scale(560 / 92, 560 / 92);
  c.translate(46, 9);
  const { body, seams, collar } = shirtShape(side);
  c.fillStyle = color;
  c.fill(new Path2D(body));
  c.strokeStyle = 'rgb(24 20 31 / 0.28)';
  c.lineWidth = 0.25;
  for (const line of [body, seams, collar]) c.stroke(new Path2D(line));
  c.drawImage(art, -PRINT_CM.widthCm / 2, 13, PRINT_CM.widthCm, PRINT_CM.heightCm);
  return canvas;
}

interface Upload {
  finished: Finished;
  productId: string;
  parentId: string | null;
  color: string;
}

/** Saves this version of the design on the server, with where everything goes. */
export async function uploadDesign({ finished, productId, parentId, color }: Upload): Promise<SavedDesign> {
  const sides = Object.entries(finished.sides) as [Side, NonNullable<Finished['sides'][Side]>][];
  const [first] = sides;
  if (!first) throw new Error('Add something to print first.');
  const document: DesignDocument = {
    areaVersion: 1,
    sides: Object.fromEntries(sides.map(([side, { marks }]) => [side, { marks }])),
  };
  const preview = await toBlob(previewOf(first[0], color, first[1].art(2)));
  let art: [Side, Blob][] = [];
  for (const sharpness of SHARPNESS) {
    art = await Promise.all(
      sides.map(async ([side, { art: draw }]): Promise<[Side, Blob]> => [side, await toBlob(draw(sharpness))]),
    );
    if (art.reduce((sum, [, b]) => sum + b.size, preview.size) < MOST_BYTES) break;
  }
  const form = new FormData();
  form.set('design', JSON.stringify({ productId, parentId, document, mayUse: true }));
  for (const [side, blob] of art) form.set(side, blob, side);
  form.set('preview', preview, 'preview');
  return callShop('/designs', savedDesignSchema, { method: 'POST', body: form });
}

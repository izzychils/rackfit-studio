import { isInside } from '@/domain/design/placement';
import { ARTBOARD, PRINT_CM, SIDES, type Side } from './artboard';
import { isEmpty, type Sheets } from './draft';
import { markOf } from './objects';

/** Hosts on the way can refuse more than about 4.5 MB, so everything together stays under this. */
const MOST_BYTES = 4_000_000;
/** Pixels per canvas unit, sharpest first. The first that fits is used. */
const SHARPNESS = [4, 3, 2, 1.4];

type Draw = (sharpness: number) => HTMLCanvasElement;

export interface Finished {
  sides: Partial<Record<Side, Draw>>;
  /** Sides with something hanging over the edge. */
  outside: Side[];
}

/** Draws both sides again on canvases of their own. No guides, no handles: only the artwork. */
export async function finish(sheets: Sheets): Promise<Finished> {
  const { StaticCanvas } = await import('fabric');
  const made: Finished = { sides: {}, outside: [] };
  for (const side of SIDES) {
    const sheet = sheets[side];
    if (!sheet || isEmpty(sheet)) continue;
    const canvas = new StaticCanvas(undefined, { ...ARTBOARD });
    await canvas.loadFromJSON(sheet);
    canvas.renderAll();
    if (!canvas.getObjects().every((o, i) => isInside(markOf(o, i), PRINT_CM))) made.outside.push(side);
    made.sides[side] = (sharpness) => canvas.toCanvasElement(sharpness);
  }
  return made;
}

const toPng = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('empty'))), 'image/png'));

const PREVIEW_PX = 760;
/** Where the print sits on our picture of the tee, as shares of the picture. */
const ON_PICTURE = { x: 0.314, y: 0.222, width: 0.352, height: 0.4224 } as const;

/** The whole tee from the front on a plain background: the card in the lookbook, and what photo try-on is shown. */
async function previewOf(still: string, art: Draw | undefined): Promise<Blob> {
  const tee = new Image();
  tee.src = still;
  await tee.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PREVIEW_PX;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#eeebf2';
  c.fillRect(0, 0, PREVIEW_PX, PREVIEW_PX);
  c.drawImage(tee, 0, 0, PREVIEW_PX, PREVIEW_PX);
  const { x, y, width, height } = ON_PICTURE;
  if (art) c.drawImage(art(2), x * PREVIEW_PX, y * PREVIEW_PX, width * PREVIEW_PX, height * PREVIEW_PX);
  return toPng(canvas);
}

interface Drawing {
  sheets: Sheets;
  finished: Finished;
  /** Our picture of the tee in the colour that was chosen. */
  still: string;
  /** Sides that were printed when this was saved last. An empty one has to be sent, or the old print stays. */
  before: readonly Side[];
}

/** Everything the API keeps about a drawing: both sides to edit, both sides to print, and a picture. */
export async function drawingFields({
  sheets,
  finished,
  still,
  before,
}: Drawing): Promise<[name: string, file: Blob, as: string][]> {
  const artwork = new Blob([JSON.stringify({ front: sheets.front ?? null, back: sheets.back ?? null })], {
    type: 'application/json',
  });
  const preview = await previewOf(still, finished.sides.front);
  const nothing: Draw = (sharpness) => {
    const canvas = document.createElement('canvas');
    canvas.width = ARTBOARD.width * sharpness;
    canvas.height = ARTBOARD.height * sharpness;
    return canvas;
  };
  const printed = SIDES.flatMap((side) => {
    const draw = finished.sides[side] ?? (before.includes(side) ? nothing : undefined);
    return draw ? [{ side, draw }] : [];
  });
  for (const sharpness of SHARPNESS) {
    const prints = await Promise.all(printed.map(async ({ side, draw }) => ({ side, blob: await toPng(draw(sharpness)) })));
    const size = prints.reduce((sum, p) => sum + p.blob.size, artwork.size + preview.size);
    if (size < MOST_BYTES)
      return [
        ['artwork', artwork, 'artwork.json'],
        ...prints.map(({ side, blob }): [string, Blob, string] => [side, blob, `${side}.png`]),
        ['preview', preview, 'preview.png'],
      ];
  }
  throw new Error('The pictures on this tee are too large together. Use fewer of them, or smaller ones.');
}

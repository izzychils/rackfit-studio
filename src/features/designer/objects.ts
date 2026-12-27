import type * as Fabric from 'fabric';
import type { FabricImage, FabricObject } from 'fabric';
import { dpiOf, isInside, type Mark } from '@/domain/design/placement';
import { ARTBOARD, EXAMPLES, familyOf, FONTS, PRINT_CM, STAMPS, type FontId } from './artboard';

/** The piece of the design that is picked, in terms the controls can show. */
export interface Picked {
  kind: Mark['kind'];
  text?: string;
  fill?: string;
  fontId?: FontId;
  mark: Mark;
  inside: boolean;
  /** Dots per inch when printed. Only pictures have a fixed number of them. */
  dpi: number | null;
}

const isText = (o: FabricObject) => o.isType('IText', 'i-text');
const isPicture = (o: FabricObject): o is FabricImage => o.isType('Image', 'image', 'FabricImage');
const kindOf = (o: FabricObject): Mark['kind'] => (isText(o) ? 'text' : isPicture(o) ? 'picture' : 'stamp');

/** Fabric works in canvas units from a corner. Everything else works in shares of the print area, from the centre. */
export function markOf(o: FabricObject, layer: number): Mark {
  const middle = o.getCenterPoint();
  return {
    kind: kindOf(o),
    x: middle.x / ARTBOARD.width,
    y: middle.y / ARTBOARD.height,
    width: o.getScaledWidth() / ARTBOARD.width,
    height: o.getScaledHeight() / ARTBOARD.height,
    angle: Math.round((o.angle % 360) * 10) / 10,
    layer,
  };
}

export function describe(o: FabricObject | undefined): Picked | null {
  if (!o) return null;
  const mark = markOf(o, 0);
  const base = { kind: mark.kind, mark, inside: isInside(mark, PRINT_CM), dpi: null };
  if (isPicture(o)) return { ...base, dpi: dpiOf(o.width, mark.width, PRINT_CM.widthCm) };
  if (!isText(o)) return { ...base, fill: String(o.fill) };
  const t = o as FabricObject & { text: string; fontFamily: string };
  const font = FONTS.find((f) => familyOf(f) === t.fontFamily);
  return { ...base, text: t.text, fill: String(o.fill), ...(font && { fontId: font.id }) };
}

/** Words that would run off the shirt are set smaller. Nothing is ever made bigger. */
export function fitToBoard(o: FabricObject): void {
  const widest = ARTBOARD.width * 0.94;
  if (isText(o) && o.getScaledWidth() > widest) o.scaleToWidth(widest);
}

/** Turns an example into things that can be picked up and changed. */
export function marksOf(f: typeof Fabric, exampleId: string): FabricObject[] {
  const example = EXAMPLES.find((e) => e.id === exampleId);
  return (example?.marks ?? []).flatMap(({ text, stamp, font, fill, size, at, angle = 0 }): FabricObject[] => {
    const place = {
      left: ARTBOARD.width * at[0],
      top: ARTBOARD.height * at[1],
      originX: 'center',
      originY: 'center',
      angle,
      fill,
    } as const;
    if (text) {
      const face = FONTS.find((x) => x.id === font) ?? FONTS[0];
      const style = { fontFamily: familyOf(face), fontWeight: face.weight, fontStyle: face.style } as const;
      return [new f.IText(text, { ...place, ...style, fontSize: size, textAlign: 'center' })];
    }
    const path = STAMPS.find((s) => s.id === stamp)?.path;
    return path ? [new f.Path(path, { ...place, scaleX: size / 100, scaleY: size / 100 })] : [];
  });
}

/** Purple handles that a finger can hit. */
export const HANDLES = {
  borderColor: '#6747e0',
  borderScaleFactor: 1.5,
  cornerColor: '#ffffff',
  cornerStrokeColor: '#6747e0',
  cornerStyle: 'circle',
  cornerSize: 13,
  touchCornerSize: 30,
  transparentCorners: false,
  padding: 6,
} as const;

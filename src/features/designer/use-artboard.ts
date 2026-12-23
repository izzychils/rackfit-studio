import type * as Fabric from 'fabric';
import type { Canvas, FabricObject } from 'fabric';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { readPicture } from './read-picture';
import { ARTBOARD, EXAMPLES, familyOf, FONTS, INKS, PRINT_SCALE, STAMPS, type FontId, type Side } from './artboard';

export interface Picked {
  kind: 'text' | 'mark' | 'picture';
  text?: string;
  fill?: string;
  fontId?: FontId;
}

type Saved = ReturnType<Canvas['toObject']>;
const MAX_UNDO = 30;

const describe = (o: FabricObject | undefined): Picked | null => {
  if (!o) return null;
  if (o.isType('IText', 'i-text')) {
    const t = o as FabricObject & { text: string; fontFamily: string };
    const font = FONTS.find((f) => familyOf(f) === t.fontFamily);
    return { kind: 'text', text: t.text, fill: String(o.fill), ...(font && { fontId: font.id }) };
  }
  return o.isType('Image', 'image') ? { kind: 'picture' } : { kind: 'mark', fill: String(o.fill) };
};

/** Words that would run off the shirt are set smaller. Nothing is ever made bigger. */
function fitToBoard(object: FabricObject): void {
  const widest = ARTBOARD.width * 0.94;
  if (object.isType('IText', 'i-text') && object.getScaledWidth() > widest) object.scaleToWidth(widest);
}

/** Turns an example into things that can be picked up and changed. */
function marksOf(f: typeof Fabric, exampleId: string): FabricObject[] {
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

/**
 * Owns the Fabric.js canvas. React decides what the buttons do; Fabric draws,
 * drags, scales and rotates. `onPrint` gets a fresh picture after every change.
 */
export function useArtboard(
  element: RefObject<HTMLCanvasElement | null>,
  side: Side,
  onPrint: (side: Side, art: HTMLCanvasElement) => void,
  /** What is on the shirt when the page opens. */
  opening: string,
) {
  const canvas = useRef<Canvas | null>(null);
  const fabric = useRef<typeof Fabric | null>(null);
  const sides = useRef<Partial<Record<Side, Saved>>>({});
  const history = useRef<Saved[]>([]);
  /** What undo goes back to when every change since has been undone. */
  const before = useRef<Saved | undefined>(undefined);
  const current = useRef(side);
  const print = useRef(onPrint);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [ready, setReady] = useState(false);
  const [count, setCount] = useState(0);
  useEffect(() => {
    print.current = onPrint;
  });

  /** Sends the artwork out without its selection handles. */
  const publish = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    print.current(current.current, c.toCanvasElement(PRINT_SCALE));
    setCount(c.getObjects().length);
  }, []);
  const changed = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    history.current = [...history.current.slice(-MAX_UNDO), c.toObject()];
    setPicked(describe(c.getActiveObject()));
    publish();
  }, [publish]);

  /** Clears this side and puts an example on it. An unknown id leaves it blank. */
  const start = useCallback(
    (exampleId: string) => {
      const [c, f] = [canvas.current, fabric.current];
      if (!c || !f) return;
      c.discardActiveObject();
      c.remove(...c.getObjects());
      c.add(...marksOf(f, exampleId));
      c.requestRenderAll();
      changed();
    },
    [changed],
  );

  useEffect(() => {
    let gone = false;
    let made: Canvas | undefined;
    // Letters are measured once, so their fonts have to be here first.
    void Promise.all([import('fabric'), document.fonts.ready]).then(([f]) => {
      if (gone || !element.current) return;
      fabric.current = f;
      Object.assign(f.InteractiveFabricObject.ownDefaults, {
        borderColor: '#6747e0',
        borderScaleFactor: 1.5,
        cornerColor: '#ffffff',
        cornerStrokeColor: '#6747e0',
        cornerStyle: 'circle',
        cornerSize: 13,
        touchCornerSize: 30,
        transparentCorners: false,
        padding: 6,
      });
      made = new f.Canvas(element.current, { ...ARTBOARD, selection: false, preserveObjectStacking: true });
      canvas.current = made;
      const select = () => setPicked(describe(made?.getActiveObject()));
      made.on('selection:created', select);
      made.on('selection:updated', select);
      made.on('selection:cleared', () => setPicked(null));
      made.on('object:modified', changed);
      made.on('text:changed', changed);
      // While something is being dragged, the shirt keeps up with it.
      let waiting = false;
      const live = () => {
        if (waiting) return;
        waiting = true;
        requestAnimationFrame(() => {
          waiting = false;
          publish();
        });
      };
      made.on('object:moving', live);
      made.on('object:scaling', live);
      made.on('object:rotating', live);
      setReady(true);
      start(opening);
    });
    return () => {
      gone = true;
      canvas.current = null;
      void made?.dispose();
    };
  }, [element, changed, publish, start, opening]);

  const load = useCallback(
    async (state: Saved | undefined) => {
      const c = canvas.current;
      if (!c) return;
      c.discardActiveObject();
      if (state) await c.loadFromJSON(state);
      else c.clear();
      c.requestRenderAll();
      publish();
    },
    [publish],
  );

  // Each side keeps its own artwork.
  useEffect(() => {
    const c = canvas.current;
    if (!c || current.current === side) return;
    sides.current[current.current] = c.toObject();
    current.current = side;
    history.current = [];
    before.current = sides.current[side];
    void load(before.current);
  }, [side, load]);

  const place = (object: FabricObject) => {
    const c = canvas.current;
    if (!c) return;
    object.set({ left: ARTBOARD.width / 2, top: ARTBOARD.height * 0.4, originX: 'center', originY: 'center' });
    c.add(object);
    c.setActiveObject(object);
    c.requestRenderAll();
    changed();
  };
  const edit = (props: Record<string, unknown>) => {
    const c = canvas.current;
    const object = c?.getActiveObject();
    if (!c || !object) return;
    object.set(props);
    fitToBoard(object);
    object.setCoords();
    c.requestRenderAll();
    changed();
  };

  return {
    ready,
    picked,
    count,
    start,
    addText: (text: string) => {
      const font = FONTS[0];
      if (fabric.current)
        place(
          new fabric.current.IText(text, {
            fontFamily: familyOf(font),
            fontWeight: font.weight,
            fontSize: 64,
            fill: INKS[0],
            textAlign: 'center',
          }),
        );
    },
    addStamp: (id: string) => {
      const stamp = STAMPS.find((s) => s.id === id);
      if (fabric.current && stamp) place(new fabric.current.Path(stamp.path, { fill: INKS[2], scaleX: 1.7, scaleY: 1.7 }));
    },
    addPicture: async (file: File) => {
      if (!fabric.current) return;
      const picture = await fabric.current.FabricImage.fromURL(await readPicture(file));
      picture.scaleToWidth(ARTBOARD.width * 0.6);
      place(picture);
    },
    setText: (text: string) => edit({ text }),
    setFill: (fill: string) => edit({ fill }),
    setFont: (id: FontId) => {
      const font = FONTS.find((f) => f.id === id);
      if (font) edit({ fontFamily: familyOf(font), fontWeight: font.weight, fontStyle: font.style });
    },
    nudge: (dx: number, dy: number) => {
      const o = canvas.current?.getActiveObject();
      if (o) edit({ left: o.left + dx, top: o.top + dy });
    },
    resize: (factor: number) => {
      const o = canvas.current?.getActiveObject();
      if (o) edit({ scaleX: o.scaleX * factor, scaleY: o.scaleY * factor });
    },
    remove: () => {
      const c = canvas.current;
      const o = c?.getActiveObject();
      if (!c || !o) return;
      c.remove(o);
      c.discardActiveObject();
      c.requestRenderAll();
      changed();
    },
    undo: () => {
      history.current.pop();
      void load(history.current.at(-1) ?? before.current);
    },
    toPng: () => canvas.current?.toDataURL({ format: 'png', multiplier: 4 }) ?? null,
  };
}

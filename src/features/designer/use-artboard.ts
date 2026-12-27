import type * as Fabric from 'fabric';
import type { Canvas, FabricObject } from 'fabric';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { alignedX, boundsOf, snapTo, type Align } from '@/domain/design/placement';
import { ARTBOARD, familyOf, FONTS, INKS, PRINT_CM, PRINT_SCALE, STAMPS, type FontId, type Side } from './artboard';
import { isEmpty, type Sheet, type Sheets } from './draft';
import { useGuides } from './guides/settings';
import { begin, canRedo, canUndo, now, record, redo, undo, type History } from './history';
import { describe, fitToBoard, HANDLES, markOf, marksOf, type Picked } from './objects';
import { readPicture } from './read-picture';

const EMPTY: Sheet = { objects: [] };
export type Artboard = ReturnType<typeof useArtboard>;

interface Options {
  /** What is on the shirt when the page opens: an unfinished design, or an example. */
  sheets: Sheets;
  example: string;
  onPrint: (side: Side, art: HTMLCanvasElement) => void;
  onChange: (sheets: Sheets) => void;
}

/**
 * Owns the Fabric.js canvas. React decides what the buttons do; Fabric draws,
 * drags, scales and rotates. `onPrint` gets a fresh picture after every change.
 */
export function useArtboard(element: RefObject<HTMLCanvasElement | null>, side: Side, options: Options) {
  const canvas = useRef<Canvas | null>(null);
  const fabric = useRef<typeof Fabric | null>(null);
  const histories = useRef<Partial<Record<Side, History<Sheet>>>>({});
  /** The side on the board, and the side that was asked for last. */
  const current = useRef(side);
  const wanted = useRef(side);
  const latest = useRef(options);
  /** Loading a sheet takes a moment. One at a time, in the order they were asked for. */
  const queue = useRef<Promise<void>>(Promise.resolve());
  const [picked, setPicked] = useState<Picked | null>(null);
  const [ready, setReady] = useState(false);
  const [count, setCount] = useState(0);
  const [steps, setSteps] = useState({ canUndo: false, canRedo: false });
  const [empty, setEmpty] = useState(true);
  useEffect(() => {
    latest.current = options;
  });

  /** Sends the artwork out without its selection handles. */
  const publish = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    latest.current.onPrint(current.current, c.toCanvasElement(PRINT_SCALE));
    setCount(c.getObjects().length);
    setPicked(describe(c.getActiveObject()));
  }, []);
  const remember = useCallback((history: History<Sheet>) => {
    histories.current[current.current] = history;
    setSteps({ canUndo: canUndo(history), canRedo: canRedo(history) });
    const { front, back } = histories.current;
    setEmpty([front, back].every((h) => !h || isEmpty(now(h))));
    latest.current.onChange({ ...(front && { front: now(front) }), ...(back && { back: now(back) }) });
  }, []);
  const changed = useCallback(
    (as: string | null = null) => {
      const c = canvas.current;
      if (!c) return;
      const sheet = c.toObject() as Sheet;
      remember(record(histories.current[current.current] ?? begin(EMPTY), sheet, as));
      publish();
    },
    [publish, remember],
  );
  const load = useCallback(
    (sheet: Sheet) => {
      queue.current = queue.current.then(async () => {
        const c = canvas.current;
        if (!c) return;
        c.discardActiveObject();
        await c.loadFromJSON(sheet);
        c.requestRenderAll();
        publish();
      });
      return queue.current;
    },
    [publish],
  );

  useEffect(() => {
    let gone = false;
    let made: Canvas | undefined;
    // Letters are measured once, so their fonts have to be here first.
    void Promise.all([import('fabric'), document.fonts.ready]).then(async ([f]) => {
      if (gone || !element.current) return;
      fabric.current = f;
      Object.assign(f.InteractiveFabricObject.ownDefaults, HANDLES);
      made = new f.Canvas(element.current, { ...ARTBOARD, selection: false, preserveObjectStacking: true });
      canvas.current = made;
      const { hold } = useGuides.getState();
      const select = () => {
        hold(null, null);
        setPicked(describe(made?.getActiveObject()));
      };
      made.on('selection:created', select);
      made.on('selection:updated', select);
      made.on('selection:cleared', select);
      made.on('object:modified', () => {
        hold(null, null);
        changed();
      });
      made.on('text:changed', () => changed('typing'));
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
      made.on('object:moving', ({ target, e }) => {
        // Holding Alt lets go of the lines for a moment.
        if (useGuides.getState().snap && !(e as MouseEvent).altKey) settleOn(f, target, hold);
        else hold(null, null);
        live();
      });
      made.on('object:rotating', ({ target }) => {
        target.snapAngle = useGuides.getState().snap ? 45 : 0;
        target.snapThreshold = 5;
        live();
      });
      made.on('object:scaling', live);

      const { sheets, example } = latest.current;
      const fresh = !sheets.front && !sheets.back;
      if (fresh) made.add(...marksOf(f, example));
      const front = fresh ? (made.toObject() as Sheet) : (sheets.front ?? EMPTY);
      histories.current = { front: begin(front), back: begin(sheets.back ?? EMPTY) };
      setEmpty(isEmpty(front) && isEmpty(sheets.back));
      if (!fresh) {
        // The other side is printed once, so the shirt shows both from the start.
        current.current = 'back';
        await load(sheets.back ?? EMPTY);
        current.current = 'front';
      }
      await load(front);
      if (!gone) setReady(true);
    });
    return () => {
      gone = true;
      canvas.current = null;
      void made?.dispose();
    };
  }, [element, changed, publish, load]);

  // Each side keeps its own artwork, and its own steps to go back through.
  useEffect(() => {
    wanted.current = side;
    if (!canvas.current) return;
    void queue.current.then(() => {
      // Somebody quick is back where they started before the first turn was made.
      if (current.current === wanted.current) return;
      current.current = wanted.current;
      const history = (histories.current[wanted.current] ??= begin(EMPTY));
      setSteps({ canUndo: canUndo(history), canRedo: canRedo(history) });
      return load(now(history));
    });
  }, [side, load]);

  const step = (move: (h: History<Sheet>) => History<Sheet>) => {
    const history = histories.current[current.current];
    if (!history) return;
    const next = move(history);
    remember(next);
    void load(now(next));
  };
  const add = (object: FabricObject) => {
    const c = canvas.current;
    if (!c) return;
    object.set({ left: ARTBOARD.width / 2, top: ARTBOARD.height * 0.4, originX: 'center', originY: 'center' });
    c.add(object);
    c.setActiveObject(object);
    c.requestRenderAll();
    changed();
  };
  const edit = (change: (object: FabricObject) => void, as: string | null = null) => {
    const c = canvas.current;
    const object = c?.getActiveObject();
    if (!c || !object) return;
    change(object);
    object.setCoords();
    c.requestRenderAll();
    changed(as);
  };
  const setProps = (props: Record<string, unknown>, as: string | null = null) =>
    edit((o) => {
      o.set(props);
      fitToBoard(o);
    }, as);
  /** Moves the middle of a piece to a place given in shares of the area. */
  const centre = (o: FabricObject, x: number, y: number) => {
    if (fabric.current)
      o.setPositionByOrigin(new fabric.current.Point(x * ARTBOARD.width, y * ARTBOARD.height), 'center', 'center');
  };

  return {
    ready,
    picked,
    count,
    /** True when there is nothing on either side. */
    empty,
    ...steps,
    /** The newest version of both sides. */
    sheets: (): Sheets => {
      const { front, back } = histories.current;
      return { ...(front && { front: now(front) }), ...(back && { back: now(back) }) };
    },
    /** Clears this side and puts an example on it. An unknown id leaves it blank. */
    start: (exampleId: string) => {
      const [c, f] = [canvas.current, fabric.current];
      if (!c || !f) return;
      c.discardActiveObject();
      c.remove(...c.getObjects());
      c.add(...marksOf(f, exampleId));
      c.requestRenderAll();
      changed();
    },
    addText: (text: string) => {
      const font = FONTS[0];
      const look = {
        fontFamily: familyOf(font),
        fontWeight: font.weight,
        fontSize: 64,
        fill: INKS[0],
        textAlign: 'center',
      } as const;
      if (fabric.current) add(new fabric.current.IText(text, look));
    },
    addStamp: (id: string) => {
      const stamp = STAMPS.find((s) => s.id === id);
      if (fabric.current && stamp) add(new fabric.current.Path(stamp.path, { fill: INKS[2], scaleX: 1.7, scaleY: 1.7 }));
    },
    addPicture: async (file: File) => {
      if (!fabric.current) return;
      const picture = await fabric.current.FabricImage.fromURL(await readPicture(file));
      picture.scaleToWidth(ARTBOARD.width * 0.6);
      if (picture.getScaledHeight() > ARTBOARD.height * 0.76) picture.scaleToHeight(ARTBOARD.height * 0.76);
      add(picture);
    },
    setText: (text: string) => setProps({ text }, 'typing'),
    setFill: (fill: string) => setProps({ fill }),
    setFont: (id: FontId) => {
      const font = FONTS.find((f) => f.id === id);
      if (font) setProps({ fontFamily: familyOf(font), fontWeight: font.weight, fontStyle: font.style });
    },
    /** Exact numbers, in shares of the print area and degrees. */
    place: ({ x, y, width, angle }: { x?: number; y?: number; width?: number; angle?: number }) =>
      edit((o) => {
        const mark = markOf(o, 0);
        if (width !== undefined) o.scale((o.scaleX * width) / mark.width);
        if (angle !== undefined) o.rotate(angle);
        centre(o, x ?? mark.x, y ?? mark.y);
      }),
    align: (to: Align) =>
      edit((o) => {
        const mark = markOf(o, 0);
        centre(o, alignedX(mark, PRINT_CM, to), mark.y);
      }),
    nudge: (dx: number, dy: number) =>
      edit((o) => {
        const mark = markOf(o, 0);
        centre(o, mark.x + dx, mark.y + dy);
      }, 'nudge'),
    resize: (factor: number) =>
      edit((o) => {
        const mark = markOf(o, 0);
        o.scale(o.scaleX * factor);
        centre(o, mark.x, mark.y);
      }, 'resize'),
    /** Shrinks it only if it has to, then moves it just far enough. */
    bringIn: () =>
      edit((o) => {
        const { x, y } = markOf(o, 0);
        const size = boundsOf(markOf(o, 0), PRINT_CM);
        const largest = Math.max(size.right - size.left, size.bottom - size.top);
        if (largest > 1) o.scale(o.scaleX / largest);
        const b = boundsOf(markOf(o, 0), PRINT_CM);
        const [halfWide, halfHigh] = [(b.right - b.left) / 2, (b.bottom - b.top) / 2];
        centre(o, Math.min(1 - halfWide, Math.max(halfWide, x)), Math.min(1 - halfHigh, Math.max(halfHigh, y)));
      }),
    remove: () => {
      const c = canvas.current;
      const o = c?.getActiveObject();
      if (!c || !o) return;
      c.remove(o);
      c.discardActiveObject();
      c.requestRenderAll();
      changed();
    },
    undo: () => step(undo),
    redo: () => step(redo),
    reset: () => {
      const c = canvas.current;
      if (!c) return;
      c.discardActiveObject();
      c.remove(...c.getObjects());
      c.requestRenderAll();
      changed();
    },
    toPng: () => canvas.current?.toDataURL({ format: 'png', multiplier: 4 }) ?? null,
  };
}

/** Pulls a dragged piece onto a line it is close to, and says which. */
function settleOn(f: typeof Fabric, o: FabricObject, hold: (x: number | null, y: number | null) => void): void {
  const { x, y } = markOf(o, 0);
  const [sx, sy] = [snapTo(x), snapTo(y)];
  hold(sx === x ? null : sx, sy === y ? null : sy);
  if (sx !== x || sy !== y) o.setPositionByOrigin(new f.Point(sx * ARTBOARD.width, sy * ARTBOARD.height), 'center', 'center');
}

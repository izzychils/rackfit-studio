import { paintPicture } from './painter';
import type { Picture, Scene } from './types';

/** What to draw, in CSS pixels. */
export interface Shot {
  width: number;
  height: number;
  scenes: readonly Scene[];
}

/** More than this is no sharper to the eye, and slow to make. */
const MOST_PIXELS = 1_700_000;
/** Pixels per CSS pixel once nothing moves, and on a slow phone. The browser shrinks them again, which smooths the edges. */
const SHARP = 2;
const SOFTER = 1.5;
/** A first picture that took longer than this is from a slow phone, in milliseconds. */
const SLOW = 400;
/** Any less than this much sharper cannot be seen. */
const WORTH_IT = 1.15;
/** Still for this long means the turning is over. */
const SETTLED = 140;

/**
 * Keeps one canvas up to date. While something moves it draws small and fast,
 * always the newest thing asked for. Then it draws the same once more, sharply.
 */
export class Easel {
  readonly #canvas: HTMLCanvasElement;
  readonly #onDrawn: () => void;
  readonly #onFail: () => void;
  #next: { shot: Shot; sharp: boolean } | null = null;
  #busy = false;
  #closed = false;
  #timer: ReturnType<typeof setTimeout> | undefined;
  /** The least time a quick picture has taken here. The very first one is always slower than the rest. */
  #quickest = Infinity;

  constructor(canvas: HTMLCanvasElement, onDrawn: () => void, onFail: () => void) {
    this.#canvas = canvas;
    this.#onDrawn = onDrawn;
    this.#onFail = onFail;
  }

  show(shot: Shot): void {
    clearTimeout(this.#timer);
    this.#next = { shot, sharp: false };
    void this.#work();
  }

  close(): void {
    this.#closed = true;
    clearTimeout(this.#timer);
  }

  async #work(): Promise<void> {
    if (this.#busy) return;
    this.#busy = true;
    try {
      while (this.#next && !this.#closed) {
        const { shot, sharp } = this.#next;
        this.#next = null;
        const picture = enlarge(shot, sharp ? this.#sharpness(shot) : 1);
        const { pixels, took } = await paintPicture(picture);
        if (this.#closed) return;
        this.#put(picture, pixels);
        // Something newer is asked for already, so this one is only on its way there.
        if (!this.#next) this.#onDrawn();
        if (sharp) continue;
        this.#quickest = Math.min(this.#quickest, took);
        clearTimeout(this.#timer);
        if (this.#sharpness(shot) < WORTH_IT) continue;
        this.#timer = setTimeout(() => {
          this.#next ??= { shot, sharp: true };
          void this.#work();
        }, SETTLED);
      }
    } catch {
      if (!this.#closed) this.#onFail();
    } finally {
      this.#busy = false;
    }
  }

  #sharpness({ width, height }: Shot): number {
    return Math.min(this.#quickest > SLOW ? SOFTER : SHARP, Math.max(1, Math.sqrt(MOST_PIXELS / (width * height))));
  }

  #put({ width, height }: Picture, pixels: Uint8ClampedArray<ArrayBuffer>): void {
    if (this.#canvas.width !== width) this.#canvas.width = width;
    if (this.#canvas.height !== height) this.#canvas.height = height;
    this.#canvas.getContext('2d')?.putImageData(new ImageData(pixels, width, height), 0, 0);
  }
}

function enlarge({ width, height, scenes }: Shot, by: number): Picture {
  const px = (n: number) => Math.round(n * by);
  return {
    width: px(width),
    height: px(height),
    scenes: scenes.map((scene) => {
      const { x, y } = scene.view;
      const [left, top] = [px(x), px(y)];
      const view = { x: left, y: top, width: px(x + scene.view.width) - left, height: px(y + scene.view.height) - top };
      return { ...scene, view };
    }),
  };
}

import { useEffect, useRef, type RefObject } from 'react';

export interface Turn {
  angle: number;
  /** Radians per second, carried on after letting go. */
  speed: number;
  held: boolean;
  /** Told when a hand or a button turned it, for a view that only draws when it has to. */
  watchers: Set<() => void>;
}

/** Which way something faces. It changes many times a second, so it is asked for instead of handed over. */
export interface Angle {
  read: () => number;
  /** Calls back whenever it has changed, until the returned function is called. */
  watch: (changed: () => void) => () => void;
}

export const angleOf = (turn: RefObject<Turn>): Angle => ({
  read: () => turn.current.angle,
  watch: (changed) => {
    const { watchers } = turn.current;
    watchers.add(changed);
    return () => watchers.delete(changed);
  },
});

const tell = ({ watchers }: Turn) => watchers.forEach((changed) => changed());

/** Turns to an exact angle, for a button that does what dragging does. */
export function faceTo(turn: RefObject<Turn>, angle: number): void {
  turn.current.angle = angle;
  turn.current.speed = 0;
  tell(turn.current);
}

/** Sideways drags on an element become a turn. Read the ref once per frame. */
export function useDragTurn(ref: RefObject<HTMLElement | null>, start = 0): RefObject<Turn> {
  const turn = useRef<Turn>({ angle: start, speed: 0, held: false, watchers: new Set() });
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const { signal, abort } = withSignal();
    let last: { x: number; at: number } | null = null;
    element.addEventListener(
      'pointerdown',
      (e) => {
        if (!e.isPrimary) return;
        last = { x: e.clientX, at: e.timeStamp };
        turn.current.held = true;
        turn.current.speed = 0;
      },
      { signal },
    );
    window.addEventListener(
      'pointermove',
      (e) => {
        if (!last) return;
        const delta = (e.clientX - last.x) * 0.011;
        turn.current.angle += delta;
        turn.current.speed = delta / Math.max(0.008, (e.timeStamp - last.at) / 1000);
        last = { x: e.clientX, at: e.timeStamp };
        tell(turn.current);
      },
      { signal },
    );
    const up = () => {
      last = null;
      turn.current.held = false;
    };
    window.addEventListener('pointerup', up, { signal });
    window.addEventListener('pointercancel', up, { signal });
    return abort;
  }, [ref]);
  return turn;
}

function withSignal() {
  const controller = new AbortController();
  return { signal: controller.signal, abort: () => controller.abort() };
}

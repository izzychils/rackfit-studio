import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { useOverlay } from './store';

interface Point {
  x: number;
  y: number;
}

const STEP = 0.01;
const KEYS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-STEP, 0],
  ArrowRight: [STEP, 0],
  ArrowUp: [0, -STEP],
  ArrowDown: [0, STEP],
};

/** One finger moves the clothes, two make them larger or smaller. Arrow keys and + - do the same. */
export function useHands() {
  const down = useRef(new Map<number, Point>());
  const { move, grow } = useOverlay.getState();
  const spread = () => {
    const [a, b] = [...down.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const lift = (e: PointerEvent<HTMLElement>) => void down.current.delete(e.pointerId);
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      down.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const from = down.current.get(e.pointerId);
      if (!from) return;
      const width = e.currentTarget.clientWidth;
      const before = spread();
      down.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (down.current.size > 1) {
        const after = spread();
        if (before > 0 && after > 0) grow(after / before);
      } else move((e.clientX - from.x) / width, (e.clientY - from.y) / width);
    },
    onPointerUp: lift,
    onPointerCancel: lift,
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      const step = KEYS[e.key];
      const by = e.key === '+' || e.key === '=' ? 1.03 : e.key === '-' ? 1 / 1.03 : null;
      if (!step && !by) return;
      e.preventDefault();
      if (step) move(...step);
      if (by) grow(by);
    },
  };
}

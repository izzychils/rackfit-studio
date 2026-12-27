import { describe, expect, it } from 'vitest';
import { alignedX, boundsOf, dpiOf, isInside, snapTo, type Mark } from '@/domain/design/placement';
import { begin, canRedo, canUndo, now, record, redo, undo } from '@/features/designer/history';

const AREA = { widthCm: 29, heightCm: 34.8 };
const mark = (change: Partial<Mark> = {}): Mark => ({
  kind: 'text',
  x: 0.5,
  y: 0.5,
  width: 0.4,
  height: 0.1,
  angle: 0,
  layer: 0,
  ...change,
});

describe('placing a design', () => {
  it('snaps to a tenth and to the middle, and leaves the rest alone', () => {
    expect(snapTo(0.49)).toBe(0.5);
    expect(snapTo(0.315)).toBe(0.3);
    expect(snapTo(0.55)).toBe(0.55);
  });

  it('knows how much room a turned mark takes, in real centimetres', () => {
    const upright = boundsOf(mark({ angle: 90 }), AREA);
    // 11.6 cm of words standing up are a third of the height, not two fifths.
    expect(upright.bottom - upright.top).toBeCloseTo((0.4 * 29) / 34.8, 5);
    expect(upright.right - upright.left).toBeCloseTo((0.1 * 34.8) / 29, 5);
  });

  it('spots what hangs over the edge, also when only a corner does', () => {
    expect(isInside(mark(), AREA)).toBe(true);
    expect(isInside(mark({ x: 0.1 }), AREA)).toBe(false);
    expect(isInside(mark({ width: 0.99, height: 0.5 }), AREA)).toBe(true);
    expect(isInside(mark({ width: 0.99, height: 0.5, angle: 20 }), AREA)).toBe(false);
  });

  it('lines a mark up with either edge', () => {
    for (const to of ['left', 'center', 'right'] as const)
      expect(isInside(mark({ angle: 30, x: alignedX(mark({ angle: 30 }), AREA, to) }), AREA)).toBe(true);
    expect(alignedX(mark(), AREA, 'left')).toBeCloseTo(0.2);
  });

  it('works out how sharp a picture prints', () => {
    expect(dpiOf(1200, 0.5, 29)).toBe(210);
  });
});

describe('undo and redo', () => {
  it('goes back and forward, and forgets the future after a new change', () => {
    let h = record(record(begin('a'), 'b'), 'c');
    h = undo(undo(h));
    expect([now(h), canUndo(h), canRedo(h)]).toEqual(['a', false, true]);
    h = redo(h);
    expect(now(h)).toBe('b');
    h = record(h, 'd');
    expect([now(h), canRedo(h)]).toEqual(['d', false]);
  });

  it('counts one word of typing as one step', () => {
    let h = begin('');
    for (const text of ['h', 'he', 'hey']) h = record(h, text, 'typing');
    expect(now(undo(h))).toBe('');
    // Coming back to it later starts a new step.
    h = record(redo(undo(h)), 'hey!', 'typing');
    expect(now(undo(h))).toBe('hey');
  });
});

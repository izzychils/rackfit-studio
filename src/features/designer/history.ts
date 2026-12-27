/** Undo and redo for one side of the shirt. Each step is a whole picture of it. */
export interface History<T> {
  readonly steps: readonly T[];
  readonly at: number;
  /** What kind of change the newest step was, so that typing one word is one step. */
  readonly kind: string | null;
}

const MOST = 40;

export const begin = <T>(first: T): History<T> => ({ steps: [first], at: 0, kind: null });

export function record<T>({ steps, at, kind }: History<T>, step: T, as: string | null = null): History<T> {
  // More of the same typing replaces the newest step instead of adding one.
  const end = as !== null && as === kind && at === steps.length - 1 ? at : at + 1;
  const kept = [...steps.slice(0, end), step].slice(-MOST);
  return { steps: kept, at: kept.length - 1, kind: as };
}

export const canUndo = (h: History<unknown>): boolean => h.at > 0;
export const canRedo = (h: History<unknown>): boolean => h.at < h.steps.length - 1;
export const undo = <T>(h: History<T>): History<T> => (canUndo(h) ? { ...h, at: h.at - 1, kind: null } : h);
export const redo = <T>(h: History<T>): History<T> => (canRedo(h) ? { ...h, at: h.at + 1, kind: null } : h);
export const now = <T>(h: History<T>): T => h.steps[h.at]!;

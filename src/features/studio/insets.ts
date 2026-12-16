import { useLayoutEffect, useRef } from 'react';
import { create } from 'zustand';
import type { Insets } from '@/three/scene/framing';

type Edge = keyof Insets;

interface InsetState {
  sizes: Record<string, { edge: Edge; px: number }>;
}

const useInsetStore = create<InsetState>()(() => ({ sizes: {} }));

/**
 * Reports how much of the stage an overlay covers, so the camera can centre
 * the garment in what is left. Attach the ref to the overlay.
 */
export function useReportInset<T extends HTMLElement>(id: string, edgeFor: () => Edge) {
  const ref = useRef<T>(null);
  const edge = useRef(edgeFor);
  useLayoutEffect(() => {
    edge.current = edgeFor;
  });
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const side = edge.current();
      const rect = element.getBoundingClientRect();
      const size = side === 'top' || side === 'bottom' ? rect.height : rect.width;
      const margin = parseFloat(getComputedStyle(element)[side]);
      const px = size + (Number.isFinite(margin) ? Math.max(0, margin) : 0);
      useInsetStore.setState((s) => ({ sizes: { ...s.sizes, [id]: { edge: side, px } } }));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
      useInsetStore.setState((s) => {
        const { [id]: _gone, ...sizes } = s.sizes;
        return { sizes };
      });
    };
  }, [id]);
  return ref;
}

/** Total cover on each edge. Read outside React, once per frame. */
export function currentInsets(): Insets {
  const total: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  for (const { edge, px } of Object.values(useInsetStore.getState().sizes)) total[edge] += px;
  return total;
}

export const onInsetsChange = (listener: () => void): (() => void) => useInsetStore.subscribe(listener);

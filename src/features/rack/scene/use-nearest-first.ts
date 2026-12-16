import { useEffect, useState } from 'react';

/** Pieces that fit on a wide screen at once. */
const FIRST = 7;
const REST_AFTER_MS = 900;

/**
 * Loads what is in view first. A full rail is a couple of megabytes, and the
 * far end of it can wait until the near end is on screen.
 */
export function useNearestFirst(count: number, centre: number): (index: number) => boolean {
  const [all, setAll] = useState(count <= FIRST);
  useEffect(() => {
    if (all) return;
    const timer = setTimeout(() => setAll(true), REST_AFTER_MS);
    return () => clearTimeout(timer);
  }, [all]);
  const from = Math.min(Math.max(0, centre - Math.floor(FIRST / 2)), Math.max(0, count - FIRST));
  return (index) => all || (index >= from && index < from + FIRST);
}

import { useMedia } from './use-media';

/** True when the device asks for less motion. Follows changes live. */
export const useReducedMotion = (): boolean => useMedia('(prefers-reduced-motion: reduce)');

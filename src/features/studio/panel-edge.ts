/** Panels dock at the bottom on phones and on the right on wider screens. */
export const WIDE = '(min-width: 900px)';

export const panelEdge = (): 'right' | 'bottom' => (window.matchMedia(WIDE).matches ? 'right' : 'bottom');

/** Panels dock at the bottom on phones and on the right on wider screens. */
export const WIDE = '(min-width: 900px)';
/** Room for the pieces on the left as well as a panel on the right. */
export const ROOMY = '(min-width: 1180px)';

export const panelEdge = (): 'right' | 'bottom' => (window.matchMedia(WIDE).matches ? 'right' : 'bottom');

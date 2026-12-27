/**
 * The printable area of the tee, and how artwork maps onto it. Kept apart from
 * Fabric.js so the rest of the app can use these numbers without loading it.
 */

/** Canvas size in its own units. The texture is drawn at twice this. */
export const ARTBOARD = { width: 420, height: 504 } as const;
/** Pixels of texture per canvas unit. */
export const PRINT_SCALE = 2;

/** The same area on the cloth. */
export const PRINT_CM = { widthCm: 29, heightCm: 34.8 } as const;

/** Left edge, bottom edge, width and height in metres. y = 0 is the shoulder point. */
export const PRINT_AREA = { x: -0.145, y: -0.478, width: 0.29, height: 0.348 } as const;

/** The piece that is printed on. */
export const TEE = 'anchor-tee';
/** Height of the shoulder point when the tee is on the mannequin, in metres. */
export const WORN_SHOULDER = 1.533;

export const SIDES = ['front', 'back'] as const;
export type Side = (typeof SIDES)[number];

export const INKS = ['#18141f', '#ffffff', '#6747e0', '#cdf24a', '#e0492f', '#f2b632', '#2f7d6b', '#f3a9c0'] as const;

export const FONTS = [
  { id: 'sans', label: 'Sans', variable: '--font-instrument', family: 'sans-serif', weight: 700, style: 'normal' },
  { id: 'serif', label: 'Italic', variable: '--font-playfair', family: 'Georgia, serif', weight: 500, style: 'italic' },
  { id: 'mono', label: 'Typewriter', variable: null, family: 'Courier New, monospace', weight: 700, style: 'normal' },
  { id: 'poster', label: 'Poster', variable: null, family: 'Impact, Haettenschweiler, sans-serif', weight: 400, style: 'normal' },
] as const;
export type FontId = (typeof FONTS)[number]['id'];

/** The build renames web fonts, so their real name is read off the page. */
export function familyOf(font: (typeof FONTS)[number]): string {
  const loaded = font.variable && getComputedStyle(document.documentElement).getPropertyValue(font.variable).trim();
  return loaded ? `${loaded}, ${font.family}` : font.family;
}

/** Ready-made marks, as path data on a 100-unit square. */
export const STAMPS = [
  {
    id: 'sun',
    label: 'Sun',
    path: 'M50 26a24 24 0 1 0 0 48 24 24 0 0 0 0-48zM47 4h6v14h-6zM47 82h6v14h-6zM4 47h14v6H4zM82 47h14v6H82zM15.400 19.600l4.200-4.200 10 10-4.200 4.200zM70.400 74.600l4.200-4.200 10 10-4.200 4.200zM15.400 80.400l10-10 4.200 4.200-10 10zM70.400 25.400l10-10 4.200 4.200-10 10z',
  },
  { id: 'bolt', label: 'Bolt', path: 'M58 4L18 56h26l-8 40 46-56H54z' },
  { id: 'star', label: 'Star', path: 'M50 4l12 33h34L69 58l10 34-29-20-29 20 10-34L4 37h34z' },
  {
    id: 'wave',
    label: 'Wave',
    path: 'M4 40c12-16 24-16 35 0s23 16 35 0c8-10 15-14 22-11v14c-6-2-11 1-16 8-13 18-27 18-40 0-9-12-17-12-26 0-4 5-7 8-10 9zM4 66c12-16 24-16 35 0s23 16 35 0c8-10 15-14 22-11v14c-6-2-11 1-16 8-13 18-27 18-40 0-9-12-17-12-26 0-4 5-7 8-10 9z',
  },
  { id: 'heart', label: 'Heart', path: 'M50 90C12 62 4 44 8 29 13 10 38 8 50 28 62 8 87 10 92 29c4 15-4 33-42 61z' },
  {
    id: 'bloom',
    label: 'Bloom',
    path: 'M50 38c-8-34 30-34 14-6 26-22 42 12 10 14 34 4 18 40-6 18 18 30-22 36-18 6-4 30-44 24-18-6-24 22-40-14-6-18-32-2-16-36 10-14-16-28 22-28 14 6z',
  },
] as const;

interface Mark {
  /** Words, or the id of a stamp. */
  text?: string;
  stamp?: (typeof STAMPS)[number]['id'];
  font?: FontId;
  fill: string;
  /** Letter height for words, width for stamps, in canvas units. */
  size: number;
  /** Centre, as a share of the board. */
  at: readonly [x: number, y: number];
  angle?: number;
}

/** Somewhere to start. An empty shirt is a hard thing to look at. */
export const EXAMPLES: readonly { id: string; label: string; marks: readonly Mark[] }[] = [
  {
    id: 'sun-club',
    label: 'Sun club',
    marks: [
      { stamp: 'sun', fill: '#e0492f', size: 210, at: [0.5, 0.3] },
      { text: 'slow sun club', font: 'serif', fill: '#e0492f', size: 58, at: [0.5, 0.62] },
    ],
  },
  {
    id: 'loud',
    label: 'Loud',
    marks: [
      { text: 'TOO', font: 'sans', fill: '#6747e0', size: 150, at: [0.5, 0.2] },
      { text: 'LOUD', font: 'sans', fill: '#6747e0', size: 150, at: [0.5, 0.45] },
      { stamp: 'bolt', fill: '#f2b632', size: 150, at: [0.76, 0.66], angle: 14 },
    ],
  },
  {
    id: 'bloom',
    label: 'Bloom',
    marks: [
      { stamp: 'bloom', fill: '#f3a9c0', size: 250, at: [0.5, 0.34] },
      { text: 'soft days', font: 'serif', fill: '#2f7d6b', size: 66, at: [0.5, 0.36], angle: -7 },
    ],
  },
];

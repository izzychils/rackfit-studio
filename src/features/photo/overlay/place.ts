import type { Selection } from '@/domain/catalog/catalog';
import { placeOf, type Place } from '@/domain/catalog/kinds';

/**
 * Where a garment picture goes on a photo. Across the photo is 1, and down is
 * measured in the same unit, so nothing here depends on how large it is shown.
 */
export interface Stance {
  /** Middle of the body. */
  x: number;
  /** Top of the head. */
  top: number;
  /** How much of the photo's width one centimetre takes up. */
  perCm: number;
}

/** A shopper's own correction to one piece, on top of where it was put. */
export interface Nudge {
  x: number;
  y: number;
  scale: number;
  angle: number;
  hidden: boolean;
}
export const NO_NUDGE: Nudge = { x: 0, y: 0, scale: 1, angle: 0, hidden: false };

/** The part of a picture that is not empty, as shares of it. */
export interface Ink {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Width over height of the whole picture. */
  aspect: number;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type View = 'half' | 'full';
/** A tall photo is usually of a whole person. */
export const guessView = (aspect: number): View => (aspect > 1.55 ? 'full' : 'half');

/** The camera's outline puts the head and shoulders here, so a guided photo starts out right. */
export function stanceFor(view: View, aspect: number, heightCm: number): Stance {
  if (view === 'full') return { x: 0.5, top: 0.07 * aspect, perCm: (0.86 * aspect) / heightCm };
  const share = aspect / (4 / 3);
  return { x: 0.5, top: 0.11 * share, perCm: 0.0125 * share };
}

interface Spot {
  /** Centimetres below the top of the head, to the top of the piece. */
  y: number;
  /** Centimetres right of the middle, to the middle of the piece. */
  x: number;
  /** One of the two is given. The picture decides the other. */
  height?: number;
  width?: number;
}

const NECK = 0.152;
const WAIST = 0.4;

function spotOf({ product, size }: Selection, heightCm: number): Spot {
  const { length, inseam, rise } = size.garment;
  const place = placeOf(product);
  const spots: Record<Place, Spot> = {
    upper: { y: NECK * heightCm, x: 0, height: length ?? 68 },
    outer: { y: (NECK - 0.008) * heightCm, x: 0, height: (length ?? 70) * 1.03 },
    whole: { y: NECK * heightCm, x: 0, height: length ?? 95 },
    lower: { y: WAIST * heightCm, x: 0, height: length ?? (inseam ?? 78) + (rise ?? 28) },
    feet: { y: 0.945 * heightCm, x: 0, width: 34 },
    head: { y: -0.012 * heightCm, x: 0, width: 23 },
    eyes: { y: 0.052 * heightCm, x: 0, width: 15 },
    hand: { y: 0.5 * heightCm, x: 0.2 * heightCm, width: 36 },
  };
  return spots[place];
}

/** The box the visible part of a garment fills, before anything is turned. */
export function boxFor(piece: Selection, ink: Ink, stance: Stance, heightCm: number, nudge: Nudge = NO_NUDGE): Box {
  const spot = spotOf(piece, heightCm);
  const shape = (ink.width * ink.aspect) / ink.height;
  const height = (spot.height ?? (spot.width ?? 30) / shape) * stance.perCm;
  const width = height * shape;
  const middle = { x: stance.x + spot.x * stance.perCm + nudge.x, y: stance.top + spot.y * stance.perCm + height / 2 + nudge.y };
  return {
    x: middle.x - (width * nudge.scale) / 2,
    y: middle.y - (height * nudge.scale) / 2,
    width: width * nudge.scale,
    height: height * nudge.scale,
  };
}

/** The box for the whole picture, empty edges included, so that its visible part lands in `box`. */
export const pictureBox = (box: Box, ink: Ink): Box => ({
  x: box.x - (ink.x / ink.width) * box.width,
  y: box.y - (ink.y / ink.height) * box.height,
  width: box.width / ink.width,
  height: box.height / ink.height,
});

/** Underneath first. */
const ORDER: readonly Place[] = ['feet', 'lower', 'upper', 'whole', 'outer', 'hand', 'head', 'eyes'];
export const inOrder = (pieces: readonly Selection[]): Selection[] =>
  [...pieces].sort((a, b) => ORDER.indexOf(placeOf(a.product)) - ORDER.indexOf(placeOf(b.product)));

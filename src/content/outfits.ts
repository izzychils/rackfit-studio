import type { Category } from '../domain/catalog/schema.ts';
import type { PieceRef } from '../domain/styling/outfit.ts';

/** What the avatar wears around the piece being tried, so it is never half dressed. */
export const COMPANIONS: Record<Category, readonly PieceRef[]> = {
  tops: [
    { productId: 'drift-jean', colorId: 'rinse' },
    { productId: 'orbit-low', colorId: 'bone-lilac' },
  ],
  bottoms: [
    { productId: 'anchor-tee', colorId: 'chalk' },
    { productId: 'orbit-low', colorId: 'bone-lilac' },
  ],
  'one-piece': [{ productId: 'orbit-low', colorId: 'bone-lilac' }],
  outerwear: [
    { productId: 'anchor-tee', colorId: 'chalk' },
    { productId: 'drift-jean', colorId: 'rinse' },
    { productId: 'orbit-low', colorId: 'bone-lilac' },
  ],
  shoes: [
    { productId: 'canyon-cord', colorId: 'bark' },
    { productId: 'anchor-tee', colorId: 'chalk' },
  ],
  accessories: [
    { productId: 'loft-crew', colorId: 'oat' },
    { productId: 'drift-jean', colorId: 'washed' },
    { productId: 'orbit-low', colorId: 'bone-lilac' },
  ],
};

/** Pieces that ask for something different from the rest of their category. */
const EXCEPTIONS: Readonly<Record<string, readonly PieceRef[]>> = {
  'harbour-shirt-dress': [{ productId: 'penny-loafer', colorId: 'chestnut' }],
  'dune-slide': [
    { productId: 'tide-short', colorId: 'sage' },
    { productId: 'cove-camp-shirt', colorId: 'butter' },
  ],
};

/** The rest of the outfit for a piece that is being tried on. */
export const companionsFor = ({ id, category }: { id: string; category: Category }): readonly PieceRef[] =>
  EXCEPTIONS[id] ?? COMPANIONS[category];

export interface Look {
  /** Links carry it, so it is never changed and never used again for another outfit. */
  id: string;
  title: string;
  /** One line on why it works. */
  note: string;
  mood: string;
  preset: 'man' | 'woman';
  /** Page colour behind the look. */
  tone: string;
  pieces: readonly PieceRef[];
}

const looks: readonly Look[] = [
  {
    id: 'soft-landing',
    title: 'Soft Landing',
    note: 'A lilac bomber does the talking. Rinse denim and bone leather stay quiet under it.',
    mood: 'City, early',
    preset: 'man',
    tone: '#dcd3ee',
    pieces: [
      { productId: 'halo-bomber', colorId: 'lilac' },
      { productId: 'anchor-tee', colorId: 'chalk' },
      { productId: 'drift-jean', colorId: 'rinse' },
      { productId: 'orbit-low', colorId: 'bone-lilac' },
    ],
  },
  {
    id: 'slow-sunday',
    title: 'Slow Sunday',
    note: 'Fleece on fleece, in two shades of the same idea. The beanie makes it look planned.',
    mood: 'Indoors, mostly',
    preset: 'man',
    tone: '#d9dbe0',
    pieces: [
      { productId: 'dock-hoodie', colorId: 'marine' },
      { productId: 'ease-jogger', colorId: 'ash' },
      { productId: 'pulse-runner', colorId: 'frost-coral' },
      { productId: 'ribline-beanie', colorId: 'ember' },
    ],
  },
  {
    id: 'gallery-hours',
    title: 'Gallery Hours',
    note: 'A plain black tank over a full circle skirt. All the movement is below the waist.',
    mood: 'Openings',
    preset: 'woman',
    tone: '#ead9d2',
    pieces: [
      { productId: 'sable-tank', colorId: 'black' },
      { productId: 'lumen-pleat-skirt', colorId: 'champagne' },
      { productId: 'penny-loafer', colorId: 'cherry' },
      { productId: 'prism-sunglasses', colorId: 'tortoise' },
    ],
  },
  {
    id: 'long-lunch',
    title: 'Long Lunch',
    note: 'Open collar, drawcord shorts, slides. Nothing here needs ironing.',
    mood: 'Coast',
    preset: 'man',
    tone: '#d3e4e1',
    pieces: [
      { productId: 'cove-camp-shirt', colorId: 'butter' },
      { productId: 'tide-short', colorId: 'sage' },
      { productId: 'dune-slide', colorId: 'sand' },
      { productId: 'shade-bucket', colorId: 'ink' },
    ],
  },
  {
    id: 'cold-start',
    title: 'Cold Start',
    note: 'One loud puffer, everything else dark. Pockets for all of it.',
    mood: 'Trail to town',
    preset: 'man',
    tone: '#ecd7cc',
    pieces: [
      { productId: 'summit-puffer', colorId: 'ember' },
      { productId: 'anchor-tee', colorId: 'ink' },
      { productId: 'ridge-cargo', colorId: 'black' },
      { productId: 'borough-chelsea', colorId: 'tobacco' },
    ],
  },
  {
    id: 'market-run',
    title: 'Market Run',
    note: 'A white oxford left out over linen, with a tote big enough for flowers.',
    mood: 'Saturday',
    preset: 'woman',
    tone: '#dfe5d6',
    pieces: [
      { productId: 'quill-oxford', colorId: 'white' },
      { productId: 'meadow-midi', colorId: 'fern' },
      { productId: 'court-high', colorId: 'white-red' },
      { productId: 'market-tote', colorId: 'natural' },
    ],
  },
];

/** Nothing on the site can change a look while it is running. */
export const LOOKS: readonly Look[] = Object.freeze(
  looks.map((look) => Object.freeze({ ...look, pieces: Object.freeze(look.pieces.map((p) => Object.freeze({ ...p }))) })),
);

import { useMemo } from 'react';
import { create } from 'zustand';
import { catalog } from '@/content';
import { LOOKS, type Look } from '@/content/outfits';
import {
  applyBuild,
  applyVolume,
  defaultProfile,
  PRESETS,
  setDimension,
  type AvatarProfile,
  type BodyPoint,
  type BuildId,
  type PresetId,
  type SkinToneId,
} from '@/domain/avatar/profile';
import type { Selection, SelectionIds } from '@/domain/catalog/catalog';
import { conflictsWith, placeOf, PLACES, type Place } from '@/domain/catalog/kinds';
import type { Category } from '@/domain/catalog/schema';
import type { Unit } from '@/domain/measurements';
import { inTheWay, type Worn } from '@/domain/styling/outfit';
import { addLook, isLook, lookProfile, wornAs, type Keep } from './look';
import { pieceIndex, piecesIn } from './pieces';

/**
 * What the shopper is looking at. There is one selection, and the rack, the
 * photo room and the avatar all read it, so nothing has to be chosen twice.
 */

export type Stage = 'browse' | 'detail' | 'fitting';
export type Room = 'avatar' | 'photo';
export type Display = '3d' | 'list';

type PieceIds = { productId: string } & Partial<SelectionIds>;

/** Something that would take clothes off, waiting for a yes. */
export interface Question {
  /** The piece that wants to go on. */
  ids: PieceIds;
  /** What it would take the place of. */
  places: readonly Place[];
  then: 'swap' | 'enter';
  /** Where an `enter` was going. */
  room?: Room;
}

export interface StudioState {
  /** False until the address bar and saved look have been read. */
  ready: boolean;
  stage: Stage;
  category: Category;
  /** Piece nearest the middle of the rail, remembered per category. */
  position: Record<Category, number>;
  /** Piece turned to face the shopper, if any. */
  facing: number | null;
  selection: SelectionIds | null;
  /** Second size in the A/B comparison. The first is the selected size. */
  compareSizeId: string | null;
  room: Room;
  profile: AvatarProfile;
  /** True once the shopper has picked or changed the body themselves. */
  bodyChosen: boolean;
  /** Dresses the avatar in a whole outfit around the piece being tried. */
  styled: boolean;
  /** What the shopper has put on so far. It stays on while they try something else. */
  worn: Worn;
  /** The outfit a look took the place of, so it can be put back on. */
  own: Worn | null;
  /** A dress takes the place of a top and trousers, so it asks first. */
  asking: Question | null;
  /** Changes to the suggested size whenever the body changes. Off means the same garment stays on. */
  follow: boolean;
  unit: Unit;
  display: Display;
  /** Why the app left 3D by itself, so it can say so. */
  displayReason: 'choice' | 'no-webgl' | 'slow' | null;
}

export interface StudioActions {
  showCategory: (category: Category) => void;
  moveTo: (index: number) => void;
  /** First tap turns a piece around, second tap opens it. */
  tapPiece: (index: number) => void;
  open: (ids: PieceIds) => void;
  /** Changes to another piece without leaving the room. */
  swap: (ids: PieceIds) => void;
  /** Straight from the rack onto the avatar. */
  tryOn: (ids: PieceIds) => void;
  /** The answer to the question about taking something off. */
  answer: (yes: boolean) => void;
  takeOff: (place: Place) => void;
  /** Puts on a look exactly as it is in the lookbook, instead of what is on or together with it. */
  wearLook: (look: Look, keep: Keep) => void;
  /** Back to the outfit from before the look. */
  putOwnBack: () => void;
  selectColor: (colorId: string) => void;
  selectSize: (sizeId: string) => void;
  selectCompareSize: (sizeId: string | null) => void;
  enterRoom: (room: Room) => void;
  back: () => void;
  setDisplay: (display: Display, reason?: StudioState['displayReason']) => void;
  setPreset: (preset: PresetId) => void;
  setBuild: (build: BuildId) => void;
  setVolume: (volume: number) => void;
  setBody: (point: BodyPoint, cm: number, source: 'slider' | 'measured') => void;
  resetBody: () => void;
  /** Takes on a body that was set up somewhere else on the site. */
  wearBody: (profile: AvatarProfile) => void;
  setSkinTone: (tone: SkinToneId) => void;
  setStyled: (styled: boolean) => void;
  setFollow: (follow: boolean) => void;
  setUnit: (unit: Unit) => void;
  hydrate: (state: Partial<StudioState>) => void;
}

function initialState(): StudioState {
  return {
    ready: false,
    stage: 'browse',
    category: 'tops',
    position: { tops: 0, bottoms: 0, 'one-piece': 0, outerwear: 0, shoes: 0, accessories: 0 },
    facing: null,
    selection: null,
    compareSizeId: null,
    room: 'avatar',
    profile: defaultProfile(),
    bodyChosen: false,
    styled: true,
    worn: {},
    own: null,
    asking: null,
    follow: false,
    unit: 'cm',
    display: '3d',
    displayReason: null,
  };
}

const idsOf = ({ product, colorway, size }: Selection): SelectionIds => ({
  productId: product.id,
  colorId: colorway.id,
  sizeId: size.id,
});

/** The size to compare with first: the other half of the pair the product suggests, or a neighbour. */
export function suggestCompareSize({ product, size }: Selection): string | null {
  const [a, b] = product.compareSizeIds ?? [];
  if (a && b) return size.id === b ? a : b;
  return product.sizes.find((s) => s.id !== size.id && s.available)?.id ?? null;
}

/** Sampled on the woman mannequin, so that is where they open. */
const isSkirted = (productId: string): boolean => {
  const product = catalog.find(productId);
  return product?.asset.kind === 'skirt' || product?.category === 'one-piece';
};

/** The body a piece opens on. The shopper's own choice always wins. */
function startingBody(state: StudioState, productId: string): AvatarProfile {
  const { bodyChosen, profile } = state;
  if (bodyChosen) return profile;
  const outfit = Object.values(wornNow(state)).flatMap((p) => p?.productId ?? []);
  const presetId = lookOn(state)?.preset ?? ([productId, ...outfit].some(isSkirted) ? 'woman' : 'man');
  return profile.presetId === presetId ? profile : defaultProfile(presetId, profile.skinToneId);
}

/**
 * Keeps the piece on the avatar on, for when something else is tried next. A
 * size nobody chose is left out, so a change of body can still change it.
 */
export function wornNow({ stage, selection, worn }: Pick<StudioState, 'stage' | 'selection' | 'worn'>): Worn {
  const product = stage === 'fitting' && selection ? catalog.find(selection.productId) : undefined;
  if (!product || !selection) return worn;
  const { productId, colorId, sizeId } = selection;
  const chosen = sizeId !== product.defaultSizeId;
  const place = placeOf(product);
  return { ...without(worn, conflictsWith(place)), [place]: { productId, colorId, ...(chosen && { sizeId }) } };
}

/** The look that is on, if what is on is exactly one of them. */
export function lookOn(state: Pick<StudioState, 'stage' | 'selection' | 'worn' | 'styled'>): Look | undefined {
  const worn = wornNow(state);
  return state.styled ? LOOKS.find((look) => isLook(worn, look)) : undefined;
}

const without = (worn: Worn, places: readonly Place[]): Worn => {
  const left = { ...worn };
  for (const place of places) delete left[place];
  return left;
};

function opened(selection: Selection, state: StudioState): Partial<StudioState> {
  const ids = idsOf(selection);
  const index = pieceIndex(ids.productId, ids.colorId);
  return {
    selection: ids,
    category: selection.product.category,
    facing: index,
    position: { ...state.position, [selection.product.category]: index },
    compareSizeId: null,
    worn: wornNow(state),
  };
}

export const useStudio = create<StudioState & StudioActions>()((set, get) => ({
  ...initialState(),

  showCategory: (category) => set((s) => ({ category, stage: 'browse', facing: null, selection: null, worn: wornNow(s) })),

  moveTo: (index) =>
    set((s) => {
      const end = piecesIn(s.category).length - 1;
      const next = Math.min(end, Math.max(0, index));
      return { position: { ...s.position, [s.category]: next }, facing: s.facing === next ? s.facing : null };
    }),

  tapPiece: (index) => {
    const { category, facing, open } = get();
    const piece = piecesIn(category)[index];
    if (!piece) return;
    if (facing === index) open({ productId: piece.product.id, colorId: piece.colorway.id });
    else set((s) => ({ facing: index, position: { ...s.position, [category]: index } }));
  },

  open: (ids) => {
    const selection = catalog.resolve(ids);
    if (selection) set((s) => ({ ...opened(selection, s), stage: 'detail' }));
  },

  swap: (ids) =>
    set((s) => {
      const next = catalog.resolve(ids);
      if (!next || next.product.id === s.selection?.productId) return s;
      const { id } = next.product;
      const fitting = s.stage === 'fitting';
      const places = fitting ? inTheWay(wornNow(s), placeOf(next.product)) : [];
      if (places.length > 0) return { asking: { ids, places, then: 'swap' } };
      return {
        ...opened(next, s),
        // Only a skirt or a dress asks for the other mannequin. Anything else goes on the one that is standing there.
        ...(fitting && isSkirted(id) && { profile: startingBody(s, id) }),
      };
    }),

  answer: (yes) => {
    const { asking } = get();
    if (!asking) return;
    if (!yes) return set({ asking: null });
    // What is on the avatar now is remembered first, and then everything in the way comes off.
    set((s) => ({ asking: null, worn: without(wornNow(s), asking.places), ...(asking.then === 'swap' && { selection: null }) }));
    if (asking.then === 'swap') get().swap(asking.ids);
    else get().enterRoom(asking.room ?? 'avatar');
  },

  tryOn: (ids) => {
    get().open(ids);
    get().enterRoom('avatar');
  },

  wearLook: (look, keep) =>
    set((s) => {
      const mine = wornNow(s);
      // The address says which piece of it to open on.
      const next = { selection: null, compareSizeId: null, asking: null, styled: true };
      // Already on, so the sizes that were chosen stay.
      if (isLook(mine, look)) return { ...next, worn: mine };
      const theirs = PLACES.some((p) => mine[p]) && !LOOKS.some((l) => isLook(mine, l));
      return {
        ...next,
        worn: keep === 'mine' ? addLook(mine, look) : wornAs(look),
        own: theirs ? mine : s.own,
        ...(!s.bodyChosen && { profile: lookProfile(look) }),
      };
    }),

  putOwnBack: () =>
    set((s) => {
      const pieces = PLACES.flatMap((p) => s.own?.[p] ?? []);
      const first = pieces.map((p) => catalog.resolve(p)).find((p) => p !== undefined);
      if (!s.own || !first) return { own: null };
      const before = { ...s, selection: null, worn: s.own };
      return { ...opened(first, before), own: null, profile: startingBody(before, first.product.id) };
    }),

  takeOff: (place) => set((s) => ({ worn: { ...s.worn, [place]: null } })),

  selectColor: (colorId) =>
    set((s) => {
      const selection = s.selection && catalog.resolve({ ...s.selection, colorId });
      if (!selection?.colorway.available || selection.colorway.id !== colorId) return s;
      return { selection: idsOf(selection) };
    }),

  selectSize: (sizeId) =>
    set((s) => {
      const selection = s.selection && catalog.resolve({ ...s.selection, sizeId });
      if (!selection?.size.available || selection.size.id !== sizeId) return s;
      // Comparing a size with itself says nothing, so the pair swaps instead.
      const compareSizeId = s.compareSizeId === sizeId ? (s.selection?.sizeId ?? null) : s.compareSizeId;
      return { selection: idsOf(selection), compareSizeId };
    }),

  selectCompareSize: (sizeId) =>
    set((s) => {
      if (!s.selection || sizeId === null) return { compareSizeId: null };
      if (sizeId !== s.selection.sizeId) return { compareSizeId: sizeId };
      // Same as the first size: swap the pair, or ignore it if there is no pair.
      return s.compareSizeId ? { compareSizeId: sizeId, selection: { ...s.selection, sizeId: s.compareSizeId } } : s;
    }),

  enterRoom: (room) =>
    set((s) => {
      const product = s.selection && catalog.find(s.selection.productId);
      if (!s.selection || !product) return s;
      const places = inTheWay(s.worn, placeOf(product));
      if (places.length > 0) return { asking: { ids: s.selection, places, then: 'enter', room } };
      return { stage: 'fitting', room, profile: startingBody(s, product.id) };
    }),

  back: () =>
    set((s) => {
      if (s.stage === 'fitting') return { stage: 'detail', worn: wornNow(s) };
      return s.stage === 'detail' ? { stage: 'browse', selection: null } : { facing: null };
    }),

  setDisplay: (display, reason = 'choice') => set({ display, displayReason: reason }),

  // Switching preset starts from that preset's own numbers. Carrying one body's
  // measurements onto another mesh would describe neither.
  setPreset: (presetId) => set((s) => ({ bodyChosen: true, profile: defaultProfile(presetId, s.profile.skinToneId) })),
  setBuild: (build) => set((s) => ({ bodyChosen: true, profile: applyBuild(s.profile, build) })),
  setVolume: (volume) => set((s) => ({ bodyChosen: true, profile: applyVolume(s.profile, volume) })),
  setBody: (point, cm, source) => set((s) => ({ bodyChosen: true, profile: setDimension(s.profile, point, cm, source) })),
  resetBody: () => set((s) => ({ profile: defaultProfile(s.profile.presetId, s.profile.skinToneId) })),
  wearBody: (profile) => set({ bodyChosen: true, profile }),
  setSkinTone: (skinToneId) => set((s) => ({ profile: { ...s.profile, skinToneId } })),

  setStyled: (styled) => set({ styled }),
  setFollow: (follow) => set({ follow }),
  setUnit: (unit) => set({ unit }),

  hydrate: (state) =>
    set((s) => {
      const { facing, category, selection } = { ...s, ...state };
      const profile = selection ? startingBody({ ...s, ...state }, selection.productId) : s.profile;
      // An outfit that is handed over is the one to wear. Otherwise what is on now stays on.
      const worn = state.worn ?? wornNow(s);
      // A link names a piece. The rail has to be standing at it.
      return facing === null ? { ...state, worn } : { ...state, worn, profile, position: { ...s.position, [category]: facing } };
    }),
}));

/** The current selection as catalogue objects. It stays the same object until something changes, or whatever is drawn from it would be drawn again on every render. */
export function useSelection(): Selection | null {
  const ids = useStudio((s) => s.selection);
  const { version } = catalog;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the version stands for everything the shop lists
  return useMemo(() => (ids ? (catalog.resolve(ids) ?? null) : null), [ids, version]);
}

/** Where the body volume slider sits for the current dimensions. */
export function volumeOf(profile: AvatarProfile): number {
  const preset = PRESETS[profile.presetId];
  const [min, max] = preset.range.waist;
  const mid = preset.defaults.waist;
  const waist = profile.dimensions.waist;
  const t = waist <= mid ? 0.5 * ((waist - min) / (mid - min)) : 0.5 + 0.5 * ((waist - mid) / (max - mid));
  return Math.min(1, Math.max(0, t));
}

export const resetStudio = () => useStudio.setState(initialState());

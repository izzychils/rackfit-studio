import { create } from 'zustand';
import { catalog } from '@/content';
import {
  applyVolume,
  defaultProfile,
  PRESETS,
  setDimension,
  type AvatarProfile,
  type Morph,
  type PresetId,
  type SkinToneId,
} from '@/domain/avatar/profile';
import type { Selection, SelectionIds } from '@/domain/catalog/catalog';
import type { Category } from '@/domain/catalog/schema';
import { pieceIndex, piecesIn } from './pieces';

/**
 * What the shopper is looking at. There is one selection, and the rack, the
 * photo room and the avatar all read it, so nothing has to be chosen twice.
 */

export type Stage = 'browse' | 'detail' | 'fitting';
export type Room = 'avatar' | 'photo';
export type Display = '3d' | 'list';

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
  display: Display;
  /** Why the app left 3D by itself, so it can say so. */
  displayReason: 'choice' | 'no-webgl' | 'slow' | null;
}

export interface StudioActions {
  showCategory: (category: Category) => void;
  moveTo: (index: number) => void;
  /** First tap turns a piece around, second tap opens it. */
  tapPiece: (index: number) => void;
  open: (ids: { productId: string } & Partial<SelectionIds>) => void;
  selectColor: (colorId: string) => void;
  selectSize: (sizeId: string) => void;
  selectCompareSize: (sizeId: string | null) => void;
  enterRoom: (room: Room) => void;
  back: () => void;
  setDisplay: (display: Display, reason?: StudioState['displayReason']) => void;
  setPreset: (preset: PresetId) => void;
  setVolume: (volume: number) => void;
  setBody: (morph: Morph, cm: number, source: 'slider' | 'measured') => void;
  setSkinTone: (tone: SkinToneId) => void;
  setStyled: (styled: boolean) => void;
  hydrate: (state: Partial<StudioState>) => void;
}

function initialState(): StudioState {
  return {
    ready: false,
    stage: 'browse',
    category: 'tops',
    position: { tops: 0, bottoms: 0, shoes: 0, accessories: 0 },
    facing: null,
    selection: null,
    compareSizeId: null,
    room: 'avatar',
    profile: defaultProfile(),
    bodyChosen: false,
    styled: true,
    display: '3d',
    displayReason: null,
  };
}

const idsOf = ({ product, colorway, size }: Selection): SelectionIds => ({
  productId: product.id,
  colorId: colorway.id,
  sizeId: size.id,
});

/** The opening comparison: the pair the product suggests, minus the chosen size. */
export function suggestCompareSize({ product, size }: Selection): string | null {
  const [a, b] = product.compareSizeIds ?? [];
  if (!a || !b) return null;
  return size.id === b ? a : b;
}

/**
 * Skirts are sampled on the woman mannequin, so that is where they open. The
 * shopper's own choice of body always wins.
 */
function startingBody({ bodyChosen, profile }: StudioState, productId: string): AvatarProfile {
  const skirt = catalog.find(productId)?.asset.kind === 'skirt';
  if (bodyChosen) return profile;
  const presetId = skirt ? 'woman' : 'man';
  return profile.presetId === presetId ? profile : defaultProfile(presetId, profile.skinToneId);
}

function opened(selection: Selection, state: StudioState): Partial<StudioState> {
  const ids = idsOf(selection);
  const index = pieceIndex(ids.productId, ids.colorId);
  return {
    selection: ids,
    category: selection.product.category,
    facing: index,
    position: { ...state.position, [selection.product.category]: index },
    compareSizeId: suggestCompareSize(selection),
  };
}

export const useStudio = create<StudioState & StudioActions>()((set, get) => ({
  ...initialState(),

  showCategory: (category) => set({ category, stage: 'browse', facing: null, selection: null }),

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
    set((s) => (s.selection ? { stage: 'fitting', room, profile: startingBody(s, s.selection.productId) } : s)),

  back: () =>
    set((s) => {
      if (s.stage === 'fitting') return { stage: 'detail' };
      return s.stage === 'detail' ? { stage: 'browse', selection: null } : { facing: null };
    }),

  setDisplay: (display, reason = 'choice') => set({ display, displayReason: reason }),

  // Switching preset starts from that preset's own numbers. Carrying one body's
  // measurements onto another mesh would describe neither.
  setPreset: (presetId) => set((s) => ({ bodyChosen: true, profile: defaultProfile(presetId, s.profile.skinToneId) })),
  setVolume: (volume) => set((s) => ({ bodyChosen: true, profile: applyVolume(s.profile, volume) })),
  setBody: (morph, cm, source) => set((s) => ({ bodyChosen: true, profile: setDimension(s.profile, morph, cm, source) })),
  setSkinTone: (skinToneId) => set((s) => ({ profile: { ...s.profile, skinToneId } })),

  setStyled: (styled) => set({ styled }),

  hydrate: (state) =>
    set((s) => {
      const { facing, category, selection } = { ...s, ...state };
      const profile = selection ? startingBody({ ...s, ...state }, selection.productId) : s.profile;
      // A link names a piece. The rail has to be standing at it.
      return facing === null ? state : { ...state, profile, position: { ...s.position, [category]: facing } };
    }),
}));

/** The current selection as catalogue objects. */
export function useSelection(): Selection | null {
  const ids = useStudio((s) => s.selection);
  return ids ? (catalog.resolve(ids) ?? null) : null;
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

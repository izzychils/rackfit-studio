import { assets } from '@/content/manifest';
import { profileInfluences, statureOf, type AvatarProfile } from '@/domain/avatar/profile';
import { garmentShapes, previewOf } from '@/domain/catalog/assets';
import type { Selection } from '@/domain/catalog/catalog';
import { isFitted, placeOf, type Place } from '@/domain/catalog/kinds';
import { ATTACHMENTS } from '../garment/attachments';
import type { Under } from '../shaders/layer';
import type { Influences } from './influences';
import { beneath, beneathJacket, hangs, hemHeight, showsBelow } from './layering';

/** Thickness of a sole, which lifts the avatar off the floor. A slide's footbed is thicker. */
const SOLE = { closed: 0.027, open: 0.039 };
/** Depth a shoe gives up to the trouser leg that falls over it, in metres. */
const UNDER_LEG = 0.11;

/** A sized garment on the body. */
export interface DrapedPiece {
  selection: Selection;
  place: Place;
  path: string;
  shapes: Influences;
  /** How it sits beneath whatever covers it. */
  under?: Under;
}

/** A piece that is held at a point: shoes, hats, glasses, bags. */
export interface HeldPiece {
  selection: Selection;
  /** Depth given up to a trouser leg that falls over it, in metres. */
  giveWay: number;
}

export interface Dressing {
  stature: number;
  /** How far shoes lift the figure off the floor, in metres. */
  lift: number;
  influences: Influences;
  /** Draws covered skin in, so it cannot show through cloth. */
  tucks: Influences;
  /** Height of a hem that overlaps the garment below it, on the body as it was modelled. */
  overlap?: number;
  /** Height of foot hidden inside closed shoes, in metres. */
  shod: number;
  draped: DrapedPiece[];
  held: HeldPiece[];
}

/**
 * How an outfit goes on a body: which shape each piece takes, and what gives way
 * to what. It is worked out once here, so the 3D figure and the drawn one can
 * never disagree about it.
 */
export function dressing(profile: AvatarProfile, outfit: readonly Selection[]): Dressing {
  const { presetId } = profile;
  const influences = { ...profileInfluences(profile) };
  const worn = outfit.map((selection) => {
    const { product, size } = selection;
    const place = placeOf(product);
    const preview = isFitted(product.asset.kind) ? previewOf(assets, product, size.id, profile) : undefined;
    if (!preview?.available) return { selection, place };
    // Each size runs out of cloth at a different point, so each follows the body in its own way.
    const shapes = garmentShapes(presetId, preview.asset.limits, influences);
    return { selection, place, path: preview.asset.path, shapes };
  });
  const has = (place: Place) => worn.find((w) => w.place === place);
  const outer = has('outer');
  const upper = has('whole') ?? has('upper');
  const lower = has('lower');
  const skirt = lower?.selection.product.asset.kind === 'skirt';
  const shoe = has('feet')?.selection.product.asset;
  const open = shoe?.coversFootCm === 0;
  /** Long trousers fall over the shoe. Shorts and skirts do not reach it. */
  const covered = lower?.path !== undefined && !skirt && (lower.selection.size.garment.inseam ?? 0) > 50;
  const stature = statureOf(profile);
  // A waistband under a longer top is out of sight, so it is not drawn at all.
  const top = upper?.path ? upper.selection : undefined;
  const jacket = outer?.path ? outer.selection : undefined;
  const cover = jacket && !(top && showsBelow(presetId, top, jacket)) ? jacket : top;
  const hem = cover && hemHeight(presetId, cover, stature);
  const underTop = cover && lower ? beneath(cover, lower.selection, profile) : undefined;
  const underJacket = jacket && top ? beneathJacket(presetId, top, jacket) : undefined;
  return {
    stature,
    lift: shoe ? SOLE[open ? 'open' : 'closed'] : 0,
    influences,
    tucks: {
      tuckTop: upper?.path || outer?.path ? 1 : 0,
      tuckBottom: lower?.path && !skirt ? 1 : 0,
      // A foot shrinks inside a closed shoe. In a slide it is in plain view.
      tuckFoot: shoe ? (open ? 0.3 : 1) : 0,
    },
    ...(lower?.path && hem !== undefined && { overlap: hem / stature }),
    shod: (shoe?.coversFootCm ?? 0) / 100,
    draped: worn.flatMap(({ selection, place, path, shapes }) => {
      if (!path) return [];
      const under = place === 'lower' ? underTop : place === 'outer' ? undefined : underJacket;
      return [{ selection, place, path, shapes, ...(under && { under }) }];
    }),
    held: worn
      .filter(({ selection }) => ATTACHMENTS[selection.product.asset.kind])
      .map(({ selection }) => ({
        selection,
        giveWay: covered && !open && selection.product.asset.kind === 'shoe' ? UNDER_LEG : 0,
      })),
  };
}

export const placedAt = (profile: AvatarProfile, { place }: DrapedPiece) => hangs(profile.presetId, place, statureOf(profile));

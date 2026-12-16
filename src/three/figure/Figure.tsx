import { Suspense, useMemo } from 'react';
import { assets } from '@/content/manifest';
import { PRESETS, profileInfluences, type AvatarProfile } from '@/domain/avatar/profile';
import { previewAvailability } from '@/domain/catalog/assets';
import type { Selection } from '@/domain/catalog/catalog';
import { isFitted, placeOf } from '@/domain/catalog/kinds';
import { anchorPosition, ATTACHMENTS } from '../garment/anchors';
import { useModel } from '../garment/loader';
import { ContactShadow } from '../scene/ContactShadow';
import type { Print } from '../shaders/print';
import { avatarPath, Mannequin } from './Mannequin';
import { Attached, Draped } from './Worn';

/** Thickness of a sole, which lifts the avatar off the floor. A slide's footbed is thicker. */
const SOLE = { closed: 0.027, open: 0.039 };
/** Trousers and skirts draw in as they go under a top, and give way to it in depth. */
const UNDER_TOP = { trousers: { narrow: 0.9, depth: 0.016 }, skirt: { narrow: 0.84, depth: 0.012 } } as const;
/** Depth a shoe gives up to the trouser leg that falls over it, in metres. */
const UNDER_LEG = 0.11;

export interface FigureProps {
  profile: AvatarProfile;
  /** Everything worn. At most one piece per part of the body. */
  outfit: readonly Selection[];
  still: boolean;
  print?: Print;
}

/** One avatar in an outfit. */
export function Figure({ profile, outfit, still, print }: FigureProps) {
  const influences = useMemo(() => ({ ...profileInfluences(profile) }), [profile]);
  const worn = outfit.map((selection) => {
    const { product, size } = selection;
    const availability = isFitted(product.asset.kind) ? previewAvailability(assets, product, size.id, profile) : undefined;
    return { selection, place: placeOf(product.asset.kind), path: availability?.available ? availability.asset.path : undefined };
  });
  const has = (place: string) => worn.find((w) => w.place === place);
  const upper = has('upper');
  const lower = has('lower');
  const skirt = lower?.selection.product.asset.kind === 'skirt';
  const shoe = has('feet')?.selection.product.asset;
  const open = shoe?.coversFootCm === 0;
  const lift = shoe ? SOLE[open ? 'open' : 'closed'] : 0;
  /** Long trousers fall over the shoe. Shorts and skirts do not reach it. */
  const covered = lower?.path !== undefined && !skirt && (lower.selection.size.garment.inseam ?? 0) > 50;
  const tucks = {
    tuckTop: upper?.path ? 1 : 0,
    tuckBottom: lower?.path && !skirt ? 1 : 0,
    // A foot shrinks inside a closed shoe. In a slide it is in plain view.
    tuckFoot: shoe ? (open ? 0.3 : 1) : 0,
  };
  // A waistband under a longer top is out of sight, so it is not drawn at all.
  const { presetId } = profile;
  const hem = upper?.path ? hemHeight(presetId, upper.selection) : undefined;

  return (
    <>
      <group position={[0, lift, 0]}>
        <Suspense fallback={null}>
          <Mannequin
            profile={profile}
            influences={influences}
            tucks={tucks}
            overlap={lower?.path ? hem : undefined}
            shod={(shoe?.coversFootCm ?? 0) / 100}
            still={still}
          />
        </Suspense>
        {worn.map(
          ({ selection, path, place }) =>
            path && (
              <Suspense key={selection.product.id} fallback={null}>
                <Draped
                  path={path}
                  selection={selection}
                  influences={influences}
                  still={still}
                  {...(place === 'lower' &&
                    hem !== undefined && { under: { hem, ...beneath(upper!.selection, selection, profile) } })}
                  {...(place === 'upper' && print && { print })}
                />
              </Suspense>
            ),
        )}
      </group>
      {worn.map(
        ({ selection }) =>
          ATTACHMENTS[selection.product.asset.kind] && (
            <Suspense key={selection.product.id} fallback={null}>
              <Fixed
                selection={selection}
                profile={profile}
                still={still}
                lift={lift}
                giveWay={covered && !open && selection.product.asset.kind === 'shoe' ? UNDER_LEG : 0}
              />
            </Suspense>
          ),
      )}
      <ContactShadow />
    </>
  );
}

/**
 * How far a garment draws in under a top. A roomy XL has to draw in further
 * than an M to pass inside the same hem.
 */
function beneath(cover: Selection, lower: Selection, { dimensions }: AvatarProfile) {
  const base = UNDER_TOP[lower.product.asset.kind === 'skirt' ? 'skirt' : 'trousers'];
  const opening = Math.max(cover.size.garment.hem ?? 0, dimensions.hip);
  const passing = lower.size.garment.hip ?? opening;
  return { depth: base.depth, narrow: base.narrow * Math.min(1, opening / passing) };
}

/** Lowest point of a top on this body, from its spec sheet. */
function hemHeight(presetId: AvatarProfile['presetId'], { size }: Selection): number {
  // Highest shoulder point, as tools/assets places it.
  const shoulderPoint = presetId === 'man' ? 1.533 : 1.42;
  return shoulderPoint - (size.garment.length ?? 65) / 100;
}

function Fixed({
  selection,
  profile,
  still,
  lift,
  giveWay,
}: {
  selection: Selection;
  profile: AvatarProfile;
  still: boolean;
  lift: number;
  giveWay: number;
}) {
  const { scene } = useModel(avatarPath(profile.presetId));
  const scale = PRESETS[profile.presetId].heightCm / PRESETS.man.heightCm;
  const spots = useMemo(() => {
    const widen = (profile.dimensions.shoulder - PRESETS[profile.presetId].range.shoulder[0]) / 200;
    return (ATTACHMENTS[selection.product.asset.kind] ?? []).map((a) => {
      const p = anchorPosition(scene, a.anchor);
      const [dx, dy, dz] = a.offset ?? [0, 0, 0];
      // Hands move out with the shoulders.
      const side = a.anchor.startsWith('hand') ? Math.sign(p.x) * widen : 0;
      return { ...a, position: [p.x + dx + side, p.y + dy + (a.grounded ? 0 : lift), p.z + dz] as const };
    });
  }, [scene, selection, profile, lift]);
  return spots.map((spot) => (
    <Attached
      key={spot.anchor}
      selection={selection}
      still={still}
      position={spot.position}
      scale={scale}
      yaw={spot.yaw ?? 0}
      mirrored={spot.mirrored ?? false}
      giveWay={giveWay}
    />
  ));
}

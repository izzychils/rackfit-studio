import { useThree } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { Group } from 'three';
import { assets } from '@/content/manifest';
import { PRESETS, profileInfluences, type AvatarProfile } from '@/domain/avatar/profile';
import { garmentShapes, previewOf } from '@/domain/catalog/assets';
import type { Selection } from '@/domain/catalog/catalog';
import { isFitted, placeOf } from '@/domain/catalog/kinds';
import { anchorPosition, ATTACHMENTS } from '../garment/anchors';
import { useModel } from '../garment/loader';
import { ContactShadow } from '../scene/ContactShadow';
import { holdBack, prepared } from '../scene/use-compiled';
import type { Print } from '../shaders/print';
import { avatarPath, Mannequin } from './Mannequin';
import { figurePaths } from './paths';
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
  /** Told 1 when an outfit is on its way, and -1 when it is on, so several figures can be counted. */
  onWait?: (change: 1 | -1) => void;
}

interface Look {
  outfit: readonly Selection[];
  profile: AvatarProfile;
}

const pathsOf = ({ profile, outfit }: Look) => figurePaths(profile, outfit).join();

/**
 * One avatar in an outfit. It is only ever seen fully dressed: a new outfit is
 * loaded and prepared out of sight, and then replaces the old one in one go.
 */
export function Figure({ outfit, profile, onWait, ...rest }: FigureProps) {
  const [shown, setShown] = useState<Look | null>(null);
  const wanted: Look = { outfit, profile };
  // A new colour, or a body with other measurements, is made of the same shapes.
  const same = shown !== null && pathsOf(shown) === pathsOf(wanted);
  if (same && (shown.outfit !== outfit || shown.profile !== profile)) setShown(wanted);
  return (
    <>
      {shown && <Dressed {...(same ? wanted : shown)} {...rest} />}
      {!same && (
        <>
          <Waiting onWait={onWait} />
          <Suspense fallback={null}>
            <Rehearsal key={pathsOf(wanted)} {...wanted} {...rest} onDone={setShown} />
          </Suspense>
        </>
      )}
    </>
  );
}

/** Puts an outfit on out of sight, so that showing it takes no time at all. */
function Rehearsal({ onDone, ...look }: Omit<FigureProps, 'onWait'> & { onDone: (look: Look) => void }) {
  const group = useRef<Group>(null);
  const get = useThree((s) => s.get);
  const latest = useRef<Look>(look);
  useEffect(() => {
    latest.current = look;
  });
  useEffect(() => {
    const state = get();
    // Held until the outfit is on, not only until it could be.
    const release = holdBack(state.scene);
    let current = true;
    void prepared(state, group.current!).then(() => {
      if (!current) return;
      onDone(latest.current);
      state.invalidate();
    });
    return () => {
      current = false;
      release();
    };
  }, [get, onDone]);
  return (
    <group ref={group} visible={false}>
      <Dressed {...look} />
    </group>
  );
}

/** Draws nothing. Being here is what says an outfit is on its way. */
function Waiting({ onWait }: Pick<FigureProps, 'onWait'>) {
  useEffect(() => {
    onWait?.(1);
    return () => onWait?.(-1);
  }, [onWait]);
  return null;
}

function Dressed({ profile, outfit, still, print }: FigureProps) {
  const influences = useMemo(() => ({ ...profileInfluences(profile) }), [profile]);
  const worn = outfit.map((selection) => {
    const { product, size } = selection;
    const place = placeOf(product.asset.kind);
    const preview = isFitted(product.asset.kind) ? previewOf(assets, product, size.id, profile) : undefined;
    if (!preview?.available) return { selection, place };
    // Each size runs out of cloth at a different point, so each follows the body in its own way.
    const shapes = garmentShapes(profile.presetId, preview.asset.limits, influences);
    return { selection, place, path: preview.asset.path, shapes };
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
        <Mannequin
          profile={profile}
          influences={influences}
          tucks={tucks}
          overlap={lower?.path ? hem : undefined}
          shod={(shoe?.coversFootCm ?? 0) / 100}
          still={still}
        />
        {worn.map(
          ({ selection, path, place, shapes }) =>
            path && (
              <Draped
                key={selection.product.id}
                path={path}
                selection={selection}
                influences={shapes}
                still={still}
                {...(place === 'lower' &&
                  hem !== undefined && { under: { hem, ...beneath(upper!.selection, selection, profile) } })}
                {...(place === 'upper' && print && { print })}
              />
            ),
        )}
      </group>
      {worn.map(
        ({ selection }) =>
          ATTACHMENTS[selection.product.asset.kind] && (
            <Fixed
              key={selection.product.id}
              selection={selection}
              profile={profile}
              still={still}
              lift={lift}
              giveWay={covered && !open && selection.product.asset.kind === 'shoe' ? UNDER_LEG : 0}
            />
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

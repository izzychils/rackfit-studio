import { useThree } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { Group } from 'three';
import { assets } from '@/content/manifest';
import { profileInfluences, statureOf, type AvatarProfile } from '@/domain/avatar/profile';
import { garmentShapes, previewOf } from '@/domain/catalog/assets';
import type { Selection } from '@/domain/catalog/catalog';
import { isFitted, placeOf } from '@/domain/catalog/kinds';
import { ATTACHMENTS } from '../garment/anchors';
import { ContactShadow } from '../scene/ContactShadow';
import { holdBack, prepared } from '../scene/use-compiled';
import type { Print } from '../shaders/print';
import { Fixed } from './Fixed';
import { beneath, beneathJacket, hangs, hemHeight, showsBelow } from './layering';
import { Mannequin } from './Mannequin';
import { figurePaths } from './paths';
import { Draped } from './Worn';

/** Thickness of a sole, which lifts the avatar off the floor. A slide's footbed is thicker. */
const SOLE = { closed: 0.027, open: 0.039 };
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
    const place = placeOf(product);
    const preview = isFitted(product.asset.kind) ? previewOf(assets, product, size.id, profile) : undefined;
    if (!preview?.available) return { selection, place };
    // Each size runs out of cloth at a different point, so each follows the body in its own way.
    const shapes = garmentShapes(profile.presetId, preview.asset.limits, influences);
    return { selection, place, path: preview.asset.path, shapes };
  });
  const has = (place: string) => worn.find((w) => w.place === place);
  const outer = has('outer');
  const upper = has('whole') ?? has('upper');
  const lower = has('lower');
  const skirt = lower?.selection.product.asset.kind === 'skirt';
  const shoe = has('feet')?.selection.product.asset;
  const open = shoe?.coversFootCm === 0;
  const lift = shoe ? SOLE[open ? 'open' : 'closed'] : 0;
  /** Long trousers fall over the shoe. Shorts and skirts do not reach it. */
  const covered = lower?.path !== undefined && !skirt && (lower.selection.size.garment.inseam ?? 0) > 50;
  const tucks = {
    tuckTop: upper?.path || outer?.path ? 1 : 0,
    tuckBottom: lower?.path && !skirt ? 1 : 0,
    // A foot shrinks inside a closed shoe. In a slide it is in plain view.
    tuckFoot: shoe ? (open ? 0.3 : 1) : 0,
  };
  const { presetId } = profile;
  const stature = statureOf(profile);
  // A waistband under a longer top is out of sight, so it is not drawn at all.
  const top = upper?.path ? upper.selection : undefined;
  const jacket = outer?.path ? outer.selection : undefined;
  const cover = jacket && !(top && showsBelow(presetId, top, jacket)) ? jacket : top;
  const hem = cover && hemHeight(presetId, cover, stature);
  const unders = useMemo(
    () => ({
      lower: cover && lower && beneath(cover, lower.selection, profile),
      top: jacket && top && beneathJacket(presetId, top, jacket),
    }),
    [cover, lower?.selection, jacket, top, profile, presetId], // eslint-disable-line react-hooks/exhaustive-deps
  );

  return (
    <>
      <group position={[0, lift, 0]}>
        <group scale={[1, stature, 1]}>
          <Mannequin
            profile={profile}
            influences={influences}
            tucks={tucks}
            overlap={lower?.path && hem !== undefined ? hem / stature : undefined}
            shod={(shoe?.coversFootCm ?? 0) / 100}
            still={still}
          />
        </group>
        {worn.map((piece) => {
          const { selection, path, place, shapes } = piece;
          const covering = place === 'lower' ? unders.lower : place === 'outer' ? undefined : unders.top;
          return (
            path && (
              <group key={selection.product.id} {...hangs(presetId, place, stature)}>
                <Draped
                  path={path}
                  selection={selection}
                  influences={shapes}
                  still={still}
                  {...(covering && { under: covering })}
                  {...(place === 'upper' && print && { print })}
                />
              </group>
            )
          );
        })}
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

import { useThree } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { Group } from 'three';
import type { AvatarProfile } from '@/domain/avatar/profile';
import type { Selection } from '@/domain/catalog/catalog';
import { ContactShadow } from '../scene/ContactShadow';
import { holdBack, prepared } from '../scene/use-compiled';
import type { Print } from '../shaders/print';
import { dressing, placedAt } from './dressing';
import { Fixed } from './Fixed';
import { Mannequin } from './Mannequin';
import { figurePaths } from './paths';
import { Draped } from './Worn';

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
  const { stature, lift, influences, tucks, overlap, shod, draped, held } = useMemo(
    () => dressing(profile, outfit),
    [profile, outfit],
  );
  return (
    <>
      <group position={[0, lift, 0]}>
        <group scale={[1, stature, 1]}>
          <Mannequin profile={profile} influences={influences} tucks={tucks} overlap={overlap} shod={shod} still={still} />
        </group>
        {draped.map((piece) => (
          <group key={piece.selection.product.id} {...placedAt(profile, piece)}>
            <Draped
              path={piece.path}
              selection={piece.selection}
              influences={piece.shapes}
              still={still}
              {...(piece.under && { under: piece.under })}
              {...(piece.place === 'upper' && print && { print })}
            />
          </group>
        ))}
      </group>
      {held.map(({ selection, giveWay }) => (
        <Fixed key={selection.product.id} selection={selection} profile={profile} still={still} lift={lift} giveWay={giveWay} />
      ))}
      <ContactShadow />
    </>
  );
}

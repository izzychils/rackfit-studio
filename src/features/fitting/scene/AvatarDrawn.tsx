'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { DrawnStage, type Landing } from '@/components/stage/DrawnStage';
import { statureOf } from '@/domain/avatar/profile';
import { FIT_POINTS } from '@/domain/measurements';
import { figureModels } from '@/drawn/describe';
import { FIELD_OF_VIEW } from '@/drawn/types';
import { TURNTABLE, useDragTurntable } from '@/features/studio/turntable';
import styles from '../AvatarRoom.module.css';
import { useDressed } from '../dressed';
import { pinPosition, publishPins } from '../pins';
import type { AvatarSceneProps } from './AvatarScene';
import { useOutfits, useRoomView } from './view';

/** Height the turn buttons take at the bottom, in pixels. */
const INSETS = { bottom: 56 };

interface AvatarDrawnProps extends Omit<AvatarSceneProps, 'still'> {
  onFail: () => void;
}

/** The fitting room for a browser without 3D: the same body in the same sizes, drawn once for each change. */
export default function AvatarDrawn({ selection, profile, sizeIds, companions, onFail }: AvatarDrawnProps) {
  const box = useRef<HTMLDivElement>(null);
  useDragTurntable(box);
  const { subject, tilt } = useRoomView(profile, selection.product.asset.kind);
  const outfits = useOutfits(selection, sizeIds, companions);
  const figures = useMemo(() => outfits.map((outfit) => figureModels(profile, outfit)), [profile, outfits]);

  useEffect(() => useDressed.setState({ waiting: 1 }), [figures]);
  useEffect(() => () => useDressed.setState({ dressed: false, waiting: 0 }), []);

  const { presetId } = profile;
  const stature = statureOf(profile);
  const onDrawn = useCallback(
    ({ camera, slot, top }: Landing) => {
      const scale = slot.height / 2 / Math.tan((FIELD_OF_VIEW * Math.PI) / 360) / (camera.z - 0.16);
      const spots = sizeIds.flatMap((_id, i) =>
        FIT_POINTS.map((point) => {
          const [x, y] = pinPosition(presetId, point);
          const spot = {
            x: (i + 0.5) * slot.width + (x - camera.x) * scale,
            y: top + slot.height / 2 - (y * stature - camera.y) * scale,
          };
          return [`${i}:${point}`, spot] as const;
        }),
      );
      publishPins(new Map(spots));
      useDressed.setState({ dressed: true, waiting: 0 });
    },
    [sizeIds, presetId, stature],
  );

  const { product, colorway } = selection;
  const sizes = sizeIds.map((id) => product.sizes.find((s) => s.id === id)?.label ?? id).join(' and ');
  return (
    <div ref={box} className={styles.drawn}>
      <DrawnStage
        figures={figures}
        subject={subject}
        tilt={tilt}
        angle={TURNTABLE}
        insets={INSETS}
        grounded
        label={`${product.name} in ${colorway.label}, size ${sizes}, on the mannequin`}
        onDrawn={onDrawn}
        onFail={onFail}
      />
    </div>
  );
}

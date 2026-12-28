'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { LiveStage } from '@/components/stage/LiveStage';
import { wardrobe } from '@/content';
import type { CommunityDesign } from '@/domain/design/contract';
import { SIDES, TEE, WORN_SHOULDER } from '@/features/designer/artboard';
import { usePrint } from '@/features/designer/use-print';
import { stillPath } from '@/features/studio/pieces';
import styles from './TeeStage.module.css';

const DesignScene = dynamic(() => import('@/features/designer/DesignScene'), { ssr: false });
const DesignDrawn = dynamic(() => import('@/features/designer/DesignDrawn'), { ssr: false });

/** Somebody's design on the moving tee, hung up or on the mannequin. Its picture stands in until it is there. */
export function TeeStage({ design, worn }: { design: CommunityDesign; worn: boolean }) {
  const { print, draw, version } = usePrint(worn ? WORN_SHOULDER : 0);
  const [state, setState] = useState<'loading' | 'printed' | 'failed'>('loading');
  const { front, back, colorId, title, preview } = design;
  useEffect(() => {
    let gone = false;
    const pictures = SIDES.flatMap((side) => {
      const src = { front, back }[side];
      if (!src) return [];
      const picture = new window.Image();
      // Without this the graphics card is not allowed to read a picture from another site.
      picture.crossOrigin = 'anonymous';
      picture.src = src;
      return [picture.decode().then(() => !gone && draw(side, picture))];
    });
    Promise.all(pictures).then(
      () => !gone && setState('printed'),
      () => !gone && setState('failed'),
    );
    return () => {
      gone = true;
    };
  }, [front, back, draw]);

  const selection = wardrobe.resolve({ productId: TEE, colorId })!;
  const picture = (
    <Image
      src={preview ?? stillPath(selection.product, selection.colorway)}
      alt={`${title}, on a tee in ${selection.colorway.label}`}
      width={900}
      height={900}
      className={styles.still}
      priority
    />
  );
  // A bare tee would be a lie, so without the artwork the picture stays.
  if (state !== 'printed' || !print) return <div className={styles.flat}>{picture}</div>;
  const tee = { selection, print, version, worn };
  return (
    <LiveStage
      className={styles.stage}
      picture={picture}
      over={(ready) => ready && <p className={styles.hint}>Drag to turn</p>}
      drawn={(controls) => <DesignDrawn {...tee} {...controls} />}
    >
      {(controls) => <DesignScene {...tee} {...controls} />}
    </LiveStage>
  );
}

'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { LiveStage } from '@/components/stage/LiveStage';
import type { Look } from '@/content/outfits';
import { cn } from '@/lib/cn';
import styles from './LookStage.module.css';
import { lookStill } from './wear';

const LookScene = dynamic(() => import('./LookScene'), { ssr: false });
const LookDrawn = dynamic(() => import('./LookDrawn'), { ssr: false });

interface LookStageProps {
  look: Look;
  /** The picture is the largest thing on the page, so load it first. */
  priority?: boolean;
  className?: string;
}

/** A look that can be turned, in 3D or drawn. The photograph stands in until it is ready. */
export function LookStage({ look, priority = false, className }: LookStageProps) {
  return (
    <LiveStage
      className={cn(styles.stage, className)}
      picture={
        <Image
          src={lookStill(look)}
          alt={`${look.title}: ${look.note}`}
          fill
          sizes="(min-width: 900px) 50vw, 100vw"
          className={styles.still}
          priority={priority}
        />
      }
      drawn={(controls) => <LookDrawn look={look} {...controls} />}
    >
      {(controls) => <LookScene look={look} {...controls} />}
    </LiveStage>
  );
}

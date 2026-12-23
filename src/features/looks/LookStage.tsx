'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { LiveStage } from '@/components/stage/LiveStage';
import type { Look } from '@/content/outfits';
import { cn } from '@/lib/cn';
import styles from './LookStage.module.css';
import { lookStill } from './wear';

const LookScene = dynamic(() => import('./LookScene'), { ssr: false });

interface LookStageProps {
  look: Look;
  /** The picture is the largest thing on the page, so load it first. */
  priority?: boolean;
  className?: string;
}

/** A look in 3D. The photograph stands in until it is ready, or for good. */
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
    >
      {(controls) => <LookScene look={look} {...controls} />}
    </LiveStage>
  );
}

'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useRef, useState } from 'react';
import type { Look } from '@/content/outfits';
import { useDragTurn } from '@/hooks/use-drag-turn';
import { useInView } from '@/hooks/use-in-view';
import { useMounted } from '@/hooks/use-mounted';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';
import { hasWebGl } from '@/lib/webgl';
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
  const box = useRef<HTMLDivElement>(null);
  const mounted = useMounted();
  const still = useReducedMotion();
  const inView = useInView(box);
  const turn = useDragTurn(box, 0.35);
  const [failed, setFailed] = useState(false);
  const live = mounted && inView && !failed && hasWebGl();
  return (
    <div ref={box} className={cn(styles.stage, className)} data-live={live}>
      <Image
        src={lookStill(look)}
        alt={`${look.title}: ${look.note}`}
        fill
        sizes="(min-width: 900px) 50vw, 100vw"
        className={styles.still}
        priority={priority}
      />
      {live && (
        <div className={styles.canvas}>
          <LookScene look={look} turn={turn} still={still} onFail={() => setFailed(true)} />
        </div>
      )}
    </div>
  );
}

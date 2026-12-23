'use client';

import { useRef, useState, type ReactNode, type RefObject } from 'react';
import { useDragTurn, type Turn } from '@/hooks/use-drag-turn';
import { useInView } from '@/hooks/use-in-view';
import { useMounted } from '@/hooks/use-mounted';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';
import { hasWebGl } from '@/lib/webgl';
import styles from './LiveStage.module.css';

/** What a 3D scene needs from the box it is shown in. */
export interface StageControls {
  turn: RefObject<Turn>;
  still: boolean;
  /** 3D is too slow here, or broke. The picture comes back. */
  onFail: () => void;
  /** Everything is loaded and on screen. */
  onReady: () => void;
}

interface LiveStageProps {
  /** Shown until 3D is ready, and for good where there is none. */
  picture: ReactNode;
  /** Angle it starts at, in radians. */
  start?: number;
  className?: string | undefined;
  /** Drawn over the stage. Told whether the piece can be turned yet. */
  over?: (ready: boolean) => ReactNode;
  children: (controls: StageControls) => ReactNode;
}

/** A box for one 3D subject. It only runs while it is on screen. */
export function LiveStage({ picture, start = 0.35, className, over, children }: LiveStageProps) {
  const box = useRef<HTMLDivElement>(null);
  const mounted = useMounted();
  const still = useReducedMotion();
  const inView = useInView(box);
  const turn = useDragTurn(box, start);
  const [failed, setFailed] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const live = mounted && inView && !failed && hasWebGl();
  // Scrolling away closes the canvas, so the picture has to be back in place.
  if (!live && drawn) setDrawn(false);
  return (
    <div ref={box} className={cn(styles.stage, className)} data-ready={drawn}>
      <div className={styles.picture}>{picture}</div>
      {live && (
        <div className={styles.canvas}>
          {children({ turn, still, onFail: () => setFailed(true), onReady: () => setDrawn(true) })}
        </div>
      )}
      {over?.(drawn)}
    </div>
  );
}

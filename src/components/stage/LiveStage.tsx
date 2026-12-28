'use client';

import { useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { angleOf, useDragTurn, type Angle, type Turn } from '@/hooks/use-drag-turn';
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

/** The same for a view that is drawn without 3D. */
export interface DrawnControls extends Pick<StageControls, 'onFail' | 'onReady'> {
  angle: Angle;
}

interface LiveStageProps {
  /** Shown until there is something better, and for good where nothing better can be made. */
  picture: ReactNode;
  /** Angle it starts at, in radians. */
  start?: number;
  className?: string | undefined;
  /** Drawn over the stage. Told whether the piece can be turned yet. */
  over?: (ready: boolean) => ReactNode;
  /** What takes over in a browser without 3D, or where 3D is too slow. */
  drawn?: (controls: DrawnControls) => ReactNode;
  children: (controls: StageControls) => ReactNode;
}

/** A box for one 3D subject. It only runs while it is on screen. */
export function LiveStage({ picture, start = 0.35, className, over, drawn, children }: LiveStageProps) {
  const box = useRef<HTMLDivElement>(null);
  const mounted = useMounted();
  const still = useReducedMotion();
  const inView = useInView(box);
  const turn = useDragTurn(box, start);
  const angle = useMemo(() => angleOf(turn), [turn]);
  const [failed, setFailed] = useState<'3d' | 'both' | null>(null);
  const [ready, setReady] = useState(false);
  const seen = mounted && inView;
  const live = seen && failed === null && hasWebGl();
  const flat = seen && !live && failed !== 'both' && drawn !== undefined;
  // Scrolling away closes the canvas, so the picture has to be back in place.
  if (!live && !flat && ready) setReady(false);
  const fail = (how: '3d' | 'both') => () => {
    setReady(false);
    setFailed(how);
  };
  return (
    <div ref={box} className={cn(styles.stage, className)} data-ready={ready}>
      <div className={styles.picture}>{picture}</div>
      {live && (
        <div className={styles.canvas}>{children({ turn, still, onFail: fail('3d'), onReady: () => setReady(true) })}</div>
      )}
      {flat && <div className={styles.canvas}>{drawn({ angle, onFail: fail('both'), onReady: () => setReady(true) })}</div>}
      {over?.(ready)}
    </div>
  );
}

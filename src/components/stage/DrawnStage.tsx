'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Easel, type Shot } from '@/drawn/easel';
import { keepArtwork } from '@/drawn/painter';
import { FIELD_OF_VIEW, type Artwork, type Model } from '@/drawn/types';
import type { Angle } from '@/hooks/use-drag-turn';
import { cn } from '@/lib/cn';
import { frame, type CameraPose, type Insets, type Subject } from '@/three/scene/framing';
import styles from './DrawnStage.module.css';

/** Where everything landed, for markers that go on top. In CSS pixels. */
export interface Landing {
  camera: CameraPose;
  /** One figure's share of the box. */
  slot: { width: number; height: number };
  top: number;
}

interface DrawnStageProps {
  /** What stands in the box, side by side, all seen by the same camera. */
  figures: readonly (readonly Model[])[];
  subject: Subject;
  angle: Angle;
  /** Radians the camera looks down. */
  tilt?: number;
  /** Paints a soft shadow under the feet. */
  grounded?: boolean;
  /** Parts of the box that something else covers. */
  insets?: Partial<Insets>;
  artwork?: Artwork;
  /** What can be seen, in words. Left out where a picture with the same words is already there. */
  label?: string;
  onReady?: () => void;
  onDrawn?: (landing: Landing) => void;
  onFail: () => void;
  className?: string | undefined;
}

const NO_INSETS: Partial<Insets> = {};

/**
 * The same figure as in 3D, drawn without a graphics card: same files, same
 * sizes, same body, from any side. It is a picture that is made again when
 * something changes, so nothing moves by itself and nothing drains a battery.
 */
export function DrawnStage(props: DrawnStageProps) {
  const { figures, subject, angle, tilt = 0, grounded = false, insets = NO_INSETS, artwork, label, className } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const told = useRef(props);
  useEffect(() => {
    told.current = props;
  });

  useEffect(() => {
    const box = canvas.current!.parentElement!;
    const observer = new ResizeObserver(() => {
      const { clientWidth: width, clientHeight: height } = box;
      if (width > 0 && height > 0) setSize((s) => (s?.width === width && s.height === height ? s : { width, height }));
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const landing = useMemo((): Landing | null => {
    if (!size) return null;
    const { top = 0, bottom = 0 } = insets;
    const slot = { width: size.width / figures.length, height: size.height - top - bottom };
    return { camera: frame({ fov: FIELD_OF_VIEW }, slot, { top: 0, right: 0, bottom: 0, left: 0 }, subject), slot, top };
  }, [size, figures.length, insets, subject]);

  const easel = useRef<Easel | null>(null);
  const landed = useRef<Landing | null>(null);
  useEffect(() => {
    landed.current = landing;
  }, [landing]);
  useEffect(() => {
    let ready = false;
    const made = new Easel(
      canvas.current!,
      () => {
        if (landed.current) told.current.onDrawn?.(landed.current);
        if (!ready) told.current.onReady?.();
        ready = true;
      },
      () => told.current.onFail(),
    );
    easel.current = made;
    return () => made.close();
  }, []);

  useEffect(() => {
    if (artwork) keepArtwork(artwork);
  }, [artwork]);

  useEffect(() => {
    if (!size || !landing) return;
    const { camera, slot, top } = landing;
    const draw = () => {
      const shot: Shot = {
        ...size,
        scenes: figures.map((models, i) => ({
          models,
          view: { x: i * slot.width, y: top, ...slot },
          camera,
          tilt,
          yaw: angle.read(),
          grounded,
        })),
      };
      easel.current?.show(shot);
    };
    draw();
    return angle.watch(draw);
  }, [size, landing, figures, angle, tilt, grounded, artwork]);

  return (
    <div className={cn(styles.stage, className)}>
      <canvas ref={canvas} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} />
    </div>
  );
}

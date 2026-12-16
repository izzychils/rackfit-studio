import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, type RefObject } from 'react';
import { PerspectiveCamera, type Group } from 'three';
import type { Turn } from '@/hooks/use-drag-turn';
import { frame, type Subject } from './framing';

interface ShowCameraProps {
  subject: Subject;
  /** What to turn, and by how much. */
  target: RefObject<Group | null>;
  turn: RefObject<Turn>;
  /** Radians per second while nobody is touching it. */
  drift: number;
  still: boolean;
}

/** Frames one subject and turns it slowly, until someone takes over. */
export function ShowCamera({ subject, target, turn, drift, still }: ShowCameraProps) {
  const { camera, size, invalidate } = useThree();
  // Nothing else asks for a frame when the air is still, so dragging has to.
  useEffect(() => {
    const wake = () => {
      if (turn.current.held) invalidate();
    };
    window.addEventListener('pointermove', wake);
    return () => window.removeEventListener('pointermove', wake);
  }, [turn, invalidate]);
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = turn.current;
    if (!t.held) {
      const rest = still ? 0 : drift;
      t.speed = rest + (t.speed - rest) * Math.exp(-2.4 * dt);
      t.angle += t.speed * dt;
    }
    if (target.current) target.current.rotation.y = t.angle;
    if (camera instanceof PerspectiveCamera) {
      const { x, y, z } = frame(camera, size, { top: 0, right: 0, bottom: 0, left: 0 }, subject);
      camera.position.set(x, y, z);
      camera.rotation.set(0, 0, 0);
    }
    if (t.held || Math.abs(t.speed) > 0.002) invalidate();
  });
  return null;
}

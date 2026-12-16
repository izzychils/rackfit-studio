import { useFrame, useThree } from '@react-three/fiber';
import { useMemo } from 'react';
import { wind } from '../shaders/breeze';
import { createQuality, reconsider } from './quality';

const SAMPLE_SECONDS = 2.5;

/** Watches real frame times while things move, and eases off when they suffer. */
export function FrameBudget({ onTooSlow }: { onTooSlow: () => void }) {
  const { setDpr, gl, invalidate } = useThree();
  const sample = useMemo(() => ({ time: 0, frames: 0, warm: 0, quality: createQuality() }), []);
  useFrame((_, dt) => {
    // A long gap means the stage was idle, and the first seconds are loading.
    if (dt > 0.6 || document.hidden) return;
    sample.warm += dt;
    if (sample.warm < 3) return;
    sample.time += dt;
    sample.frames++;
    if (sample.time < SAMPLE_SECONDS) return;
    const fps = sample.frames / sample.time;
    sample.time = sample.frames = 0;
    switch (reconsider(sample.quality, fps)) {
      case 'full-resolution':
        setDpr(1);
        break;
      case 'sharpness':
        setDpr(0.8);
        break;
      case 'wind':
        wind.allowed = false;
        break;
      case 'shadows':
        gl.shadowMap.enabled = false;
        break;
      case '3d':
        onTooSlow();
        break;
      default:
        return;
    }
    invalidate();
  });
  return null;
}

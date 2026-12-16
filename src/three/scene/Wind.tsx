import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { approach } from '@/lib/math';
import { wind } from '../shaders/breeze';

/** Frames per second while nothing but the air is moving. */
const CALM_FPS = 32;

/**
 * Air moving through the room. It swells and drops like a real draught, and it
 * stops completely for anyone who has asked for less motion.
 */
export function Wind({ still, strength = 1 }: { still: boolean; strength?: number }) {
  const invalidate = useThree((s) => s.invalidate);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    const wake = () => {
      if (!document.hidden) invalidate();
    };
    document.addEventListener('visibilitychange', wake);
    wake();
    return () => {
      document.removeEventListener('visibilitychange', wake);
      clearTimeout(timer.current);
    };
  }, [invalidate, still]);

  useFrame((_, rawDt) => {
    if (still || (!wind.allowed && wind.strength.value === 0)) {
      wind.strength.value = 0;
      return;
    }
    const dt = Math.min(rawDt, 0.05);
    wind.time.value += dt;
    const t = wind.time.value;
    const swell = 0.58 + 0.3 * Math.sin(t * 0.43) * Math.sin(t * 0.19 + 1.3) + 0.22 * Math.max(0, Math.sin(t * 0.27)) ** 4;
    wind.strength.value = approach(wind.strength.value, wind.allowed ? swell * strength : 0, 1.6, dt);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => !document.hidden && invalidate(), 1000 / CALM_FPS);
  });
  return null;
}

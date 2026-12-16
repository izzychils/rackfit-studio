import { useThree } from '@react-three/fiber';
import { useEffect, type RefObject } from 'react';
import { useStudio } from '@/features/studio/store';
import { useTurntable } from '@/features/studio/turntable';
import { drag, grab, release, type RailMotion } from './motion';

/** Movement in pixels below which a press is a tap. */
export const TAP_SLOP = 8;

/**
 * Dragging and scrolling. They belong to the whole stage, not to one garment:
 * the rail slides while browsing, and the open piece turns once it is picked.
 */
export function useRailInput(rail: RailMotion, spacing: number, metresPerPixel: RefObject<number>): void {
  const { gl, invalidate } = useThree();
  useEffect(() => {
    const element = gl.domElement;
    let pointer: { id: number; x: number; at: number; moved: number } | null = null;
    const down = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0) return;
      pointer = { id: e.pointerId, x: e.clientX, at: e.timeStamp, moved: 0 };
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointer?.id) return;
      const dx = e.clientX - pointer.x;
      const wasTap = pointer.moved < TAP_SLOP;
      pointer.moved += Math.abs(dx);
      const dt = Math.max(1, e.timeStamp - pointer.at) / 1000;
      pointer.x = e.clientX;
      pointer.at = e.timeStamp;
      if (pointer.moved < TAP_SLOP) return;
      if (wasTap) element.setPointerCapture(e.pointerId);
      if (useStudio.getState().stage === 'detail') useTurntable.getState().turnBy(dx * 0.011);
      else {
        if (!rail.held) grab(rail);
        drag(rail, (-dx * metresPerPixel.current) / spacing, dt);
      }
      invalidate();
    };
    const up = () => {
      if (!pointer) return;
      const dragged = pointer.moved >= TAP_SLOP;
      pointer = null;
      if (!dragged) return;
      if (useStudio.getState().stage === 'detail') useTurntable.getState().settle(['front', 'back']);
      else release(rail);
      invalidate();
    };
    const wheel = (e: WheelEvent) => {
      if (useStudio.getState().stage !== 'browse' || e.ctrlKey) return;
      e.preventDefault();
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      rail.target = null;
      rail.velocity = Math.max(-9, Math.min(9, rail.velocity + delta * 0.02));
      invalidate();
    };
    const controller = new AbortController();
    const { signal } = controller;
    element.addEventListener('pointerdown', down, { signal });
    element.addEventListener('pointermove', move, { signal });
    element.addEventListener('pointerup', up, { signal });
    element.addEventListener('pointercancel', up, { signal });
    element.addEventListener('wheel', wheel, { passive: false, signal });
    return () => controller.abort();
  }, [gl, rail, spacing, metresPerPixel, invalidate]);
}

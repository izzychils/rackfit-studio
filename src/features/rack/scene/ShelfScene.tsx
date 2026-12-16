import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import { PerspectiveCamera, type Group } from 'three';
import type { Category } from '@/domain/catalog/schema';
import { currentInsets, onInsetsChange } from '@/features/studio/insets';
import { piecesIn } from '@/features/studio/pieces';
import { useStudio } from '@/features/studio/store';
import { useTurntable } from '@/features/studio/turntable';
import { approach } from '@/lib/math';
import { frame } from '@/three/scene/framing';
import { BOARD, CELL, Shelves } from './Shelves';
import { Shelved } from './Shelved';

const TAP_SLOP = 8;
/** Three-quarter view, the angle shoes are usually shown at. */
const REST_YAW = 0.72;

export function ShelfScene({ category, still }: { category: Category; still: boolean }) {
  const pieces = piecesIn(category);
  const { gl, camera, invalidate, size } = useThree();
  const portrait = size.width < size.height;
  const columns = Math.min(pieces.length, portrait ? 2 : Math.max(3, Math.ceil(pieces.length / 2)));
  const rows = Math.ceil(pieces.length / columns);
  const groups = useRef<(Group | null)[]>([]);
  const poses = useMemo(() => pieces.map(() => ({ forward: 0, yaw: REST_YAW })), [pieces]);
  const view = useRef({ x: 0, y: 0, z: 3, ready: false });

  const home = (i: number): [number, number] => [
    ((i % columns) - (columns - 1) / 2) * CELL.width,
    ((rows - 1) / 2 - Math.floor(i / columns)) * CELL.height - CELL.height / 2 + BOARD / 2,
  ];

  useEffect(() => {
    const wake = () => invalidate();
    const stop = [useStudio.subscribe(wake), useTurntable.subscribe(wake), onInsetsChange(wake)];
    wake();
    return () => stop.forEach((f) => f());
  }, [invalidate]);

  useEffect(() => {
    const element = gl.domElement;
    let last: number | null = null;
    const down = (e: PointerEvent) => (last = e.isPrimary ? e.clientX : null);
    const move = (e: PointerEvent) => {
      if (last === null || useStudio.getState().stage !== 'detail') return;
      useTurntable.getState().turnBy((e.clientX - last) * 0.012);
      last = e.clientX;
    };
    const up = () => (last = null);
    element.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => {
      element.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
  }, [gl]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const { stage, facing } = useStudio.getState();
    const detail = stage !== 'browse';
    const rate = still ? 1000 : 8;
    let moving = false;
    poses.forEach((pose, i) => {
      const active = facing === i;
      const forward = approach(pose.forward, active ? (detail ? 1 : 0.55) : 0, rate, dt);
      const yaw = approach(pose.yaw, REST_YAW + (active && detail ? useTurntable.getState().angle : 0), rate, dt);
      moving ||= forward !== pose.forward || yaw !== pose.yaw;
      pose.forward = forward;
      pose.yaw = yaw;
      const group = groups.current[i];
      if (!group) return;
      const [x, y] = home(i);
      group.position.set(x, y + pose.forward * 0.035, pose.forward * 0.34);
      group.rotation.y = yaw;
    });

    if (camera instanceof PerspectiveCamera) {
      const [x, y] = home(facing ?? 0);
      const subject = detail
        ? { x, y: y + 0.11, width: 0.4, height: 0.26, align: 0.5 }
        : { x: 0, y: 0, width: columns * CELL.width + 0.14, height: rows * CELL.height + 0.02, align: portrait ? 0.3 : 0.5 };
      const goal = frame(camera, size, currentInsets(), subject);
      // The chosen pair stands proud of the shelf, so keep the same distance to it.
      if (detail) goal.z += 0.3;
      const v = view.current;
      const ease = v.ready && !still ? 6.5 : 1000;
      for (const axis of ['x', 'y', 'z'] as const) {
        const next = approach(v[axis], goal[axis], ease, dt);
        if (next !== v[axis]) moving = true;
        v[axis] = next;
      }
      v.ready = true;
      camera.position.set(v.x, v.y, v.z);
      camera.rotation.set(0, 0, 0);
    }
    if (moving) invalidate();
  });

  const tap = (event: ThreeEvent<MouseEvent>, index: number) => {
    event.stopPropagation();
    if (event.delta > TAP_SLOP || useStudio.getState().stage !== 'browse') return;
    useTurntable.getState().reset();
    useStudio.getState().tapPiece(index);
  };

  return (
    <>
      <Shelves columns={columns} rows={rows} />
      {pieces.map((piece, i) => (
        <group key={piece.id}>
          <group ref={(g) => void (groups.current[i] = g)} position={[...home(i), 0]} rotation={[0, REST_YAW, 0]}>
            <Suspense fallback={null}>
              <Shelved piece={piece} index={i} still={still} />
            </Suspense>
          </group>
          <mesh position={[home(i)[0], home(i)[1] + CELL.height / 2, 0.05]} onClick={(e) => tap(e, i)} visible={false}>
            <boxGeometry args={[CELL.width * 0.96, CELL.height * 0.92, 0.3]} />
          </mesh>
        </group>
      ))}
    </>
  );
}

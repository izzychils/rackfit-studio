import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Suspense, useCallback, useEffect, useMemo, useRef } from 'react';
import { PerspectiveCamera, type Group } from 'three';
import type { Category } from '@/domain/catalog/schema';
import { currentInsets, onInsetsChange } from '@/features/studio/insets';
import { piecesIn } from '@/features/studio/pieces';
import { useStudio } from '@/features/studio/store';
import { useTurntable } from '@/features/studio/turntable';
import { approach } from '@/lib/math';
import type { Garment } from '@/three/garment/garment';
import { frame } from '@/three/scene/framing';
import { createFlutter, stepFlutter } from './flutter';
import { DROP, Hanger, Rail } from './Hanger';
import { HungGarment } from './HungGarment';
import { createRail, goTo, step } from './motion';
import { PriceTag } from './PriceTag';
import { useNearestFirst } from './use-nearest-first';
import { TAP_SLOP, useRailInput } from './use-rail-input';

/** Metres between hangers, and how pieces stand when nobody has picked them. */
const SPACING = 0.285;
const SIDE_ON = -1.2;
/** How far neighbours step aside for a piece that faces the shopper. */
const PART = 0.26;
const CLEAR = 1.5;
/** Space kept beside the first and last pieces, in metres. */
const END_MARGIN = 0.28;

interface Pose {
  yaw: number;
  facing: number;
  tag: number;
  tagSpeed: number;
}

export function RackScene({ category, still }: { category: Category; still: boolean }) {
  const pieces = piecesIn(category);
  const { camera, gl, invalidate, size } = useThree();
  const start = useStudio.getState().position[category];
  // Arriving from a little way along the rail sets everything swinging.
  const rail = useMemo(() => {
    const r = createRail(pieces.length, still ? start : start - 1.3);
    goTo(r, start);
    return r;
  }, [pieces.length, start, still]);
  const groups = useRef<(Group | null)[]>([]);
  const poses = useMemo<Pose[]>(() => pieces.map(() => ({ yaw: SIDE_ON, facing: 0, tag: 0, tagSpeed: 0 })), [pieces]);
  const view = useRef({ x: 0, y: -0.5, z: 4, ready: false });
  const scale = useRef(1);
  const garments = useRef<(Garment | null)[]>([]);
  const flutters = useMemo(() => pieces.map(createFlutter), [pieces]);
  const mounted = useNearestFirst(pieces.length, start);
  const onReady = useCallback((i: number, garment: Garment | null) => void (garments.current[i] = garment), []);
  useRailInput(rail, SPACING, scale);

  useEffect(() => {
    const wake = () => invalidate();
    const unsubscribe = useStudio.subscribe((s, before) => {
      const index = s.position[category];
      if (index !== before.position[category] && !rail.held && Math.round(rail.target ?? rail.offset) !== index)
        goTo(rail, index);
      wake();
    });
    const stop = [unsubscribe, useTurntable.subscribe(wake), onInsetsChange(wake)];
    wake();
    return () => stop.forEach((f) => f());
  }, [category, rail, invalidate]);

  // In still air the shadows barely change, so they are redrawn less often.
  const frames = useRef(0);
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    return () => {
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const { stage, facing, position, moveTo } = useStudio.getState();
    const detail = stage !== 'browse';
    let moving = step(rail, dt, still);

    // The rail decides which piece is current once it knows where it will land.
    if (!detail && !rail.held && rail.target !== null && rail.target !== position[category]) moveTo(rail.target);

    const rate = still ? 1000 : 9;
    const turn = useTurntable.getState().angle;
    let shift = 0;
    poses.forEach((pose, i) => {
      const active = facing === i;
      const nextFacing = approach(pose.facing, active ? 1 : 0, rate, dt);
      const yawGoal = active ? (detail ? turn : 0) : SIDE_ON;
      const nextYaw = approach(pose.yaw, yawGoal, rate * 0.95, dt);
      moving ||= nextFacing !== pose.facing || nextYaw !== pose.yaw;
      pose.facing = nextFacing;
      pose.yaw = nextYaw;
      shift = Math.max(shift, nextFacing);
    });

    const spread = (detail ? CLEAR : PART) * shift;
    const fov = camera instanceof PerspectiveCamera ? camera.fov : 24;
    const halfWidth = (view.current.z * Math.tan((fov * Math.PI) / 360) * size.width) / size.height;
    poses.forEach((pose, i) => {
      const group = groups.current[i];
      if (!group) return;
      const away = facing === null ? 0 : Math.sign(i - facing);
      const x = (i - rail.offset) * SPACING + away * spread;
      group.position.x = approach(group.position.x, x, still ? 1000 : 26, dt);
      if (Math.abs(group.position.x - x) > 0.0005) moving = true;
      group.position.z = pose.facing * 0.1;
      group.visible = Math.abs(group.position.x - view.current.x) < halfWidth + SPACING * 1.5;
      group.rotation.z = rail.swing[i]!;
      const turner = group.children[0];
      if (turner) turner.rotation.y = pose.yaw;
      if (!still && stepFlutter(flutters[i]!, rail.swingSpeed[i]!, dt)) moving = true;
      // The pull is along the rail. The garment may be facing any way.
      const pull = still ? 0 : flutters[i]!.offset;
      garments.current[i]?.breeze.gust.value.set(Math.cos(pose.yaw) * pull, Math.sin(pose.yaw) * pull);
      const tag = group.children[1];
      if (tag) {
        // The tag is on a string: it trails the garment and settles later.
        pose.tagSpeed += (-52 * (pose.tag + rail.swing[i]! * 0.9) - 2.1 * pose.tagSpeed) * dt;
        pose.tag = still ? 0 : pose.tag + pose.tagSpeed * dt;
        if (!still && Math.abs(pose.tagSpeed) > 0.01) moving = true;
        tag.rotation.z = pose.tag;
        const depth = 0.3 - pose.facing * 0.2;
        tag.position.z = depth;
        // Being nearer the camera, it would drift outwards towards the edges.
        tag.position.x = ((view.current.x - group.position.x) * depth) / view.current.z;
        tag.scale.setScalar(Math.max(0.001, detail ? 1 - pose.facing : 1));
        tag.visible = !(detail && pose.facing > 0.98);
      }
    });

    if (camera instanceof PerspectiveCamera) {
      const portrait = size.width < size.height;
      const trousers = category === 'bottoms';
      const height = trousers ? 1.24 : 0.94;
      const subject = detail
        ? { x: 0, y: 0.02 - height / 2, width: trousers ? 0.74 : 0.82, height: height + 0.04, align: 0.42 }
        : { x: 0, y: 0.04 - height / 2, width: portrait ? 1.06 : 2, height, align: portrait ? 0.22 : 0.4 };
      const goal = frame(camera, size, currentInsets(), subject);
      // Near either end, show a full rail instead of half an empty one.
      const halfView = (goal.z * Math.tan((camera.fov * Math.PI) / 360) * size.width) / size.height;
      const reach = halfView - END_MARGIN;
      const first = -rail.offset * SPACING;
      const final = (pieces.length - 1 - rail.offset) * SPACING;
      const centred = final - first < reach * 2 ? (first + final) / 2 : Math.min(Math.max(0, first + reach), final - reach);
      goal.x += centred * (1 - shift);
      const v = view.current;
      const ease = v.ready && !still ? 7 : 1000;
      for (const axis of ['x', 'y', 'z'] as const) {
        const next = approach(v[axis], goal[axis], ease, dt);
        if (next !== v[axis]) moving = true;
        v[axis] = next;
      }
      v.ready = true;
      camera.position.set(v.x, v.y, v.z);
      camera.rotation.set(0, 0, 0);
      scale.current = (2 * v.z * Math.tan((camera.fov * Math.PI) / 360)) / size.height;
    }
    gl.shadowMap.needsUpdate = moving || frames.current++ % 3 === 0;
    if (moving) invalidate();
  });

  const tap = useCallback((event: ThreeEvent<MouseEvent>, index: number) => {
    event.stopPropagation();
    if (event.delta > TAP_SLOP || useStudio.getState().stage !== 'browse') return;
    useTurntable.getState().reset();
    useStudio.getState().tapPiece(index);
  }, []);

  return (
    <>
      <Rail />
      {pieces.map((piece, i) => (
        <group key={piece.id} ref={(g) => void (groups.current[i] = g)} position={[(i - start + 1.3) * SPACING, 0, 0]}>
          <group rotation={[0, SIDE_ON, 0]}>
            <group position={[0, -DROP, 0]}>
              <Hanger product={piece.product} />
              {mounted(i) && (
                <Suspense fallback={null}>
                  <HungGarment piece={piece} index={i} still={still} onReady={onReady} />
                </Suspense>
              )}
            </group>
          </group>
          <PriceTag product={piece.product} drop={category === 'bottoms' ? 0.15 : 0.17} />
          <mesh position={[0, -0.5, 0.1]} onClick={(e) => tap(e, i)} visible={false}>
            <boxGeometry args={[SPACING * 0.96, 0.9, 0.5]} />
          </mesh>
        </group>
      ))}
    </>
  );
}

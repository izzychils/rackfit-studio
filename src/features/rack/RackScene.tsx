import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Suspense, useCallback, useEffect, useMemo, useRef } from 'react';
import { PerspectiveCamera, type Group } from 'three';
import manifest from '@/content/asset-manifest.json';
import type { AssetManifest } from '@/domain/catalog/assets';
import { formatPrice } from '@/domain/catalog/price';
import type { Category } from '@/domain/catalog/schema';
import { currentInsets, onInsetsChange } from '@/features/studio/insets';
import { piecesIn, type Piece } from '@/features/studio/pieces';
import { useStudio } from '@/features/studio/store';
import { useTurntable } from '@/features/studio/turntable';
import { frame } from '@/features/three/framing';
import { useGarment } from '@/features/three/use-garment';
import { DROP, Hanger, Rail } from './fixtures';
import { approach, createRail, drag, goTo, grab, release, step } from './motion';
import { drawPriceTag } from './price-tag';

const assets = manifest as unknown as AssetManifest;

/** Metres between hangers, and how pieces stand when nobody has picked them. */
const SPACING = 0.285;
const SIDE_ON = -1.2;
/** How far neighbours step aside for a piece that faces the shopper. */
const PART = 0.26;
const CLEAR = 1.5;
const TAP_SLOP = 8;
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
  const { gl, camera, invalidate, size } = useThree();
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

  // Dragging belongs to the whole stage, not to one garment.
  useEffect(() => {
    const element = gl.domElement;
    let pointer: { id: number; x: number; at: number; moved: number } | null = null;
    const down = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0) return;
      pointer = { id: e.pointerId, x: e.clientX, at: e.timeStamp, moved: 0 };
    };
    const move = (e: PointerEvent) => {
      if (!pointer || e.pointerId !== pointer.id) return;
      const dx = e.clientX - pointer.x;
      const wasTap = pointer.moved < TAP_SLOP;
      pointer.moved += Math.abs(dx);
      const dt = Math.max(1, e.timeStamp - pointer.at) / 1000;
      pointer.x = e.clientX;
      pointer.at = e.timeStamp;
      if (pointer.moved < TAP_SLOP) return;
      if (wasTap) element.setPointerCapture(e.pointerId);
      const { stage } = useStudio.getState();
      if (stage === 'detail') useTurntable.getState().turnBy(dx * 0.011);
      else {
        if (!rail.held) grab(rail);
        drag(rail, (-dx * scale.current) / SPACING, dt);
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
    element.addEventListener('pointerdown', down);
    element.addEventListener('pointermove', move);
    element.addEventListener('pointerup', up);
    element.addEventListener('pointercancel', up);
    element.addEventListener('wheel', wheel, { passive: false });
    return () => {
      element.removeEventListener('pointerdown', down);
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerup', up);
      element.removeEventListener('pointercancel', up);
      element.removeEventListener('wheel', wheel);
    };
  }, [gl, rail, invalidate]);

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
    poses.forEach((pose, i) => {
      const group = groups.current[i];
      if (!group) return;
      const away = facing === null ? 0 : Math.sign(i - facing);
      const x = (i - rail.offset) * SPACING + away * spread;
      group.position.x = approach(group.position.x, x, still ? 1000 : 26, dt);
      if (Math.abs(group.position.x - x) > 0.0005) moving = true;
      group.position.z = pose.facing * 0.1;
      group.visible = Math.abs(group.position.x) < 3.2;
      group.rotation.z = rail.swing[i]!;
      const turner = group.children[0];
      if (turner) turner.rotation.y = pose.yaw;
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
              <Suspense fallback={null}>
                <HungGarment piece={piece} index={i} still={still} />
              </Suspense>
            </group>
          </group>
          <PriceTag piece={piece} trousers={category === 'bottoms'} />
          <mesh position={[0, -0.5, 0.1]} onClick={(e) => tap(e, i)} visible={false}>
            <boxGeometry args={[SPACING * 0.96, 0.9, 0.5]} />
          </mesh>
        </group>
      ))}
    </>
  );
}

function HungGarment({ piece, index, still }: { piece: Piece; index: number; still: boolean }) {
  // The open piece wears the colour chosen in the panel, not its rail colour.
  const colorId = useStudio((s) =>
    s.facing === index && s.selection?.productId === piece.product.id ? s.selection.colorId : piece.colorway.id,
  );
  const colorway = piece.product.colorways.find((c) => c.id === colorId) ?? piece.colorway;
  const path = assets.products[piece.product.id]?.display?.path;
  if (!path) throw new Error(`No display asset for ${piece.product.id}. Run npm run assets:bake.`);
  return <primitive object={useGarment(path, piece.product, colorway, !still)} />;
}

function PriceTag({ piece, trousers }: { piece: Piece; trousers: boolean }) {
  const price = formatPrice(piece.product.price);
  const texture = useMemo(() => {
    const font = getComputedStyle(document.documentElement).getPropertyValue('--font-text') || 'sans-serif';
    return drawPriceTag(price, font);
  }, [price]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <group position={[0, trousers ? -0.15 : -0.17, 0.3]}>
      <mesh position={[0, -0.012, 0]}>
        <cylinderGeometry args={[0.0006, 0.0006, 0.03, 5]} />
        <meshBasicMaterial color="#8c8391" />
      </mesh>
      <mesh position={[0, -0.067, 0]} castShadow>
        <planeGeometry args={[0.058, 0.087]} />
        <meshStandardMaterial map={texture} roughness={0.9} />
      </mesh>
    </group>
  );
}

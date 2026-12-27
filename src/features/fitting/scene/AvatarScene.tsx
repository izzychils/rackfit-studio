import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PerspectiveCamera, Vector3, type Group } from 'three';
import { catalog } from '@/content';
import { PRESETS, statureOf, type AvatarProfile } from '@/domain/avatar/profile';
import type { Selection } from '@/domain/catalog/catalog';
import { isSmall } from '@/domain/catalog/kinds';
import type { AssetKind } from '@/domain/catalog/schema';
import { FIT_POINTS } from '@/domain/measurements';
import { currentInsets, onInsetsChange } from '@/features/studio/insets';
import { useTurntable } from '@/features/studio/turntable';
import { approach } from '@/lib/math';
import { Figure } from '@/three/figure/Figure';
import { figurePaths } from '@/three/figure/paths';
import { frame, type Subject } from '@/three/scene/framing';
import { Ready } from '@/three/scene/Ready';
import { useDressed } from '../dressed';
import { pinPosition, publishPins } from '../pins';

/** What the camera keeps in view for each kind of piece. */
function subjectFor(kind: AssetKind, height: number, close: boolean): Subject {
  if (close && kind === 'shoe') return { x: 0, y: 0.12, width: 0.66, height: 0.42 };
  if (close && isSmall(kind)) return { x: 0, y: height - 0.18, width: 0.62, height: 0.6 };
  // Headroom for the size label, and floor for the turn buttons.
  return { x: 0, y: height / 2 - 0.01, width: 1, height: height + 0.34 };
}

export interface AvatarSceneProps {
  selection: Selection;
  profile: AvatarProfile;
  /** One or two size ids, drawn left to right from the same camera. */
  sizeIds: readonly string[];
  /** The rest of the outfit, already sized for this body. */
  companions: readonly Selection[];
  still: boolean;
}

export function AvatarScene({ selection, profile, sizeIds, companions, still }: AvatarSceneProps) {
  const { gl, scene, camera, size, invalidate } = useThree();
  const figures = useRef<(Group | null)[]>([]);
  const yaw = useRef(0);
  const view = useRef({ x: 0, y: 1, z: 6, ready: false });
  const { kind } = selection.product.asset;

  useEffect(() => {
    const wake = () => invalidate();
    const stop = [useTurntable.subscribe(wake), onInsetsChange(wake)];
    wake();
    return () => {
      stop.forEach((f) => f());
      gl.setScissorTest(false);
    };
  }, [gl, invalidate]);
  useEffect(() => invalidate(), [profile, sizeIds, selection, invalidate]);

  useEffect(() => {
    const element = gl.domElement;
    let last: number | null = null;
    const down = (e: PointerEvent) => (last = e.isPrimary ? e.clientX : null);
    const move = (e: PointerEvent) => {
      if (last === null) return;
      useTurntable.getState().turnBy((e.clientX - last) * 0.011);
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

  const stature = statureOf(profile);
  const height = (PRESETS[profile.presetId].heightCm / 100) * stature;
  const close = useTurntable((s) => s.close);
  const subject = useMemo(() => subjectFor(kind, height, close), [kind, height, close]);
  useEffect(() => invalidate(), [subject, invalidate]);

  const point = useMemo(() => new Vector3(), []);

  // Drawing is done by hand: one pass per size, each in its own half of the
  // free area with an identical camera, so only the garment differs.
  useFrame((_, rawDt) => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const dt = Math.min(rawDt, 0.1);
    let moving = false;
    const turn = approach(yaw.current, useTurntable.getState().angle, still ? 1000 : 9, dt);
    moving ||= turn !== yaw.current;
    yaw.current = turn;

    const insets = currentInsets();
    const free = {
      width: Math.max(80, size.width - insets.left - insets.right),
      height: Math.max(80, size.height - insets.top - insets.bottom),
    };
    const slot = { width: free.width / sizeIds.length, height: free.height };
    const goal = frame(camera, slot, { top: 0, right: 0, bottom: 0, left: 0 }, subject);
    const v = view.current;
    for (const axis of ['x', 'y', 'z'] as const) {
      const next = approach(v[axis], goal[axis], v.ready && !still ? 8 : 1000, dt);
      if (next !== v[axis]) moving = true;
      v[axis] = next;
    }
    v.ready = true;
    // Shoes are looked down on a little, the way you see your own.
    const tilt = kind === 'shoe' && close ? 0.32 : 0;
    camera.position.set(v.x, v.y + Math.sin(tilt) * v.z, Math.cos(tilt) * v.z);
    camera.rotation.set(-tilt, 0, 0);
    camera.aspect = slot.width / slot.height;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    gl.setScissorTest(false);
    gl.setViewport(0, 0, size.width, size.height);
    gl.clear();
    gl.setScissorTest(true);
    const bottom = size.height - insets.top - slot.height;
    const spots = new Map<string, { x: number; y: number }>();
    sizeIds.forEach((_id, i) => {
      figures.current.forEach((g, k) => {
        if (g) g.visible = k === i;
      });
      const figure = figures.current[i];
      if (figure) figure.rotation.y = turn;
      const x = insets.left + i * slot.width;
      gl.setViewport(x, bottom, slot.width, slot.height);
      gl.setScissor(x, bottom, slot.width, slot.height);
      gl.render(scene, camera);
      for (const p of FIT_POINTS) {
        const [px, py] = pinPosition(profile.presetId, p);
        point.set(px, py * stature, 0.16).project(camera);
        spots.set(`${i}:${p}`, { x: i * slot.width + ((point.x + 1) / 2) * slot.width, y: ((1 - point.y) / 2) * slot.height });
      }
    });
    publishPins(spots);
    if (moving) invalidate();
  }, 1);

  // Leave the camera as the other scenes expect to find it.
  useEffect(
    () => () => {
      if (!(camera instanceof PerspectiveCamera)) return;
      const canvas = gl.domElement;
      camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
      camera.updateProjectionMatrix();
      gl.setViewport(0, 0, canvas.clientWidth, canvas.clientHeight);
    },
    [camera, gl],
  );

  const outfits = useMemo(() => sizeIds.map((id) => [sized(selection, id), ...companions]), [sizeIds, selection, companions]);
  // Only what the room opens in. A later change keeps the old outfit on until the new one is here.
  const [first] = useState(() => [...new Set(outfits.flatMap((o) => figurePaths(profile, o)))]);
  useEffect(() => () => useDressed.setState({ dressed: false }), []);

  return (
    <>
      <Ready paths={first} onReady={() => useDressed.setState({ dressed: true })} />
      {outfits.map((outfit, i) => (
        <group key={i} ref={(g) => void (figures.current[i] = g)}>
          <Figure profile={profile} outfit={outfit} still={still} onWait={countWaiting} />
        </group>
      ))}
    </>
  );
}

const countWaiting = (change: 1 | -1) => useDressed.setState((s) => ({ waiting: s.waiting + change }));

function sized(selection: Selection, sizeId: string): Selection {
  const { product, colorway } = selection;
  return catalog.resolve({ productId: product.id, colorId: colorway.id, sizeId }) ?? selection;
}

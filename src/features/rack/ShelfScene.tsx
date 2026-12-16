import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import { PerspectiveCamera, type Group } from 'three';
import manifest from '@/content/asset-manifest.json';
import type { AssetManifest } from '@/domain/catalog/assets';
import type { Category } from '@/domain/catalog/schema';
import { currentInsets, onInsetsChange } from '@/features/studio/insets';
import { piecesIn, type Piece } from '@/features/studio/pieces';
import { useStudio } from '@/features/studio/store';
import { useTurntable } from '@/features/studio/turntable';
import { frame } from '@/features/three/framing';
import { useGarment } from '@/features/three/use-garment';
import { approach } from './motion';

const assets = manifest as unknown as AssetManifest;

const CELL = { width: 0.43, height: 0.335 };
const BOARD = 0.018;
const DEPTH = 0.36;
const TAP_SLOP = 8;
/** Three-quarter view, the angle shoes are usually shown at. */
const REST_YAW = 0.72;

export function ShelfScene({ category, still }: { category: Category; still: boolean }) {
  const pieces = piecesIn(category);
  const { gl, camera, invalidate, size } = useThree();
  const portrait = size.width < size.height;
  const columns = Math.min(pieces.length, portrait ? 2 : 3);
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
        : { x: 0, y: 0, width: columns * CELL.width + 0.02, height: rows * CELL.height + 0.02, align: portrait ? 0.3 : 0.5 };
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
      <Cubbies columns={columns} rows={rows} />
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

function Cubbies({ columns, rows }: { columns: number; rows: number }) {
  const width = columns * CELL.width + BOARD;
  const height = rows * CELL.height + BOARD;
  const board = <meshStandardMaterial color="#efe8e4" roughness={0.85} envMapIntensity={1.7} />;
  return (
    <group position={[0, 0, -0.04]}>
      <mesh position={[0, 0, -DEPTH / 2]} receiveShadow>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial color="#e6dcda" roughness={0.95} envMapIntensity={1.5} />
      </mesh>
      {Array.from({ length: rows + 1 }, (_, r) => (
        <mesh key={`r${r}`} position={[0, (r - rows / 2) * CELL.height, 0]} castShadow receiveShadow>
          <boxGeometry args={[width, BOARD, DEPTH]} />
          {board}
        </mesh>
      ))}
      {Array.from({ length: columns + 1 }, (_, c) => (
        <mesh key={`c${c}`} position={[(c - columns / 2) * CELL.width, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[BOARD, height, DEPTH]} />
          {board}
        </mesh>
      ))}
    </group>
  );
}

function Shelved({ piece, index, still }: { piece: Piece; index: number; still: boolean }) {
  const { product } = piece;
  const colorId = useStudio((s) =>
    s.facing === index && s.selection?.productId === product.id ? s.selection.colorId : piece.colorway.id,
  );
  const colorway = product.colorways.find((c) => c.id === colorId) ?? piece.colorway;
  const path = assets.products[product.id]?.display?.path;
  if (!path) throw new Error(`No display asset for ${product.id}. Run npm run assets:bake.`);
  const first = useGarment(path, product, colorway, !still);
  if (product.asset.kind !== 'shoe') return <primitive object={first} position={[0, 0.095, 0]} />;
  return (
    <>
      <primitive object={first} position={[0.058, 0, 0.012]} />
      <RightShoe path={path} piece={piece} colorway={colorway} still={still} />
    </>
  );
}

/** The left shoe reflected. Three.js flips the winding for negative scales. */
function RightShoe({
  path,
  piece,
  colorway,
  still,
}: {
  path: string;
  piece: Piece;
  colorway: Piece['colorway'];
  still: boolean;
}) {
  const shoe = useGarment(path, piece.product, colorway, !still);
  return <primitive object={shoe} position={[-0.058, 0, -0.028]} scale={[-1, 1, 1]} />;
}

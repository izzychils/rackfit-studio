import { useFrame, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import { CanvasTexture, Mesh, PerspectiveCamera, Vector3, type BufferGeometry, type Group } from 'three';
import manifest from '@/content/asset-manifest.json';
import { MORPHS, PRESETS, profileInfluences, SKIN_TONES, type AvatarProfile } from '@/domain/avatar/profile';
import { previewAvailability, type AssetManifest } from '@/domain/catalog/assets';
import type { Selection } from '@/domain/catalog/catalog';
import { FIT_POINTS } from '@/domain/measurements';
import { approach } from '@/features/rack/motion';
import { currentInsets, onInsetsChange } from '@/features/studio/insets';
import { useTurntable } from '@/features/studio/turntable';
import { frame, type Subject } from '@/features/three/framing';
import type { Garment } from '@/features/three/garment';
import { useModel } from '@/features/three/loader';
import { createBodyMaterial } from '@/features/three/materials';
import { adoptMorphs, requireMorphs, setMorphs } from '@/features/three/morphs';
import { useGarment } from '@/features/three/use-garment';
import { pinPosition, publishPins } from './pins';

const assets = manifest as unknown as AssetManifest;

/** Thickness of a shoe sole, which lifts the avatar off the floor. */
const SOLE = 0.027;
const FOOT = { x: 0.108, z: 0.055 };

export interface AvatarSceneProps {
  selection: Selection;
  profile: AvatarProfile;
  /** One or two size ids, drawn left to right from the same camera. */
  sizeIds: readonly string[];
  still: boolean;
}

export function AvatarScene({ selection, profile, sizeIds, still }: AvatarSceneProps) {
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

  const height = PRESETS[profile.presetId].heightCm / 100;
  const subject = useMemo<Subject>(() => {
    if (kind === 'shoe') return { x: 0, y: 0.1, width: 0.6, height: 0.36 };
    if (kind === 'headwear') return { x: 0, y: height - 0.16, width: 0.6, height: 0.56 };
    // Headroom for the size label, and floor for the turn buttons.
    return { x: 0, y: height / 2 - 0.01, width: 1, height: height + 0.34 };
  }, [kind, height]);
  useEffect(() => {
    view.current.ready = false;
  }, [subject]);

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
    const tilt = kind === 'shoe' ? 0.32 : 0;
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
        point.set(px, py, 0.16).project(camera);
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

  return (
    <>
      {sizeIds.map((sizeId, i) => (
        <group key={i} ref={(g) => void (figures.current[i] = g)}>
          <Figure selection={selection} profile={profile} sizeId={sizeId} still={still} />
        </group>
      ))}
    </>
  );
}

function Figure({
  selection,
  profile,
  sizeId,
  still,
}: {
  selection: Selection;
  profile: AvatarProfile;
  sizeId: string;
  still: boolean;
}) {
  const { product } = selection;
  const { kind } = product.asset;
  const availability = previewAvailability(assets, product, sizeId, profile);
  const influences = useMemo(() => ({ ...profileInfluences(profile) }), [profile]);
  const wearing = {
    tuckTop: kind === 'top' && availability.available ? 1 : 0,
    tuckBottom: kind === 'trousers' && availability.available ? 1 : 0,
    tuckFoot: kind === 'shoe' ? 1 : 0,
  };
  const height = PRESETS[profile.presetId].heightCm / 100;
  return (
    <>
      <group position={[0, kind === 'shoe' ? SOLE : 0, 0]}>
        <Suspense fallback={null}>
          <Mannequin profile={profile} influences={influences} wearing={wearing} still={still} />
        </Suspense>
        {availability.available && (
          <Suspense fallback={null}>
            <Worn path={availability.asset.path} selection={selection} influences={influences} still={still} />
          </Suspense>
        )}
        {kind === 'headwear' && (
          <Suspense fallback={null}>
            <Attached
              selection={selection}
              still={still}
              position={[0, height - 0.1 * (height / 1.78), -0.006]}
              scale={profile.presetId === 'man' ? 1 : 0.95}
            />
          </Suspense>
        )}
      </group>
      {kind === 'shoe' && (
        <Suspense fallback={null}>
          <Attached
            selection={selection}
            still={still}
            position={[FOOT.x, 0, FOOT.z]}
            scale={profile.presetId === 'man' ? 1 : 0.944}
          />
          <Attached
            selection={selection}
            still={still}
            position={[-FOOT.x, 0, FOOT.z]}
            scale={profile.presetId === 'man' ? 1 : 0.944}
            mirrored
          />
        </Suspense>
      )}
      <ContactShadow />
    </>
  );
}

type Influences = Readonly<Record<string, number>>;

/** Eases blend shapes towards their goal. Returns true while still moving. */
function ease(current: Record<string, number>, goal: Influences, still: boolean, dt: number): boolean {
  let moving = false;
  for (const [name, value] of Object.entries(goal)) {
    const before = current[name] ?? value;
    const next = approach(before, value, still ? 1000 : 10, dt);
    if (next !== before) moving = true;
    current[name] = next;
  }
  return moving;
}

function Mannequin({
  profile,
  influences,
  wearing,
  still,
}: {
  profile: AvatarProfile;
  influences: Influences;
  wearing: Influences;
  still: boolean;
}) {
  const path = assets.avatars[profile.presetId]?.path;
  if (!path) throw new Error('No avatar asset. Run npm run assets:bake.');
  const { scene } = useModel(path);
  const invalidate = useThree((s) => s.invalidate);
  const tone = SKIN_TONES.find((t) => t.id === profile.skinToneId)?.hex ?? SKIN_TONES[2].hex;
  const body = useMemo(() => {
    let source: Mesh<BufferGeometry> | undefined;
    scene.updateWorldMatrix(true, true);
    scene.traverse((n) => {
      if (n instanceof Mesh) source = n as Mesh<BufferGeometry>;
    });
    if (!source) throw new Error('The avatar file has no mesh');
    const mesh = new Mesh(source.geometry, createBodyMaterial(SKIN_TONES[2].hex));
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(source.matrixWorld);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    adoptMorphs(mesh, source);
    requireMorphs(mesh, [...MORPHS, 'tuckTop', 'tuckBottom', 'tuckFoot']);
    return mesh;
  }, [scene]);
  useEffect(() => () => body.material.dispose(), [body]);
  useEffect(() => {
    body.material.color.set(tone);
    invalidate();
  }, [body, tone, invalidate]);

  const current = useRef<Record<string, number>>({});
  useFrame((_, dt) => {
    const moving = ease(current.current, { ...influences, ...wearing }, still, Math.min(dt, 0.1));
    setMorphs(body, current.current);
    if (moving) invalidate();
  });
  return <primitive object={body} />;
}

function Worn({
  path,
  selection,
  influences,
  still,
}: {
  path: string;
  selection: Selection;
  influences: Influences;
  still: boolean;
}) {
  const garment: Garment = useGarment(path, selection.product, selection.colorway, !still);
  const invalidate = useThree((s) => s.invalidate);
  const current = useRef<Record<string, number>>({});
  useFrame((_, dt) => {
    if (ease(current.current, influences, still, Math.min(dt, 0.1))) invalidate();
    garment.setInfluences(current.current);
  });
  return <primitive object={garment} />;
}

function Attached({
  selection,
  still,
  position,
  scale,
  mirrored = false,
}: {
  selection: Selection;
  still: boolean;
  position: [number, number, number];
  scale: number;
  mirrored?: boolean;
}) {
  const path = assets.products[selection.product.id]?.display?.path;
  if (!path) throw new Error(`No display asset for ${selection.product.id}. Run npm run assets:bake.`);
  const item = useGarment(path, selection.product, selection.colorway, !still);
  return <primitive object={item} position={position} scale={[mirrored ? -scale : scale, scale, scale]} />;
}

/** A painted shadow under the feet: cheaper than a light, and always steady. */
function ContactShadow() {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const c = canvas.getContext('2d');
    if (c) {
      const g = c.createRadialGradient(64, 64, 4, 64, 64, 64);
      g.addColorStop(0, 'rgba(43,32,52,0.55)');
      g.addColorStop(0.45, 'rgba(43,32,52,0.2)');
      g.addColorStop(1, 'rgba(43,32,52,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    }
    return new CanvasTexture(canvas);
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0.03]} renderOrder={-1}>
      <planeGeometry args={[0.86, 0.6]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} />
    </mesh>
  );
}

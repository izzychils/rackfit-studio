import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Mesh, type BufferGeometry } from 'three';
import { assets } from '@/content/manifest';
import { MORPHS, SKIN_TONES, type AvatarProfile, type PresetId } from '@/domain/avatar/profile';
import { useModel } from '../garment/loader';
import { adoptMorphs, requireMorphs, setMorphs } from '../garment/morphs';
import { BodyMaterial } from '../materials/body-material';
import { useCompiled } from '../scene/use-compiled';
import { easeInfluences, type Influences } from './influences';

export function avatarPath(presetId: PresetId): string {
  const path = assets.avatars[presetId]?.path;
  if (!path) throw new Error('No avatar asset. Run npm run assets:bake.');
  return path;
}

interface MannequinProps {
  profile: AvatarProfile;
  influences: Influences;
  /** Draws covered skin in, so it cannot show through cloth. */
  tucks: Influences;
  /** Height of a hem that overlaps the garment below it, in metres. */
  overlap?: number | undefined;
  /** Height of foot hidden inside closed shoes, in metres. */
  shod?: number;
  still: boolean;
}

/** The bare avatar, shaped by its blend shapes. */
export function Mannequin({ profile, influences, tucks, overlap, shod = 0, still }: MannequinProps) {
  const { scene } = useModel(avatarPath(profile.presetId));
  const invalidate = useThree((s) => s.invalidate);
  const tone = SKIN_TONES.find((t) => t.id === profile.skinToneId)?.hex ?? SKIN_TONES[2].hex;
  const body = useMemo(() => {
    let source: Mesh<BufferGeometry> | undefined;
    scene.updateWorldMatrix(true, true);
    scene.traverse((n) => {
      if (n instanceof Mesh) source = n as Mesh<BufferGeometry>;
    });
    if (!source) throw new Error('The avatar file has no mesh');
    const mesh = new Mesh(source.geometry, new BodyMaterial(SKIN_TONES[2].hex));
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(source.matrixWorld);
    mesh.material.setScale(mesh.matrix.elements[5]!, mesh.matrix.elements[13]!);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    adoptMorphs(mesh, source);
    requireMorphs(mesh, [...MORPHS, 'tuckTop', 'tuckBottom', 'tuckFoot']);
    return mesh;
  }, [scene]);
  useCompiled(body);
  useEffect(() => () => body.material.dispose(), [body]);
  useEffect(() => {
    body.material.setTone(tone);
    body.material.coverAround(overlap);
    body.material.coverFeet(shod);
    invalidate();
  }, [body, tone, overlap, shod, invalidate]);

  const current = useRef<Record<string, number>>({});
  useFrame((_, dt) => {
    const moving = easeInfluences(current.current, { ...influences, ...tucks }, still, Math.min(dt, 0.1));
    setMorphs(body, current.current);
    if (moving) invalidate();
  });
  return <primitive object={body} />;
}

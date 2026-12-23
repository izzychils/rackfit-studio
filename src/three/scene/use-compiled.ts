import { useThree, type RootState } from '@react-three/fiber';
import { useLayoutEffect } from 'react';
import type { Object3D, Scene } from 'three';
import { painted } from '../fabrics/textures';

/** How many things in each scene are still being prepared. */
const preparing = new WeakMap<Scene, number>();
const count = (scene: Scene, change: number) => preparing.set(scene, (preparing.get(scene) ?? 0) + change);

export const isPreparing = (scene: Scene): boolean => (preparing.get(scene) ?? 0) > 0;

/** Marks a scene as not ready to be seen, until the returned function is called. */
export function holdBack(scene: Scene): () => void {
  let held = true;
  count(scene, 1);
  return () => {
    if (held) count(scene, -1);
    held = false;
  };
}

/** Resolves once an object can be drawn at once: its shaders are built and its fabrics are drawn. */
export async function prepared({ gl, camera, scene }: RootState, object: Object3D): Promise<void> {
  await gl.compileAsync(object, camera, scene);
  await painted();
}

/**
 * Keeps an object out of sight until the graphics driver has built its shaders.
 * It does that beside the page. Drawing the object sooner would make the page
 * stand still and wait, for seconds on a slow computer. Shaders are shared, so
 * for most objects they are there already and nothing is held back.
 */
export function useCompiled(object: Object3D): void {
  const get = useThree((s) => s.get);
  useLayoutEffect(() => {
    const state = get();
    const release = holdBack(state.scene);
    let current = true;
    object.visible = false;
    void prepared(state, object).then(() => {
      if (!current) return;
      release();
      object.visible = true;
      state.invalidate();
    });
    return () => {
      current = false;
      release();
    };
  }, [object, get]);
}

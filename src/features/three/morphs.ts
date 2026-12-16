import type { Mesh } from 'three';

/**
 * Gives a copy of a mesh its own blend-shape values while keeping the names
 * from the file. Three.js rebuilds names from the geometry, which has none, so
 * without this every shape is silently called "0", "1", "2".
 */
export function adoptMorphs(copy: Mesh, original: Mesh): void {
  if (!original.morphTargetDictionary || !original.morphTargetInfluences) return;
  copy.morphTargetDictionary = { ...original.morphTargetDictionary };
  copy.morphTargetInfluences = original.morphTargetInfluences.map(() => 0);
}

export function setMorphs(mesh: Mesh, values: Readonly<Record<string, number>>): void {
  if (!mesh.morphTargetInfluences) return;
  for (const [name, value] of Object.entries(values)) {
    const i = mesh.morphTargetDictionary?.[name];
    // Trousers have no shoulder shape, and that is fine. Nothing to move.
    if (i !== undefined) mesh.morphTargetInfluences[i] = value;
  }
}

/** Throws if a file was baked without a shape the app relies on. */
export function requireMorphs(mesh: Mesh, names: readonly string[]): void {
  const missing = names.filter((n) => mesh.morphTargetDictionary?.[n] === undefined);
  if (missing.length > 0) throw new Error(`The avatar file has no "${missing.join('", "')}" shape. Run npm run assets:bake.`);
}

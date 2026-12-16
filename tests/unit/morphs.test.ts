import { BoxGeometry, Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { adoptMorphs, requireMorphs, setMorphs } from '@/features/three/morphs';

/** What GLTFLoader produces: names on the mesh, none on the geometry. */
function loaded() {
  const geometry = new BoxGeometry();
  const position = geometry.getAttribute('position');
  geometry.morphAttributes['position'] = [position.clone(), position.clone()];
  const mesh = new Mesh(geometry);
  mesh.morphTargetDictionary = { chest: 0, waist: 1 };
  mesh.morphTargetInfluences = [0, 0];
  return mesh;
}

describe('blend shapes', () => {
  it('keep their names on a copy, with separate values', () => {
    const original = loaded();
    const copy = new Mesh(original.geometry);
    adoptMorphs(copy, original);
    setMorphs(copy, { waist: 0.6, shoulder: 1 });
    expect(copy.morphTargetInfluences).toEqual([0, 0.6]);
    expect(original.morphTargetInfluences).toEqual([0, 0]);
  });

  it('are missed loudly', () => {
    const copy = new Mesh(loaded().geometry);
    expect(() => requireMorphs(copy, ['chest'])).toThrow(/"chest"/);
  });
});

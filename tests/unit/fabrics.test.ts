import { describe, expect, it } from 'vitest';
import { paint, SIZE, type Painting } from '@/three/fabrics/paint';
import { crumpleMap, painted, surfaceLook } from '@/three/fabrics/textures';
import { WEAVES } from '@/three/fabrics/weaves';

const all = [...Object.keys(WEAVES), 'crumple'] as Painting[];

describe('fabric surfaces', () => {
  it('draws every fabric with some relief, the same way each time', () => {
    for (const name of all) {
      const pixels = paint(name);
      expect(pixels, name).toHaveLength(SIZE * SIZE * 4);
      expect(new Set(pixels.filter((_, i) => i % 4 === 3)).size, name).toBeGreaterThan(2);
    }
    expect(paint('denim')).toEqual(paint('denim'));
  });

  it('still fills them in where there are no workers', async () => {
    const { map } = surfaceLook('denim');
    crumpleMap();
    await painted();
    expect(map.image.data).toEqual(paint('denim'));
    expect(map.version).toBeGreaterThan(0);
    expect(surfaceLook('denim').map).toBe(map);
  });
});

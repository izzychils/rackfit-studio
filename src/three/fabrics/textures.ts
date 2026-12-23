import { DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, RGBAFormat } from 'three';
import { SIZE, type Painting } from './paint';
import { paintAside } from './painter';
import { WEAVES, type Surface, type Weave } from './weaves';

const unfinished = new Set<Promise<void>>();

/** Resolves once every fabric asked for so far has its pixels. */
export async function painted(): Promise<void> {
  await Promise.all(unfinished);
}

/** An empty texture that fills in when its pixels have been drawn. */
function sheet(name: Painting, tile: number): DataTexture {
  const texture = new DataTexture(null, SIZE, SIZE, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.colorSpace = NoColorSpace;
  texture.repeat.set(1 / tile, 1 / tile);
  const job = paintAside(name).then((pixels) => {
    texture.image.data = pixels;
    texture.needsUpdate = true;
    unfinished.delete(job);
  });
  unfinished.add(job);
  return texture;
}

export interface SurfaceLook extends Weave {
  kind: Surface;
  map: DataTexture;
}

const looks = new Map<Surface, SurfaceLook>();

/** Made on first use and shared by every garment with the same cloth. */
export function surfaceLook(kind: Surface): SurfaceLook {
  let look = looks.get(kind);
  if (!look) {
    look = { ...WEAVES[kind], kind, map: sheet(kind, WEAVES[kind].tile) };
    looks.set(kind, look);
  }
  return look;
}

let crumple: DataTexture | undefined;

/** Fine creases shared by every cloth, at a larger scale than any weave. */
export function crumpleMap(): DataTexture {
  return (crumple ??= sheet('crumple', 1));
}

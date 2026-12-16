import { useLoader } from '@react-three/fiber';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const configure = (loader: GLTFLoader) => void loader.setMeshoptDecoder(MeshoptDecoder);

/** Suspends until the file is ready. Files are cached by path. */
export function useModel(path: string): GLTF {
  return useLoader(GLTFLoader, path, configure);
}

export function preloadModel(path: string): void {
  useLoader.preload(GLTFLoader, path, configure);
}

import { useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { PMREMGenerator, type DirectionalLight } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/**
 * One soft room and one key light, balanced so that cloth facing the camera
 * comes out close to its swatch. Stills and live scenes share it.
 */
export function Lights({ focus }: { focus: readonly [number, number, number] }) {
  const { gl, scene, invalidate } = useThree();
  const light = useRef<DirectionalLight>(null);
  useEffect(() => {
    const generator = new PMREMGenerator(gl);
    const target = generator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.55;
    invalidate();
    return () => {
      scene.environment = null;
      target.dispose();
      generator.dispose();
    };
  }, [gl, scene, invalidate]);

  const [x, y, z] = focus;
  useEffect(() => {
    const l = light.current;
    if (!l) return;
    l.position.set(x - 0.85, y + 1.35, z + 3.2);
    l.target.position.set(x, y, z);
    l.target.updateMatrixWorld();
    invalidate();
  }, [x, y, z, invalidate]);

  return (
    <directionalLight
      ref={light}
      castShadow
      intensity={1.75}
      color="#fffaf6"
      shadow-mapSize={[1024, 1024]}
      shadow-radius={9}
      shadow-blurSamples={14}
      shadow-bias={-0.0006}
      shadow-normalBias={0.012}
    >
      <orthographicCamera attach="shadow-camera" args={[-1.9, 1.9, 1.3, -1.3, 0.5, 7]} />
    </directionalLight>
  );
}

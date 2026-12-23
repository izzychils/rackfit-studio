import { useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useRef } from 'react';
import type { DirectionalLight } from 'three';
import { lightFromRoom } from './room-light';
import { holdBack } from './use-compiled';

interface LightsProps {
  focus: readonly [number, number, number];
  /** The room is lit, and everything in it can be drawn at once. */
  onLit?: () => void;
}

/**
 * One soft room and one key light, balanced so that cloth facing the camera
 * comes out close to its swatch. Stills and live scenes share it.
 */
export function Lights({ focus, onLit }: LightsProps) {
  const get = useThree((s) => s.get);
  const invalidate = useThree((s) => s.invalidate);
  const light = useRef<DirectionalLight>(null);
  // Before any garment is built, so that each is built for this light and only once.
  useLayoutEffect(() => {
    const { gl, scene, camera } = get();
    const release = holdBack(scene);
    const room = lightFromRoom(gl);
    scene.environment = room.standIn;
    scene.environmentIntensity = 0.55;
    // The rail, the hangers and the tags are built in the meantime.
    void Promise.all([room.made, gl.compileAsync(scene, camera)]).then(([texture]) => {
      if (!texture) return;
      scene.environment = texture;
      release();
      onLit?.();
      invalidate();
    });
    return () => {
      release();
      scene.environment = null;
      room.dispose();
    };
  }, [get, invalidate, onLit]);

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
      intensity={1.7}
      color="#fffaf6"
      // Seen only as a soft blur on the wall, so a small map is enough.
      shadow-mapSize={[1024, 576]}
      shadow-radius={5}
      shadow-blurSamples={8}
      shadow-bias={-0.0006}
      shadow-normalBias={0.012}
    >
      <orthographicCamera attach="shadow-camera" args={[-2.8, 2.8, 1.45, -1.5, 0.5, 8]} />
    </directionalLight>
  );
}

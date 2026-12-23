import { PMREMGenerator, type Texture, type WebGLRenderer } from 'three';
import { createStudioRoom } from './studio-room';

const SOFTNESS = 0.03;

export interface RoomLight {
  /** Takes the place of the light while it is made. It is dark, but materials can be built against it. */
  standIn: Texture;
  /** The light itself, or null if it was dropped before it was made. */
  made: Promise<Texture | null>;
  dispose: () => void;
}

/**
 * Turns the studio room into light. That takes shaders which some drivers need
 * a second to build, so they are asked for first, in a run that draws nothing,
 * and the light is made once they are there. The page never waits for them.
 */
export function lightFromRoom(gl: WebGLRenderer): RoomLight {
  const room = createStudioRoom();
  const jobs: Promise<unknown>[] = [];
  const rehearsal = Object.create(gl, {
    render: { value: (...[scene, camera]: Parameters<WebGLRenderer['render']>) => jobs.push(gl.compileAsync(scene, camera)) },
  }) as WebGLRenderer;
  const dry = new PMREMGenerator(rehearsal);
  const standIn = dry.fromScene(room, SOFTNESS);
  const cleanUp = [() => standIn.dispose(), () => dry.dispose()];
  let dropped = false;

  const made = Promise.all(jobs).then(() => {
    if (dropped) return null;
    const generator = new PMREMGenerator(gl);
    const target = generator.fromScene(room, SOFTNESS);
    cleanUp.push(
      () => target.dispose(),
      () => generator.dispose(),
    );
    return target.texture;
  });
  return {
    standIn: standIn.texture,
    made,
    dispose: () => {
      dropped = true;
      cleanUp.forEach((clean) => clean());
    },
  };
}

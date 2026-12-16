import { BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, PlaneGeometry, Scene, SphereGeometry } from 'three';

/**
 * The room garments are lit by: a photographer's studio with one big soft
 * window, two tall strips that draw the edges of a sleeve, and a warm floor.
 * It is only ever seen as light and reflection.
 */
export function createStudioRoom(): Scene {
  const room = new Scene();
  const glow = (hex: string, power: number) => new MeshBasicMaterial({ color: new Color(hex).multiplyScalar(power) });

  const walls = new Mesh(new SphereGeometry(20, 24, 16), glow('#b9b2ba', 0.62));
  walls.material.side = BackSide;
  const floor = new Mesh(new BoxGeometry(40, 0.2, 40), glow('#d9c9bd', 0.42));
  floor.position.y = -7;
  const ceiling = new Mesh(new BoxGeometry(16, 0.2, 10), glow('#ffffff', 3.2));
  ceiling.position.set(0, 11, 1);
  room.add(walls, floor, ceiling);

  const panel = (width: number, height: number, power: number, hex: string, at: [number, number, number]) => {
    const p = new Mesh(new PlaneGeometry(width, height), glow(hex, power));
    p.position.set(...at);
    p.lookAt(0, 0, 0);
    room.add(p);
  };
  panel(11, 12, 5.2, '#fff8f1', [-10, 6, 9]);
  panel(3, 14, 7.5, '#f2f3ff', [13, 2, 2]);
  panel(2.4, 13, 5.5, '#fff3ea', [-13, 1, -5]);
  panel(8, 6, 1.5, '#ffffff', [5, 3, 13]);
  return room;
}

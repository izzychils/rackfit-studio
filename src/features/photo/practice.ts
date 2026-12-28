import type { AvatarProfile } from '@/domain/avatar/profile';
import { FIELD_OF_VIEW } from '@/drawn/types';
import { preparePhoto, type PreparedPhoto } from './prepare';

const WIDTH = 900;
const HEIGHT = 1440;
/** Head to heel as a share of the photo, the same as the camera's outline asks of a person. */
const FILLS = 0.86;

/**
 * A picture of the mannequin at the shopper's own measurements, standing where
 * a person would. With it anybody can see what this room does before they give
 * it a photo of themselves. It is drawn here, so it needs no 3D and no upload.
 */
export async function practicePhoto(profile: AvatarProfile): Promise<PreparedPhoto> {
  const [{ figureModels }, { paintPicture }] = await Promise.all([import('@/drawn/describe'), import('@/drawn/painter')]);
  const tall = profile.heightCm / 100;
  const away = tall / FILLS / 2 / Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
  const { pixels } = await paintPicture({
    width: WIDTH,
    height: HEIGHT,
    scenes: [
      {
        models: figureModels(profile, []),
        view: { x: 0, y: 0, width: WIDTH, height: HEIGHT },
        camera: { x: 0, y: tall / 2, z: away },
        tilt: 0,
        yaw: 0,
        grounded: true,
      },
    ],
  });
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser could not draw the mannequin.');
  const figure = await createImageBitmap(new ImageData(pixels, WIDTH, HEIGHT));
  context.fillStyle = '#e6e2ee';
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.drawImage(figure, 0, 0);
  figure.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
  if (!blob) throw new Error('This browser could not draw the mannequin.');
  return { ...(await preparePhoto(blob)), practice: true };
}

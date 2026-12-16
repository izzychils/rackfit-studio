import { MathUtils, type PerspectiveCamera } from 'three';

/** Space covered by panels and headers, in CSS pixels. */
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** What has to be visible, in metres, around a point on the z = 0 plane. */
export interface Subject {
  x: number;
  y: number;
  width: number;
  height: number;
  /** 0 pins the subject to the top of the free area, 0.5 centres it. */
  align?: number;
}

export interface CameraPose {
  x: number;
  y: number;
  z: number;
}

/** Camera position that fits a subject into the part of the canvas left free. */
export function frame(
  camera: Pick<PerspectiveCamera, 'fov'>,
  size: { width: number; height: number },
  insets: Insets,
  subject: Subject,
): CameraPose {
  const freeWidth = Math.max(80, size.width - insets.left - insets.right);
  const freeHeight = Math.max(80, size.height - insets.top - insets.bottom);
  const metresPerPixel = Math.max(subject.width / freeWidth, subject.height / freeHeight);
  const z = (size.height * metresPerPixel) / 2 / Math.tan(MathUtils.degToRad(camera.fov / 2));
  const slack = freeHeight * metresPerPixel - subject.height;
  const align = subject.align ?? 0.5;
  const screenCentreX = insets.left + freeWidth / 2 - size.width / 2;
  const topPixel = insets.top + (slack * align) / metresPerPixel;
  const subjectCentrePixel = topPixel + subject.height / metresPerPixel / 2;
  return {
    x: subject.x - screenCentreX * metresPerPixel,
    y: subject.y + (subjectCentrePixel - size.height / 2) * metresPerPixel,
    z,
  };
}

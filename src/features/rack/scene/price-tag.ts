import { CanvasTexture, SRGBColorSpace } from 'three';

const WIDTH = 192;
const HEIGHT = 288;

/** Draws a swing tag. Uses the page's own fonts once they have loaded. */
export function drawPriceTag(price: string, note: string, font: string): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  const draw = () => {
    const c = canvas.getContext('2d');
    if (!c) return;
    c.fillStyle = '#f4efe6';
    c.fillRect(0, 0, WIDTH, HEIGHT);
    c.fillStyle = '#1d1824';
    c.beginPath();
    c.arc(WIDTH / 2, 34, 9, 0, Math.PI * 2);
    c.fill();
    c.textAlign = 'center';
    c.font = `600 25px ${font}`;
    c.fillText('RACKFIT', WIDTH / 2, 98);
    c.fillRect(44, 118, WIDTH - 88, 2);
    // "$148" fills the tag. "₦145,000" has to shrink to stay on it.
    c.font = `600 62px ${font}`;
    const fit = Math.min(1, (WIDTH - 28) / c.measureText(price).width);
    c.font = `600 ${Math.floor(62 * fit)}px ${font}`;
    c.fillText(price, WIDTH / 2, 200);
    c.font = `500 19px ${font}`;
    c.fillStyle = '#6a6270';
    c.fillText(note, WIDTH / 2, 246);
    texture.needsUpdate = true;
  };
  draw();
  void document.fonts.ready.then(draw);
  return texture;
}

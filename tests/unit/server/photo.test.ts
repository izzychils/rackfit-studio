import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { sanitizePhoto } from '@/server/photo';
import { photo } from './helpers';

const code = (c: string) => expect.objectContaining({ code: c });

describe('sanitizePhoto', () => {
  it('removes EXIF, including location, and applies the rotation it described', async () => {
    const tagged = await sharp(await photo(800, 600))
      .withExif({ IFD0: { Copyright: 'someone' }, IFD3: { GPSLatitude: '51/1 30/1 0/1', GPSLatitudeRef: 'N' } })
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
    expect((await sharp(tagged).metadata()).exif).toBeDefined();
    const meta = await sharp(await sanitizePhoto(tagged)).metadata();
    expect(meta.exif).toBeUndefined();
    expect([meta.width, meta.height]).toEqual([600, 800]);
  });

  it('shrinks large photos to the provider’s suggested size', async () => {
    const meta = await sharp(await sanitizePhoto(await photo(3000, 4000))).metadata();
    expect([meta.width, meta.height, meta.format]).toEqual([1200, 1600, 'jpeg']);
  });

  it('accepts PNG', async () => {
    expect((await sharp(await sanitizePhoto(await photo(400, 500, 'png'))).metadata()).format).toBe('jpeg');
  });

  it.each([
    ['text with an image name', Buffer.from('<svg onload=alert(1)>'), 'UNSUPPORTED_IMAGE'],
    ['nothing', Buffer.alloc(0), 'UNSUPPORTED_IMAGE'],
    ['a truncated header', Buffer.from([0xff, 0xd8, 0xff, 0xe0]), 'UNSUPPORTED_IMAGE'],
    ['more than 4 MB', Buffer.alloc(4 * 1024 * 1024 + 1), 'IMAGE_TOO_LARGE'],
  ])('refuses %s', async (_name, bytes, expected) => {
    await expect(sanitizePhoto(bytes)).rejects.toEqual(code(expected));
  });

  it('refuses formats the provider does not take, whatever they claim to be', async () => {
    await expect(sanitizePhoto(await photo(600, 600, 'webp'))).rejects.toEqual(code('UNSUPPORTED_IMAGE'));
  });

  it('refuses photos too small to use', async () => {
    await expect(sanitizePhoto(await photo(200, 900))).rejects.toEqual(code('IMAGE_TOO_SMALL'));
  });
});

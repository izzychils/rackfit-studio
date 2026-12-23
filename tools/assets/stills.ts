/**
 * Photographs every colour of every product, and every look in the lookbook.
 * The 2D views use them, and so does the photo provider, which needs one clean
 * picture per garment.
 *
 *   npm run assets:stills               everything
 *   npm run assets:stills -- bomber     only matching variants
 */
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { wardrobe } from '../../src/content/index.ts';
import { LOOKS } from '../../src/content/outfits.ts';
import { toVariantId } from '../../src/domain/catalog/catalog.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const GARMENTS = join(ROOT, 'public/assets/garments');
const LOOKBOOK = join(ROOT, 'public/assets/looks');
const PORT = 3217;
const SIZE = 900;

const filter = process.argv.slice(2);
const wanted = (id: string) => filter.length === 0 || filter.some((f) => id.includes(f));

interface Shot {
  id: string;
  query: string;
  folder: string;
  width: number;
  height: number;
}
const shots: Shot[] = [
  ...wardrobe.products
    .flatMap((p) => p.colorways.map((c) => toVariantId(p.id, c.id)))
    .map((id) => ({ id, query: `variant=${id}`, folder: GARMENTS, width: SIZE, height: SIZE })),
  ...LOOKS.map(({ id }) => ({ id, query: `look=${id}`, folder: LOOKBOOK, width: 720, height: 1080 })),
].filter(({ id }) => wanted(id));

await mkdir(GARMENTS, { recursive: true });
await mkdir(LOOKBOOK, { recursive: true });
// A separate build directory lets this run beside an open dev server.
const server = spawn(process.execPath, [join(ROOT, 'node_modules/next/dist/bin/next'), 'dev', '-p', String(PORT)], {
  cwd: ROOT,
  env: { ...process.env, RACKFIT_STILLS: '1', NEXT_DIST_DIR: '.next/stills' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
await new Promise<void>((ready, fail) => {
  server.stdout.on('data', (chunk: Buffer) => chunk.toString().includes('Ready') && ready());
  server.on('exit', () => fail(new Error('The dev server stopped before it was ready')));
});

const browser = await chromium.launch({
  channel: 'chromium',
  args: [...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--enable-gpu', '--ignore-gpu-blocklist'],
});
try {
  const page = await browser.newPage({ viewport: { width: SIZE / 2, height: SIZE / 2 }, deviceScaleFactor: 2 });
  page.on('pageerror', (error) => console.error(error.message));
  for (const [i, { id, query, folder, width, height }] of shots.entries()) {
    await page.setViewportSize({ width: width / 2, height: height / 2 });
    await page.goto(`http://localhost:${PORT}/stills?${query}`);
    await page.waitForFunction(() => document.title === 'ready', null, { timeout: 120_000 });
    // The dev tools badge is part of the page in development.
    await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' });
    const raw = await page.screenshot({ omitBackground: true });
    const png = await sharp(raw).png({ palette: true, quality: 92, effort: 8 }).toBuffer();
    await writeFile(join(folder, `${id}.png`), png);
    console.log(`[${i + 1}/${shots.length}] ${id}: ${(png.byteLength / 1024).toFixed(0)} kB`);
  }
} finally {
  await browser.close();
  server.kill();
}

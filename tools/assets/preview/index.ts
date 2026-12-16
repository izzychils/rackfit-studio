/**
 * Renders GLBs headlessly so geometry can be reviewed without opening the app.
 *   node tools/assets/preview/index.ts out.png "a.glb,b.glb;c.glb" [yaws] [morph=value,...] [#hex]
 * Files joined by a comma share a picture. ZOOM="centreY,halfHeight" moves in.
 */
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const [out, files, yaws = '0,90,180', morphs = '', hex = '#a993d6'] = process.argv.slice(2);
if (!out || !files) throw new Error('usage: preview <out.png> <a.glb,b.glb;c.glb> [yaws] [morph=value,...] [#hex]');
const root = resolve(import.meta.dirname, '../../..');
const job = {
  groups: files.split(';').map((g) => g.split(',').map((f) => '/' + f.replaceAll('\\', '/'))),
  angles: yaws.split(',').map(Number),
  morphs: Object.fromEntries(
    morphs
      .split(',')
      .filter(Boolean)
      .map((m) => m.split('='))
      .map(([name, value]) => [name, Number(value)]),
  ),
  hex,
  zoom: process.env['ZOOM']?.split(',').map(Number),
  width: 460,
  height: 900,
};
const map = {
  imports: { three: '/node_modules/three/build/three.module.js', 'three/addons/': '/node_modules/three/examples/jsm/' },
};
const html = `<!doctype html><body style="margin:0"><script type="importmap">${JSON.stringify(map)}</script>
<script>window.job = ${JSON.stringify(job)}</script><script type="module" src="/tools/assets/preview/page.js"></script>`;

const types: Record<string, string> = { '.js': 'text/javascript', '.glb': 'model/gltf-binary' };
const server = createServer((request, response) => {
  const path = (request.url ?? '/').split('?')[0]!;
  if (path === '/') return void response.setHeader('content-type', 'text/html').end(html);
  readFile(join(root, path)).then(
    (file) => response.setHeader('content-type', types[extname(path)] ?? 'application/octet-stream').end(file),
    () => response.writeHead(404).end(),
  );
}).listen(0);
const { port } = server.address() as { port: number };
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({
  viewport: { width: job.width * job.groups.length * job.angles.length, height: job.height },
});
page.on('console', (m) => m.type() === 'error' && console.error(m.text()));
page.on('pageerror', (e) => console.error(e.message));
await page.goto(`http://localhost:${port}/`);
await page.waitForFunction(() => document.title === 'done', null, { timeout: 120_000 });
await page.screenshot({ path: out });
await browser.close();
server.close();

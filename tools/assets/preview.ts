/**
 * Renders GLBs headlessly so geometry can be reviewed without opening the app.
 *   node tools/assets/preview.ts out.png a.glb,b.glb [yawDegrees,...] [morph=value,...] [#hex]
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const [out, files, yaws = '0,90,180', morphs = '', hex = '#a993d6'] = process.argv.slice(2);
if (!out || !files) throw new Error('usage: preview.ts <out.png> <a.glb,b.glb> [yaws] [morph=value,...] [#hex]');
const root = resolve(import.meta.dirname, '../..');
const groups = files.split(';').map((g) => g.split(',').map((f) => '/' + f.replaceAll('\\', '/')));
const angles = yaws.split(',').map(Number);
const cols = groups.length * angles.length;
const w = 460;
const h = 900;

const html = `<!doctype html><body style="margin:0;background:#d9d6dc"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(${w * cols}, ${h}); r.toneMapping = THREE.ACESFilmicToneMapping; r.setScissorTest(true); r.shadowMap.enabled = true;
document.body.append(r.domElement);
const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const morphs = ${JSON.stringify(
  Object.fromEntries(
    morphs
      .split(',')
      .filter(Boolean)
      .map((m) => [m.split('=')[0], Number(m.split('=')[1])]),
  ),
)};
let col = 0;
const zoom = ${JSON.stringify(process.env['ZOOM'] ?? '')};
for (const files of ${JSON.stringify(groups)}) {
  const scene = new THREE.Scene(); scene.environment = env; scene.environmentIntensity = 0.55; scene.background = new THREE.Color('#d9d6dc');
  const key = new THREE.DirectionalLight('#fff', 2.4); key.position.set(-1.6, 2.6, 2.2); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.004; Object.assign(key.shadow.camera, { left: -1.2, right: 1.2, top: 1.6, bottom: -1.2 }); scene.add(key);
  const turn = new THREE.Group(); scene.add(turn);
  for (const f of files) {
    const g = (await loader.loadAsync(f)).scene;
    g.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true;
      const isBody = o.material.name === 'body';
      o.material = new THREE.MeshStandardMaterial({ side: 2, roughness: isBody ? 0.6 : 0.8, vertexColors: !isBody && !!o.geometry.attributes.color, color: isBody ? '#c9b7a8' : /rib|trim|lining/.test(o.material.name) ? new THREE.Color('${hex}').multiplyScalar(0.72) : /metal|zip/.test(o.material.name) ? '#8a8a90' : '${hex}' });
      for (const [k, v] of Object.entries(morphs)) if (o.morphTargetDictionary && k in o.morphTargetDictionary) o.morphTargetInfluences[o.morphTargetDictionary[k]] = v; });
    turn.add(g);
  }
  const box = new THREE.Box3().setFromObject(turn); const c = box.getCenter(new THREE.Vector3()); const s = box.getSize(new THREE.Vector3());
  let half = Math.max(s.y / 2, (Math.max(s.x, s.z) / 2) * ${h / w}) * 1.06;
  if (zoom) { const [cy, hh] = zoom.split(',').map(Number); c.y = cy; half = hh; }
  const cam = new THREE.PerspectiveCamera(24, ${w / h}, 0.05, 30); cam.position.set(0, c.y, half / Math.tan(Math.PI * 12 / 180) + Math.max(s.x, s.z) / 2); cam.lookAt(0, c.y, 0);
  for (const a of ${JSON.stringify(angles)}) { turn.rotation.y = a * Math.PI / 180; r.setViewport(col * ${w}, 0, ${w}, ${h}); r.setScissor(col * ${w}, 0, ${w}, ${h}); r.render(scene, cam); col++; }
}
document.title = 'done';
</script>`;

const types: Record<string, string> = { '.js': 'text/javascript', '.glb': 'model/gltf-binary' };
const server = createServer(async (req, res) => {
  const path = (req.url ?? '/').split('?')[0]!;
  if (path === '/') return void res.setHeader('content-type', 'text/html').end(html);
  try {
    const file = await readFile(join(root, path));
    res.setHeader('content-type', types[extname(path)] ?? 'application/octet-stream').end(file);
  } catch {
    res.writeHead(404).end();
  }
}).listen(0);
const port = (server.address() as { port: number }).port;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: w * cols, height: h } });
page.on('console', (m) => m.type() === 'error' && console.error(m.text()));
page.on('pageerror', (e) => console.error(e.message));
await page.goto(`http://localhost:${port}/`);
await page.waitForFunction(() => document.title === 'done', null, { timeout: 120_000 });
await page.screenshot({ path: out });
await browser.close();
server.close();

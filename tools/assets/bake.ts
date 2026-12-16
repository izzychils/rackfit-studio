/**
 * Bakes every 3D asset from the catalogue's own measurements.
 *
 *   npm run assets:bake                 everything
 *   npm run assets:bake -- halo-bomber  only matching products (and "avatar")
 *   npm run assets:bake -- --display    only the rail and shelf versions
 *
 * Output goes to public/assets/3d with content-hashed names, and the manifest
 * the app reads goes to src/content/asset-manifest.json. Draping is CPU-bound,
 * so each job runs in its own process.
 */
import { fork } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { catalog } from '../../src/content/index.ts';
import type { AssetManifest, FittedAsset } from '../../src/domain/catalog/assets.ts';
import { PRESET_IDS, type PresetId } from '../../src/domain/avatar/profile.ts';
import { buildAvatar } from './lib/avatar-mesh.ts';
import { buildBeanie } from './lib/beanie.ts';
import { makeBody, restDims } from './lib/body.ts';
import { writeGlb } from './lib/glb.ts';
import { buildShoe } from './lib/shoe.ts';
import type { Parts } from './lib/skin.ts';
import { fitTop, hangTop } from './lib/top.ts';
import { fitTrousers, hangTrousers } from './lib/trousers.ts';
import { shoeStyles, topStyles, trouserStyles } from './styles.ts';

type Job =
  | { kind: 'avatar'; preset: PresetId }
  | { kind: 'display'; productId: string }
  | { kind: 'fitted'; productId: string; sizeId: string; preset: PresetId };

/**
 * Fails the bake if a piece is not where the app expects to find it. Cloth that
 * slipped off its hanger still looks fine on its own, so check the position.
 */
function assertPlaced(name: string, parts: Parts, top: number, bottom: number): void {
  let min = Infinity;
  let max = -Infinity;
  for (const { position } of parts.values())
    for (let i = 1; i < position.length; i += 3) {
      min = Math.min(min, position[i]!);
      max = Math.max(max, position[i]!);
    }
  const tolerance = 0.12;
  if (Math.abs(max - top) > tolerance || Math.abs(min - bottom) > tolerance) {
    throw new Error(
      `${name} spans ${min.toFixed(2)} to ${max.toFixed(2)} m, expected about ${bottom.toFixed(2)} to ${top.toFixed(2)}`,
    );
  }
}

interface Result {
  path: string;
  bytes: number;
  limits?: FittedAsset['limits'];
  clipMm?: number;
}

const ROOT = resolve(import.meta.dirname, '../..');
const PUBLIC = join(ROOT, 'public');
const OUT = join(PUBLIC, 'assets/3d');
const MANIFEST = join(ROOT, 'src/content/asset-manifest.json');
/**
 * Penetration the renderer can hide: covered skin is drawn in by 17 mm and
 * loses depth ties by another 11. Anything deeper fails the bake.
 */
const MAX_CLIP_MM = 18;

function jobName(job: Job): string {
  if (job.kind === 'avatar') return `avatar.${job.preset}`;
  return job.kind === 'display' ? `${job.productId}.display` : `${job.productId}.${job.sizeId}.${job.preset}`;
}

async function save(name: string, parts: Parts, extras: Record<string, unknown> = {}): Promise<Result> {
  return saveFile(name, (path) =>
    writeGlb(
      path,
      [...parts].map(([n, mesh]) => ({ name: n, mesh })),
      [],
      extras,
    ),
  );
}

function saveHung(name: string, parts: Parts, bottom: number): Promise<Result> {
  assertPlaced(name, parts, 0.03, bottom);
  return save(name, parts);
}

async function saveFile(name: string, write: (path: string) => Promise<number>): Promise<Result> {
  const temporary = join(OUT, `${name}.tmp.glb`);
  const bytes = await write(temporary);
  const hash = createHash('sha256')
    .update(await readFile(temporary))
    .digest('hex')
    .slice(0, 10);
  const file = `${name}.${hash}.glb`;
  await rename(temporary, join(OUT, file));
  return { path: `/assets/3d/${file}`, bytes };
}

async function run(job: Job): Promise<Result | null> {
  const name = jobName(job);
  if (job.kind === 'avatar') {
    const { mesh, anchors } = await buildAvatar(job.preset);
    return saveFile(name, (path) => writeGlb(path, [{ name: 'body', mesh }], anchors, { preset: job.preset }));
  }
  const product = catalog.find(job.productId);
  if (!product) throw new Error(`Unknown product ${job.productId}`);
  const style = <T>(styles: Record<string, T>): T => {
    const s = styles[product.id];
    if (!s) throw new Error(`No construction details for ${product.id} in tools/assets/styles.ts`);
    return s;
  };

  if (job.kind === 'display') {
    const size = product.sizes.find((s) => s.id === product.defaultSizeId)!;
    switch (product.asset.kind) {
      case 'top':
        return saveHung(name, hangTop(size.garment, style(topStyles)), -size.garment.length! / 100);
      case 'trousers':
        return saveHung(
          name,
          hangTrousers(size.garment, style(trouserStyles)),
          -(size.garment.inseam! + size.garment.rise!) / 100,
        );
      case 'shoe':
        return save(name, buildShoe(style(shoeStyles)));
      case 'headwear':
        return save(name, buildBeanie(makeBody('man', restDims('man'))));
    }
  }
  const size = product.sizes.find((s) => s.id === job.sizeId)!;
  const fitted =
    product.asset.kind === 'top'
      ? fitTop(job.preset, size.garment, style(topStyles))
      : fitTrousers(job.preset, size.garment, style(trouserStyles));
  if (!fitted) return null;
  const sk = makeBody(job.preset, restDims(job.preset)).skeleton.y;
  const top = product.asset.kind === 'top' ? sk.neck + 0.06 : sk.crotch + size.garment.rise! / 100;
  const drop =
    product.asset.kind === 'top' ? size.garment.length! / 100 + 0.04 : (size.garment.inseam! + size.garment.rise!) / 100;
  assertPlaced(name, fitted.parts, top, Math.max(0, top - drop));
  if (fitted.clipMm > MAX_CLIP_MM) throw new Error(`${name} clips ${fitted.clipMm.toFixed(1)} mm into the body`);
  const saved = await save(name, fitted.parts, { product: product.id, size: size.id, preset: job.preset });
  return { ...saved, limits: fitted.limits, clipMm: Math.round(fitted.clipMm * 10) / 10 };
}

function plan(args: string[]): Job[] {
  const displayOnly = args.includes('--display');
  const filter = args.filter((a) => !a.startsWith('--'));
  const wanted = (id: string) => filter.length === 0 || filter.some((f) => id.includes(f));
  const jobs: Job[] = wanted('avatar') && !displayOnly ? PRESET_IDS.map((preset) => ({ kind: 'avatar', preset })) : [];
  for (const p of catalog.products) {
    if (!wanted(p.id)) continue;
    for (const sizeId of displayOnly ? [] : p.asset.fittedSizeIds)
      for (const preset of PRESET_IDS) jobs.push({ kind: 'fitted', productId: p.id, sizeId, preset });
    jobs.push({ kind: 'display', productId: p.id });
  }
  return jobs;
}

function runInChild(job: Job): Promise<Result | null> {
  return new Promise((done, fail) => {
    const child = fork(import.meta.filename, [], {
      env: { ...process.env, BAKE_JOB: JSON.stringify(job) },
      stdio: ['ignore', 'ignore', 'inherit', 'ipc'],
    });
    let result: Result | null | undefined;
    child.on('message', (m) => (result = (m as { result: Result | null }).result));
    child.on('exit', (code) => (code === 0 && result !== undefined ? done(result) : fail(new Error(`${jobName(job)} failed`))));
  });
}

async function readManifest(): Promise<AssetManifest> {
  try {
    return JSON.parse(await readFile(MANIFEST, 'utf8')) as AssetManifest;
  } catch {
    return { avatars: {}, products: {} };
  }
}

function record(manifest: AssetManifest, job: Job, result: Result | null): void {
  if (job.kind === 'avatar') {
    manifest.avatars[job.preset] = { path: result!.path, bytes: result!.bytes };
    return;
  }
  const entry = (manifest.products[job.productId] ??= { fitted: {} });
  if (job.kind === 'display') {
    entry.display = { path: result!.path, bytes: result!.bytes };
    return;
  }
  const bySize = (entry.fitted[job.preset] ??= {});
  if (result) bySize[job.sizeId] = { path: result.path, bytes: result.bytes, limits: result.limits! };
  else delete bySize[job.sizeId];
}

/** Writes beside the real file and swaps it in, so it is never half written. */
async function writeManifest(manifest: AssetManifest): Promise<void> {
  const temporary = `${MANIFEST}.${randomUUID()}.tmp`;
  await writeFile(temporary, `${JSON.stringify(sortKeys(manifest), null, 2)}\n`);
  await rename(temporary, MANIFEST);
}

async function main(): Promise<void> {
  const jobs = plan(process.argv.slice(2));
  await mkdir(OUT, { recursive: true });
  const manifest = await readManifest();
  const started = Date.now();
  let finished = 0;
  const failures: string[] = [];
  const queue = [...jobs];

  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const name = jobName(job);
      try {
        const result = await runInChild(job);
        finished++;
        const note = result
          ? `${(result.bytes / 1024).toFixed(0)} kB${result.clipMm ? `, clip ${result.clipMm} mm` : ''}`
          : 'size cannot go around this body';
        console.log(`[${finished}/${jobs.length}] ${name}: ${note}`);
        record(manifest, job, result);
        // Saved as it goes, so an interrupted bake keeps what it finished.
        await writeManifest(manifest);
      } catch (error) {
        failures.push((error as Error).message);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 1) }, worker));

  // Products that left the catalogue leave the manifest too.
  for (const id of Object.keys(manifest.products)) if (!catalog.find(id)) delete manifest.products[id];
  await writeManifest(manifest);

  const kept = new Set(JSON.stringify(manifest).match(/[\w.-]+\.glb/g));
  let total = 0;
  for (const file of await readdir(OUT)) {
    if (kept.has(file)) total += (await stat(join(OUT, file))).size;
    else await rm(join(OUT, file));
  }
  console.log(`${kept.size} files, ${(total / 1024 / 1024).toFixed(1)} MB, ${((Date.now() - started) / 60000).toFixed(1)} min`);
  if (failures.length > 0) {
    console.error(`Failed:\n  ${failures.join('\n  ')}`);
    process.exitCode = 1;
  }
}

/** Stable key order, so a re-bake only shows real changes in review. */
function sortKeys<T>(value: T): T {
  if (Array.isArray(value) || typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => [k, sortKeys(v)]),
  ) as T;
}

const childJob = process.env['BAKE_JOB'];
if (childJob && process.send) {
  const result = await run(JSON.parse(childJob) as Job);
  process.send({ result });
} else await main();

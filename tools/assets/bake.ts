/**
 * Bakes every 3D asset from the catalogue's own measurements.
 *
 *   npm run assets:bake                 everything
 *   npm run assets:bake -- halo-bomber  only matching names, e.g. anchor-tee.xl or avatar
 *   npm run assets:bake -- --display    only the rail and shelf versions
 *   npm run assets:bake -- --fitted     only the versions worn by a mannequin
 *   npm run assets:bake -- --missing    only what has no file yet, e.g. after stopping halfway
 *   npm run assets:bake -- --jobs=2     fewer at once, on a busy computer
 *
 * Output goes to public/assets/3d with content-hashed names, and the manifest
 * the app reads goes to src/content/asset-manifest.json. Draping is CPU-bound,
 * so it is shared out between processes, each keeping its mannequins for the next job.
 */
import { fork, type ChildProcess } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { wardrobe } from '../../src/content/index.ts';
import type { AssetManifest, FittedAsset } from '../../src/domain/catalog/assets.ts';
import { PRESET_IDS, type PresetId } from '../../src/domain/avatar/profile.ts';
import { buildAvatar } from './body/avatar-mesh.ts';
import { mannequin } from './body/mannequin.ts';
import { writeGlb } from './core/glb.ts';
import { buildShoe } from './footwear/index.ts';
import type { Fitted } from './garments/fitted.ts';
import { fitSkirt, hangSkirt } from './garments/skirt/index.ts';
import { fitTop, hangTop } from './garments/top/index.ts';
import { fitTrousers, hangTrousers } from './garments/trousers/index.ts';
import { accessoryBuilders } from './styles/accessories.ts';
import { skirtStyles, trouserStyles } from './styles/bottoms.ts';
import { shoeStyles } from './styles/shoes.ts';
import { topStyles } from './styles/tops.ts';
import type { Parts } from './surface/geo.ts';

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
  const tolerance = 0.14;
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
 * Penetration the renderer can hide: covered skin is drawn in by 13 mm and
 * loses depth ties by another 11. Anything deeper fails the bake.
 */
const MAX_CLIP_MM = 14;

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

async function run(job: Job): Promise<Result> {
  const name = jobName(job);
  if (job.kind === 'avatar') {
    const { mesh, anchors } = await buildAvatar(job.preset);
    return saveFile(name, (path) => writeGlb(path, [{ name: 'body', mesh }], anchors, { preset: job.preset }));
  }
  const product = wardrobe.find(job.productId);
  if (!product) throw new Error(`Unknown product ${job.productId}`);
  const style = <T>(styles: Record<string, T>): T => {
    const s = styles[product.id];
    if (!s) throw new Error(`No construction details for ${product.id} in tools/assets/styles`);
    return s;
  };
  const { kind } = product.asset;

  if (job.kind === 'display') {
    const { garment } = product.sizes.find((s) => s.id === product.defaultSizeId)!;
    switch (kind) {
      case 'top':
        return saveHung(name, hangTop(garment, style(topStyles)), -garment.length! / 100);
      case 'trousers':
        return saveHung(name, hangTrousers(garment, style(trouserStyles)), -(garment.inseam! + garment.rise!) / 100);
      case 'skirt':
        return saveHung(name, hangSkirt(garment, style(skirtStyles)), -garment.length! / 100);
      case 'shoe':
        return save(name, buildShoe(style(shoeStyles)));
      case 'headwear':
      case 'eyewear':
      case 'bag':
        return save(name, style(accessoryBuilders)(mannequin('man')));
    }
  }
  const { garment, id: sizeId } = product.sizes.find((s) => s.id === job.sizeId)!;
  const marks = mannequin(job.preset).skeleton.y;
  let fitted: Fitted;
  let top: number;
  let drop: number;
  if (kind === 'top') {
    fitted = fitTop(job.preset, garment, style(topStyles));
    [top, drop] = [marks.neck + 0.06, garment.length! / 100 + 0.04];
  } else if (kind === 'skirt') {
    fitted = fitSkirt(job.preset, garment, style(skirtStyles));
    [top, drop] = [marks.waist - 0.02, garment.length! / 100];
  } else {
    fitted = fitTrousers(job.preset, garment, style(trouserStyles));
    [top, drop] = [marks.crotch + garment.rise! / 100, (garment.inseam! + garment.rise!) / 100];
  }
  assertPlaced(name, fitted.parts, top, Math.max(0, top - drop));
  if (fitted.clipMm > MAX_CLIP_MM) throw new Error(`${name} clips ${fitted.clipMm.toFixed(1)} mm into the body`);
  const saved = await save(name, fitted.parts, { product: product.id, size: sizeId, preset: job.preset });
  return { ...saved, limits: fitted.limits, clipMm: Math.round(fitted.clipMm * 10) / 10 };
}

function plan(args: string[], manifest: AssetManifest): Job[] {
  const has = (flag: string) => args.includes(flag);
  const filter = args.filter((a) => !a.startsWith('--'));
  const jobs: Job[] = PRESET_IDS.map((preset) => ({ kind: 'avatar', preset }));
  // One mannequin at a time, so the next garment finds it already built.
  for (const preset of PRESET_IDS)
    for (const { id: productId, asset } of wardrobe.products)
      for (const sizeId of asset.fittedSizeIds) jobs.push({ kind: 'fitted', productId, sizeId, preset });
  for (const { id: productId } of wardrobe.products) jobs.push({ kind: 'display', productId });
  return jobs.filter(
    (job) =>
      (filter.length === 0 || filter.some((f) => jobName(job).includes(f))) &&
      (!has('--display') || job.kind === 'display') &&
      (!has('--fitted') || job.kind === 'fitted') &&
      (!has('--missing') || !recorded(manifest, job)),
  );
}

function recorded(manifest: AssetManifest, job: Job): boolean {
  if (job.kind === 'avatar') return manifest.avatars[job.preset] !== undefined;
  const entry = manifest.products[job.productId];
  return (job.kind === 'display' ? entry?.display : entry?.fitted[job.preset]?.[job.sizeId]) !== undefined;
}

type Reply = { result: Result } | { error: string };

/** A process that takes one job after another. */
class Helper {
  #child: ChildProcess | undefined;

  do(job: Job): Promise<Result> {
    const child = (this.#child ??= fork(import.meta.filename, ['--helper'], { stdio: ['ignore', 'ignore', 'inherit', 'ipc'] }));
    return new Promise((done, fail) => {
      const finish = (settle: () => void) => {
        child.off('message', onReply);
        child.off('exit', onExit);
        settle();
      };
      const onReply = (reply: unknown) => {
        const r = reply as Reply;
        finish(() => ('result' in r ? done(r.result) : fail(new Error(`${jobName(job)}: ${r.error}`))));
      };
      const onExit = () => {
        this.#child = undefined;
        finish(() => fail(new Error(`${jobName(job)}: its process ended`)));
      };
      child.on('message', onReply);
      child.on('exit', onExit);
      child.send(job);
    });
  }

  stop(): void {
    this.#child?.disconnect();
  }
}

async function readManifest(): Promise<AssetManifest> {
  try {
    return JSON.parse(await readFile(MANIFEST, 'utf8')) as AssetManifest;
  } catch {
    return { avatars: {}, products: {} };
  }
}

function record(manifest: AssetManifest, job: Job, { path, bytes, limits }: Result): void {
  if (job.kind === 'avatar') {
    manifest.avatars[job.preset] = { path, bytes };
    return;
  }
  const entry = (manifest.products[job.productId] ??= { fitted: {} });
  if (job.kind === 'display') {
    entry.display = { path, bytes };
    return;
  }
  (entry.fitted[job.preset] ??= {})[job.sizeId] = { path, bytes, limits: limits! };
}

let writing: Promise<void> = Promise.resolve();

/**
 * Writes beside the real file and swaps it in, so it is never half written.
 * Writes queue up, and a swap is retried: on Windows an editor or a formatter
 * that happens to be reading the file blocks it for a moment.
 */
function writeManifest(manifest: AssetManifest): Promise<void> {
  const text = `${JSON.stringify(sortKeys(manifest), null, 2)}\n`;
  const swap = async () => {
    const temporary = `${MANIFEST}.${randomUUID()}.tmp`;
    await writeFile(temporary, text);
    for (let attempt = 1; ; attempt++)
      try {
        return await rename(temporary, MANIFEST);
      } catch (error) {
        if (attempt === 8) throw error;
        await new Promise((done) => setTimeout(done, 120 * attempt));
      }
  };
  writing = writing.then(swap, swap);
  return writing;
}

async function main(): Promise<void> {
  await mkdir(OUT, { recursive: true });
  const manifest = await readManifest();
  const jobs = plan(process.argv.slice(2), manifest);
  const started = Date.now();
  let finished = 0;
  const failures: string[] = [];
  const queue = [...jobs];

  const worker = async () => {
    const helper = new Helper();
    for (let job = queue.shift(); job; job = queue.shift()) {
      const name = jobName(job);
      try {
        const result = await helper.do(job);
        finished++;
        const note = `${(result.bytes / 1024).toFixed(0)} kB${result.clipMm ? `, clip ${result.clipMm} mm` : ''}`;
        console.log(`[${finished}/${jobs.length}] ${name}: ${note}`);
        record(manifest, job, result);
        // Saved as it goes, so an interrupted bake keeps what it finished.
        await writeManifest(manifest);
      } catch (error) {
        failures.push((error as Error).message);
      }
    }
    helper.stop();
  };
  const asked = Number(process.argv.find((a) => a.startsWith('--jobs='))?.slice(7));
  await Promise.all(Array.from({ length: asked || Math.max(1, availableParallelism() - 1) }, worker));

  // Products that left the catalogue leave the manifest too.
  for (const id of Object.keys(manifest.products)) if (!wardrobe.find(id)) delete manifest.products[id];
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

if (process.argv.includes('--helper'))
  process.on('message', (job) => {
    run(job as Job).then(
      (result) => process.send!({ result } satisfies Reply),
      (error: unknown) => process.send!({ error: error instanceof Error ? error.message : String(error) } satisfies Reply),
    );
  });
else await main();

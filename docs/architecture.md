# Architecture

One catalogue feeds three engines that do not know about each other: Clothsy for photos, a 3D renderer for the avatar, and a fit engine for the numbers.

```
src/
  domain/     Rules with no framework: catalogue, body profile, fit, try-on contract
  content/    The products, and the manifest of baked 3D files
  server/     Sessions, quotas, storage, photo cleaning, the Clothsy client
  features/   The interface: studio, rack, product, fitting, photo, three
  app/        Pages and API routes. Thin: they parse, call, and respond
tools/assets/ Offline garment and avatar generator
tests/        unit/ for rules and the server, e2e/ for journeys
```

ESLint enforces the directions: `domain` imports nothing from the app or a framework, `features` cannot import `server`, and `server` cannot import `features`.

## One selection

`features/studio/store.ts` holds the piece, colour and size once. The rack, photo room and avatar read it, so nothing is chosen twice. The address bar mirrors it, which makes a look shareable and the back button work. Body measurements are never put in the URL.

## Photo try-on

```
browser                    RackFit server                         Clothsy
photo resized, ─ POST ──▶  origin, consent, session, quota
metadata removed           decode, rotate, strip, re-encode ───▶  POST /images
                           garment image from the catalogue ───▶  POST /tryons (Idempotency-Key)
poll every 2.5 s ─ GET ─▶  owner check, at most one check  ────▶  GET /tryons/{id}
                           every 2 s per job
image ─────────── GET ──▶  owner check, stream unchanged  ─────▶  result URL
```

Decisions worth knowing:

- **One click, one credit.** The browser makes a key per attempt and the server claims it atomically, so repeats return the same job. A retry after a dropped request reuses the key. A retry after a failed generation uses a new one, because the old key is spent.
- **Results are filed by colour.** Each attempt is stored under the exact variant it was started for. A slow lilac result cannot appear under ink.
- **The photo is not stored.** It is held in memory for the length of one request. Only a small job record is kept, for 23 hours.
- **The browser never sees Clothsy.** No key, job id or result URL is sent to it. Results are streamed through an owner-checked route, which is also what lets "Remove my photo and results" cut access off.
- **Nobody is stuck waiting.** Try-ons live outside the photo room, so the rack and avatar stay usable while one runs.
- **Limits count starts, and failures are refunded.** There is a limit per session, per network address, per day for the site, and per minute to stay under Clothsy's 12.

Providers implement `server/providers/types.ts`. Storage implements `server/store/types.ts`. `server/container.ts` is the only file that picks between them.

## Fit

`domain/fit/engine.ts` is pure. For each point of measure it takes garment minus body, full circumference to full circumference, and compares that with the range _this product_ was designed for. There is no global ease table.

It declines to answer rather than guess:

- A missing critical measurement means no overall label.
- A size is suggested only when the shopper typed every critical measurement. Presets and sliders describe the avatar, and the wording says so.
- A size that was never draped over a body that large shows "Preview unavailable". Geometry is not stretched to fit.

## 3D

There is one canvas and it draws only while something moves. `rack/motion.ts` is the rail and hanger physics with no three.js in it, so it can be tested by stepping it.

The avatar room draws each size in its own half of the screen with an identical camera. Two figures in one perspective view would be seen from slightly different angles, and the difference in shape has to come from the garment alone.

If a device stays below 22 frames a second while things move, the stage gives up resolution, then shadows, then offers the list view. Choosing 3D after that is respected.

## Adding to it

| To add                 | Touch                                                                       |
| ---------------------- | --------------------------------------------------------------------------- |
| A garment              | `content/`, `tools/assets/styles.ts`, then bake                             |
| A kind of garment      | `assetKind` in `domain/catalog/schema.ts`, a builder in `tools/assets/lib/` |
| Another try-on service | A `TryOnProvider`, and one line in `container.ts`                           |
| A live overlay         | A new `mode`, so products opt in one at a time                              |
| A real product feed    | Replace `content/index.ts`. The schema check stays                          |

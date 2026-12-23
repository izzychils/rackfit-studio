# Architecture

One catalogue feeds three engines that do not know about each other: Clothsy for photos, a 3D renderer for the avatar, and a fit engine for the numbers.

```
src/
  app/          Pages and API routes. Thin: they parse, call, and respond
                (site) has the header and footer, (auth) does not, studio is full screen,
                admin is the dashboard, api/v1 answers when no API is connected
  components/
    ui/         Buttons, inputs, search bar, chips, cards. One folder each, no app code
    layout/     Header, footer, page sections
    motion/     Scroll reveals and headlines, on anime.js
    stage/      A 3D stage that shows a picture until it is ready
    product/    The product card, grid and price
  features/     One folder per thing people do: studio, rack, fitting, wardrobe, photo,
                shop, looks, designer, saved, auth, landing, admin
  three/        Everything 3D: fabrics, shaders, materials, garments, figures, stages
  domain/       Rules with no framework: catalogue, search, outfits, body, fit, try-on
  content/      The products and looks, and the manifest of baked 3D files
  server/       Sessions, quotas, storage, photo cleaning, the Clothsy client
  hooks/ lib/   Small shared tools: storage, maths, class names, media queries
  config/       Site name and navigation
  styles/       Design tokens and base styles
tools/assets/   Offline generator: body, cloth, garments, footwear, accessories
tests/          unit/ for rules and the server, e2e/ for journeys, connected/ for journeys
                with an API, stand-in/ for the API those use
```

ESLint enforces the directions: `domain` imports nothing from the app or a framework, `features` cannot import `server`, `server` cannot import `features`, and `components/ui`, `lib` and `hooks` cannot import any app code. It also fails any file over 500 lines.

## Style

Colours, sizes and radii live in `styles/tokens.css`. The interface is drawn with borders, never outlines. Keyboard focus changes a control's border and fill. A transparent outline is kept for Windows high-contrast mode, which replaces every other colour on the page.

## One selection

`features/studio/store.ts` holds the piece, colour and size once. The rack, photo room and avatar read it, so nothing is chosen twice. The address bar mirrors it, which makes a look shareable and the back button work. Body measurements are never put in the URL.

## The RackFit API

`RACKFIT_API_ORIGIN` connects this site to the Python API. It is read while building.

- **The browser only talks to this site.** `next.config.ts` passes everything under `/api/v1` on to the API, so its session cookie belongs to this site and there is no CORS to set up. Without an API, the routes in `app/api/v1` answer the same addresses in the same shape.
- **`domain/try-on/wire.ts` is the only place that knows the API's spelling.** Everything past it uses the app's own types.
- **The API decides what is for sale, at what price and in which colours.** `domain/catalog/feed.ts` lays its product list over the pieces this site can draw. A piece the API does not list, or hides, leaves the shop. A product this site has no 3D shape for is sold with pictures only.
- **A slow or broken API does not take the shop down.** The list is kept for a minute. After a failure the built-in pieces are shown, and the API is left alone for 30 seconds.
- **The dashboard at `/admin`** talks to `/api/v1/admin`. Its tokens stay in the browser tab, or on the computer if the admin asks for that. After a change it calls `/api/catalogue/refresh`, so the shop is up to date on the next visit.

`npm run api:stand-in` runs a small API that follows the two API guides and keeps everything in memory. It is for tests and for trying the dashboard. It listens on this computer only.

## Sign-in

`features/auth/types.ts` defines `AuthClient`, which is everything the app asks of sign-in. `demo-client.ts` is a stand-in that accepts anyone and keeps only a name and email in the browser. To connect a real service, write another `AuthClient` and choose it in `client.ts`. No page changes. Nothing is protected by the demo, so do not put anything private behind it. The dashboard does not use it: its sign-in is the API's own.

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
- A size that is too small for the body is still drawn, so there is always something to see. Past the point where the real cloth runs out it is pulled over the body, and the stage says "shown stretched" and names where. The numbers beside it do not change.

## 3D

Each page has at most one canvas, and it is removed when it scrolls out of view. `rack/scene/motion.ts` and `flutter.ts` are the rail, hanger and trailing-cloth physics with no three.js in them, so they can be tested by stepping them.

**Cloth** (`three/materials/cloth-material.ts`) is three.js's physical material with six small additions: the weave's own shading, creases, baked ambient light, wind, a colour that pours in, and printing. Each lives in `three/shaders` or `three/fabrics`.

**Wind** runs on the graphics card. Every vertex carries how freely it can move, worked out when the garment was draped, so a pinned shoulder stays put and a hem ripples. The shadow pass runs the same code. It stops for anyone who asks for reduced motion.

**Swapping.** `features/wardrobe/PieceSwitcher.tsx` changes the piece without leaving the room. The store keeps what else is being worn, so shoes stay on while trousers change.

**Starting without a stall.** Building a shader can take a graphics driver a second, and a page that draws too early stands still until it is done. So nothing is drawn before it is ready:

- `three/scene/use-compiled.ts` keeps each object out of sight until its shaders are built, which happens beside the page. Use `useGarment`, or `useCompiled` for anything else with a material of its own.
- `three/scene/room-light.ts` makes the room's reflections the same way, and `Stage` draws its first frame once the room is lit.
- `three/fabrics/painter.ts` draws the weaves in a worker. Without one, the page draws them itself.
- `three/figure/Figure.tsx` puts a new outfit on out of sight, and swaps it in when it is complete.

**Outfits.** Every garment is draped on the bare body, so two together would fight for the same few millimetres. `three/shaders/layer.ts` draws trousers in under a top and lets the top win. `domain/styling/outfit.ts` decides what can be worn together and in which size.

**The designer** draws on a Fabric.js canvas. Every change is copied to a texture, and the cloth shader prints it where a screen print would go.

The avatar room draws each size in its own half of the screen with an identical camera. Two figures in one perspective view would be seen from slightly different angles, and the difference in shape has to come from the garment alone.

If a device stays below 25 frames a second, the stage gives up resolution, then wind, then shadows. Only below 8 does it offer the list view. Choosing 3D after that is respected. See `three/scene/quality.ts`.

## Adding to it

| To add                 | Touch                                                                            |
| ---------------------- | -------------------------------------------------------------------------------- |
| A garment              | `content/products/`, `tools/assets/styles/`, then bake                           |
| A kind of garment      | `assetKind` in `domain/catalog/schema.ts`, a builder in `tools/assets/garments/` |
| A look                 | `content/outfits.ts`, then `npm run assets:stills -- its-id`                     |
| A shared control       | A folder in `components/ui`, and a line in its `index.ts`                        |
| Real accounts          | An `AuthClient`, and one line in `features/auth/client.ts`                       |
| Another try-on service | A `TryOnProvider`, and one line in `container.ts`                                |
| A live overlay         | A new `mode`, so products opt in one at a time                                   |
| A product to sell      | The dashboard, or any other client of the API                                    |

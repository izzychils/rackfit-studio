# Architecture

One catalogue feeds three engines that do not know about each other: Clothsy for photos, a 3D renderer for the avatar, and a fit engine for the numbers.

```
src/
  app/          Pages. Thin: they pick a feature and give it its place
                (site) has the header and footer, (auth) does not, studio is full screen,
                admin is the dashboard
  components/
    ui/         Buttons, inputs, search bar, chips, cards. One folder each, no app code
    layout/     Header, footer, page sections
    motion/     Scroll reveals and headlines, on anime.js
    stage/      A stage that is 3D, or drawn where there is no 3D, with a picture until it is ready
    product/    The product card, grid and price
  features/     One folder per thing people do: studio, rack, fitting, wardrobe, photo,
                shop, looks, designer, designs, cart, checkout, orders, saved, auth,
                landing, admin
  three/        Everything 3D: fabrics, shaders, materials, garments, figures, stages
  drawn/        The same figures drawn without a graphics card, on an ordinary canvas
  domain/       Rules with no framework: catalogue, search, outfits, body, fit, try-on,
                print area, and how each reply of the API is read
  content/      The products and looks, and the manifest of baked 3D files
  hooks/ lib/   Small shared tools: the API client, storage, maths, media queries
  config/       Site name, navigation, and where the API runs
  styles/       Design tokens and base styles
tools/assets/   Offline generator: body, cloth, garments, footwear, accessories
tests/          unit/ for rules, e2e/ for journeys, stand-in/ for the API they run against,
                shop-tour/ for the pictures on /for-shops
```

There is no server code here. Next.js draws the pages and passes `/api/v1` on to the RackFit API.

ESLint enforces the directions: `domain` imports nothing from the app or a framework, and `components/ui`, `lib` and `hooks` cannot import any app code. It also fails any file over 500 lines.

## Style

Colours, sizes and radii live in `styles/tokens.css`. The interface is drawn with borders, never outlines. Keyboard focus changes a control's border and fill. A transparent outline is kept for Windows high-contrast mode, which replaces every other colour on the page.

## One selection, one outfit

`features/studio/store.ts` holds the piece being tried, everything else that is worn, and the body. The rack, photo room and avatar read it, so nothing is chosen twice. The address bar mirrors the piece, which makes a look shareable and the back button work. Body measurements are never put in the URL.

- **Clothes go by place on the body**, not by category: head, eyes, top, jacket, whole body, legs, feet, hand (`domain/catalog/kinds.ts`). A new piece takes only its own place. A dress would push out a top and trousers, so it asks first.
- **It is kept.** `features/studio/persist.ts` writes the outfit and body to this browser. Four measurements can also be kept in the account, but only when somebody presses "Save to my account" (`kept-body.ts`).
- **The whole outfit goes in the cart at once**, and pressing twice does not buy it twice.
- **A look is one fixed outfit.** `content/outfits.ts` freezes the looks, and `?look=its-id` in the address wears exactly those pieces, whatever this browser had on before. `features/studio/look.ts` holds the rules. The shopper's own outfit is set aside (`own` in the store) and one press brings it back. Mixing the two only happens when somebody chooses "Add it to my outfit", and from then on it is no longer called the look.

## The RackFit API

```
browser ── /api/v1/… ──▶ this site ── rewrite ──▶ RackFit API ──▶ Paystack, Clothsy, Cloudinary
```

- **The browser only talks to this site.** `next.config.ts` passes everything under `/api/v1` on, so the session cookies belong to this site and there is no CORS to set up. `config/api.ts` says where the API is.
- **`lib/api.ts` makes every call.** It checks each reply against a schema, turns every refusal into one `ApiFailure` with a sentence people can read, and tries again only when that cannot do something twice.
- **`lib/shop-api.ts` is for shoppers.** The session is two cookies that no script can read. When the short one runs out, the first call to notice renews it and carries on, and calls beside it share that renewal.
- **`domain/` knows the API's spelling, and nothing else does.** `colour_id` becomes `colorId` in `domain/shop`, `domain/design` and `domain/try-on`. Where the guides do not say whether a list comes bare or under a name, `domain/wire.ts` reads both.
- **The API decides what is for sale, at what price and in which colours.** `domain/catalog/feed.ts` lays its product list over the pieces this site can draw. A piece the API does not list, or hides, leaves the shop. A product without a 3D shape is sold with pictures only.
- **A slow or broken API does not take the shop down.** Pages are drawn again at most once a minute. If the API does not answer, they show the built-in pieces. An address the API does not have yet is shown as "not open yet", never as an empty cart or list.

## Buying

- **What somebody pays is never worked out here.** Every total in an account's cart, the checkout and an order came from the API, and so did the fee and the stock. The sums on this side are only shown before that: what an outfit or a look costs (`domain/catalog/price.ts`), and a guest's basket, which says "So far".
- **Nobody needs an account to fill a cart.** Without one the pieces wait in this browser as a basket (`domain/shop/basket.ts`, `features/cart/basket.ts`). It holds ids and numbers, never prices. "Check out" leads to sign-in or sign-up, and the basket goes into the account's cart piece by piece. Where both hold a piece the larger number counts, so a lost answer or a second tab never buys anything twice. What the shop refuses stays on the cart page with the reason.
- **The checkout sends the total it showed**, and one key per total. If a price changed the API refuses, and the new total is shown before anybody pays. If an answer is lost, pressing again is still the same order.
- **Coming back from Paystack proves nothing.** `/payment/verify` asks the API, and keeps asking while a payment is on its way.
- **Sold out sizes cannot be bought, but can still be tried on.** The studio shows every size of everything.

## Accounts

`features/auth` covers signing up with a code from an email, signing in, and a forgotten password. No token or password is ever kept where a script could read it. Whatever an account owns (cart, saved pieces, body, designs) lives in a small store of its own that empties when somebody signs out: see `whenAccountChanges` in `features/auth/store.ts`. Pieces saved before signing in move to the account. A link to the sign-in page gets its address from `WayIn` in `features/auth/WayIn.tsx`, so that signing in comes back to the right page. Reading `window.location` while drawing gives the page before.

## Designs

The designer saves a sheet per side, the artwork as pictures, and a picture of the finished tee. `domain/design/placement.ts` holds the print area: a design that hangs over the edge is not sent. Published tees are at `/lookbook/community/…`, where anybody can see them on the mannequin, and like, report or try them on a photo with an account.

## The dashboard

`/admin` has a sign-in of its own, apart from shoppers' accounts. Its tokens stay in the browser tab, or on the computer if somebody asks for that. `features/admin/api` has one file per part of the guide.

- Buttons on an order come from `next_statuses`, so the API decides what may happen next. Nobody here can mark an order as paid.
- "Add the studio pieces" sends only what is missing, because the API would replace what it already has. Running it again after a dropped connection carries on where it stopped.
- "How far the advice can be trusted" on a product lists what its fit advice still needs (`products/advice.ts`). It never stops anybody from saving.
- Stock is added to or taken away by default, which is safe while people are buying. Setting an exact number is a choice of its own.

## Photo try-on

```
browser                          RackFit API                Clothsy
photo resized, ─── POST ──────▶  checks, daily limit  ───▶  starts a job
metadata removed
asks every 2.5 s ─ GET ───────▶  owner check          ───▶  is it done?
picture ────────── GET ───────▶  owner check, passed on
```

Before any of that, `features/photo/overlay` lays the whole outfit over the photo in the browser, from the garment pictures and the body's height. It is labelled an approximate preview, works without an account, and sends nothing. Somebody without a photo at hand can use a picture of the mannequin (`photo/practice.ts`), which the store refuses to send.

Decisions worth knowing:

- **It needs an account**, because every person has a number of tries a day. The page says how many are left before a photo is sent.
- **One click, one try.** The browser makes a key per attempt, so a retry after a dropped request is the same job. A retry after a failed one uses a new key, because the old one is spent.
- **Results are filed by colour.** Each attempt is stored under the exact variant it was started for. A slow lilac result cannot appear under ink.
- **The browser never sees Clothsy.** Results come through an address that checks who is asking, which is also what lets "Remove my photo and results" cut access off.
- **A practice picture says so.** While the API runs without Clothsy, its results are labelled as practice, on the page and in the dashboard.
- **Nobody is stuck waiting.** Try-ons live outside the photo room, so the rack and avatar stay usable while one runs.

## Fit

`domain/fit/engine.ts` is pure. For each point of measure it takes garment minus body, full circumference to full circumference, and compares that with the range _this product_ was designed for. There is no global ease table.

`domain/fit/words.ts` turns the result into sentences. It says "should" and "may", never "will", and never "ease". Stretchy cloth is allowed to be smaller than the body, up to what its weave gives.

It declines to answer rather than guess:

- A missing critical measurement means "We need the size chart to estimate fit".
- A suggestion says whose body it is for: the mannequin's, or the numbers the shopper typed.
- Beside every answer it says where the size chart came from (`provenance`): measured on a finished piece, the numbers it was drawn to, or an estimate. `domain/fit/trust.ts` holds those words, for shoppers and for the dashboard alike. It also says when one centimetre more or less would change the answer.
- Shoes are looked up by length alone, and it says that width and shape are not known.
- Moving the body never changes the garment, unless the shopper switches that on.
- A size that is too small for the body is still drawn, so there is always something to see. Past the point where the real cloth runs out it is pulled over the body, and the stage says the picture is stretched and names where. The numbers beside it do not change.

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

**The designer** draws on a Fabric.js canvas. Every change is copied to a texture, and the cloth shader prints it where a screen print would go. The grid, rulers and print edge are a layer of their own on top (`designer/guides`), so they cannot end up in the artwork. Positions are kept as shares of the print area and shown in percent and centimetres.

The avatar room draws each size in its own half of the screen with an identical camera. Two figures in one perspective view would be seen from slightly different angles, and the difference in shape has to come from the garment alone.

If a device stays below 25 frames a second, the stage gives up resolution, then wind, then shadows. Only below 8 does it switch to the drawn view. Choosing 3D after that is respected. See `three/scene/quality.ts`.

## Without 3D

A browser without WebGL, or one that is too slow for it, still gets the mannequin, every size, the outfit and the design on a tee. `src/drawn` draws them from the same files:

- `glb.ts` reads a garment, `shape.ts` fits it to the body, `shadow.ts` and `light.ts` light it, and `raster.ts` fills the pixels of a 2D canvas. It uses no WebGL and no library, and it runs in a worker (`painter.worker.ts`), or on the page where there is none.
- **Both views follow one set of rules**, so they cannot disagree: what is worn over what, which part of the body is hidden and how a size is placed are in `three/figure/dressing.ts`, colours in `three/materials/slots.ts`, and cameras in `three/scene/framing.ts`. None of these load three.js.
- `drawn/easel.ts` draws small while something moves and sharply once it stops. A slow phone gets a softer final picture.
- `components/stage/LiveStage.tsx` picks the view. Give it a `drawn` scene beside the 3D one, and a picture for the moment before either.

There is no wind and no weave in it, and the page says that it is drawn.

## Adding to it

| To add                  | Touch                                                                            |
| ----------------------- | -------------------------------------------------------------------------------- |
| A garment               | `content/products/`, `tools/assets/styles/`, then bake                           |
| A kind of garment       | `assetKind` in `domain/catalog/schema.ts`, a builder in `tools/assets/garments/` |
| A look                  | `content/outfits.ts`, then `npm run assets:stills -- its-id`                     |
| A shared control        | A folder in `components/ui`, and a line in its `index.ts`                        |
| A call to the API       | A schema in `domain/`, a line in the feature's `api.ts` or `client.ts`           |
| A page in the dashboard | A folder in `features/admin`, a page in `app/admin`, a line in `AdminShell.tsx`  |
| A live overlay          | A new `mode`, so products opt in one at a time                                   |
| A product to sell       | The dashboard, under Products                                                    |

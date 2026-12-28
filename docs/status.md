# Status

Last updated 28 December 2026.

## The website and the API are two repositories

This one is only the website. The shop that used to run inside it (its database, payments, staff roles and photo server) is gone, and the three API guides are applied instead: Photo Try-on & Products, Shop, and Admin Dashboard.

| Part                     | What works                                                                                                                                                      | Held by                               |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| Accounts                 | Sign-up with a code, sign-in, forgotten password, details, address, sessions that renew themselves                                                              | `e2e/shop`, `e2e/access`, `unit/auth` |
| Cart and checkout        | A cart without an account that comes along through sign-in or sign-up, outfits, sold-out and changed prices, Paystack, declined and unfinished payments, orders | `e2e/shop`, `unit/basket`             |
| Looks                    | Worn exactly as they are sold, mixed with an outfit only when asked, and undone in one press                                                                    | `e2e/looks`, `unit/look`              |
| Without 3D               | Every piece in every size on both mannequins, turning, comparing, and a design on its tee                                                                       | `e2e/without-3d`, `unit/drawn`        |
| Fit advice               | Says whose body, whose numbers, and when a centimetre would change it                                                                                           | `unit/fit-engine`, `e2e/studio`       |
| Saved pieces and body    | They move to the account. The body only when somebody asks for it                                                                                               | `e2e/shop`, `e2e/studio`              |
| Designs and the lookbook | Drafts, publishing, likes, reports, on the mannequin and on a photo                                                                                             | `e2e/design`                          |
| Photo try-on             | Consent, tries left, progress, results by colour, removal, practice on the mannequin                                                                            | `e2e/studio`, `unit/photo-store`      |
| Dashboard                | Products, pictures, prices, stock, orders, refunds, customers, designs, try-ons, team, settings                                                                 | `e2e/dashboard`, `unit/product-form`  |
| Everybody can use it     | Every page checked by axe and at 360 pixels wide, the checkout by keyboard alone                                                                                | `e2e/access`, `e2e/dashboard`         |

### What the old shop had and the API does not

These went away with the server, because the guides have no address for them: buying a tee with a design on it, delivery fees and dates by state, discount codes, staff roles other than admin and super admin, a record of every change, closed days, editing categories, and deleting your own account.

### Not said in the guides

A few replies are described in words only: whether a list comes bare or under a name, and the fields of low stock, customers, payments on an order and reports on a design. The site accepts the likely spellings (`domain/wire.ts`, `features/admin/api`). Check these four screens first once the real API answers.

## The live API

Checked on 28 December, by reading only. `https://api-rackfit-studio.onrender.com` now runs the version the guides describe:

- `/products` lists all 39 pieces, with prices in naira and stock.
- `/lookbook` and the photo status answer, and photo try-on says it is `live`.
- `/cart`, `/orders`, `/admin/orders` and `/admin/settings` answer, and ask for a sign-in.

Everything the site sends was compared with the rules at `/openapi.json`: 594 requests from the browser tests, and the rest by hand. Two did not fit and are corrected. A note to the courier went out under the wrong name, and a refund could be written down without the reason the API wants. The stand-in now also refuses a body with a field the API does not know, or without one it needs (`tests/stand-in/rules.ts`).

Nothing was signed in to, bought or sent there. All 215 sizes still say `sample-spec`, so shoppers read that nobody has measured the real pieces. That changes per piece in the dashboard.

## What the API would need for finer sizing

The site shows these gaps instead of guessing. Each needs a field on the API first, and then a box in the dashboard. [RackFit_Backend_Update_Guide.pdf](RackFit_Backend_Update_Guide.pdf) describes them for the backend's developer:

| Missing                                                         | What it is for                                                             |
| --------------------------------------------------------------- | -------------------------------------------------------------------------- |
| How much one finished piece may differ from the next, per point | Saying "on the line" from the maker's own tolerance, not from 1 centimetre |
| The width and shape of a shoe, and the width of a foot          | Shoes are looked up by length alone                                        |
| The brand of a piece, and that brand's own size chart           | Sizes now belong to one piece at a time                                    |
| Stretch as a percentage, per direction                          | It is none, a little or a lot today                                        |
| Where the numbers came from, for each size by itself            | The API can hold it, the dashboard sets it for the whole piece             |

One shop is all it runs: sellers cannot sign up and open their own. `/for-shops` says so.

# Phase 1, against the PRD

## Built

| PRD item                                                | Where to see it                                          |
| ------------------------------------------------------- | -------------------------------------------------------- |
| 3D garment rack with 16 tops, and a view without 3D     | `/studio`. "List view" switches                          |
| Two hero garments, two colours, five sizes each         | Halo Bomber, Field Overshirt                             |
| Same-SKU avatar comparison: front, side, back, drag     | Any garment, "Try it on a body", then "Compare sizes"    |
| Sizing explanation from measurements                    | Numbered points beside the avatar                        |
| Every size of every garment on every body               | A size that is too small is shown stretched, and says so |
| Swapping pieces without leaving the room                | "Tops, Bottoms, Shoes" beside the avatar                 |
| Size finder on the landing page                         | `/`, "Which size is yours?"                              |
| Body presets, volume, four measurements, finishes       | "Body" in the avatar room                                |
| Guided camera still, countdown, retake, upload          | "Try it on my photo"                                     |
| Clothsy integration: upload, start, poll, errors, quota | The RackFit API. This site shows each step               |
| Products, prices and stock from the API                 | Everywhere                                               |
| Shoe shelf, hero sneaker, shoes on the avatar           | "Shoes"                                                  |
| Foot length lookup in the brand's own chart (P1)        | Any shoe                                                 |
| Trousers and skirts on the avatar (P1)                  | "Bottoms"                                                |
| Save looks                                              | Bookmark on any piece, then `/saved`                     |
| Landing, shop, product, lookbook, about and help pages  | The header and footer                                    |
| Whole outfits on the avatar                             | "Dress the whole outfit", `/lookbook`                    |
| Tee designer                                            | `/design`                                                |
| Accounts. The studio works without one                  | `/sign-in`, `/sign-up`, `/account`                       |
| Consent, session-only access, delete                    | Photo room, and `/privacy`                               |

## Measured

On a laptop with integrated Intel graphics, production build, 1440 × 900 screen. This was before the shop moved to the API, and it has not been measured again since:

|                                                           | Budget | Result       |
| --------------------------------------------------------- | ------ | ------------ |
| First interactive 3D view, everything transferred         | 4 MB   | about 2.2 MB |
| Frame rate while dragging the rack                        | 30 fps | 44 fps       |
| Two dressed avatars, turning                              | 30 fps | 40 fps       |
| Landing page                                              | 30 fps | 60 fps       |
| Rack on a phone-sized screen, processor slowed four times | 30 fps | 33 fps       |
| Main content on screen: landing, shop, rack               | 2.5 s  | 0.3 to 0.9 s |
| Page held up while it loads: landing                      |        | 0.8 s        |
| Page held up while it loads: rack                         |        | 0.4 s        |

Without 3D, measured on 28 December on another run: a phone-sized screen, 3D switched off, processor slowed four times.

|                                          | Result                     |
| ---------------------------------------- | -------------------------- |
| From opening the fitting room to dressed | about 2.3 s                |
| Turning the mannequin                    | about 17 pictures a second |
| Standing still                           | nothing is drawn           |

The slowdown may not reach the worker that draws, so a real old phone can be slower.

In the first table, the last two were 4.7 s and 3.1 s until shaders, room light and fabrics were prepared beside the page instead of on it. See "Starting without a stall" in [architecture.md](architecture.md). The first visit after a deployment is slower, because the pictures are resized then.

This is encouraging, but it is not a phone. See below.

## Not verified

These need something this machine did not have. Do them before relying on them.

- [ ] **The live API with an account.** Everything that needs a sign-in was tested against a stand-in written from the three guides (`tests/stand-in`), and against the samples printed in them (`unit/guide-examples`).
- [ ] **Fit against real clothes.** The sums are tested. Whether a real M fits a real person is not, and cannot be before the pieces are measured.
- [ ] **Real Paystack.** Do one paid, one declined and one closed payment with a test key before showing it to anyone.
- [ ] **Real emails** with the six-digit codes.
- [ ] **A real Clothsy call** from this site, on an account.
- [ ] **A real phone.** It was checked in Chromium at phone sizes. Frame rate on a mid-range Android, and anything on iOS Safari, is unmeasured.
- [ ] **A real camera.** Denial, start and stop are tested with a stand-in stream.
- [ ] **Clothsy on rendered stills.** Garment pictures are 3D renders, not photographs. Check early that Clothsy accepts them and keeps the colour.

## Left out on purpose

| Item                                  | Why                                                                                                                     |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Live camera overlay for tops or shoes | P1, and first on the PRD's cut list. It has to be proven on the target phone, and a drifting overlay is worse than none |
| Foot measurement from the camera      | The PRD asks for calibration against manual measurements first                                                          |
| A sample Clothsy result               | There is no real output to use yet. Until there is, the app offers the avatar instead                                   |

## Sign-off checklist

- [ ] Live Clothsy result for the bomber in both colours on the deployed URL
- [ ] One retry shows a single credit spent
- [ ] Rack, photo and avatar keep the same colour and size on Android and iPhone
- [ ] M and XXL look different from the front, side and back on both presets
- [ ] Ten-second rack drag holds 30 frames a second on the test Android
- [ ] Camera light goes off when leaving the photo room
- [ ] Privacy copy reviewed against Clothsy's current terms
- [ ] Site opens in a private window with no login

## Dates from the PRD

Freeze 27 December. Submit by 30 December WAT. The public timer and the written rules disagree about the final hour on 31 December, so do not plan around it.

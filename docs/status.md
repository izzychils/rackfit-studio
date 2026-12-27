# Status

Last updated 27 December 2026.

## The website and the API are two repositories

This one is only the website. The shop that used to run inside it (its database, payments, staff roles and photo server) is gone, and the three API guides are applied instead: Photo Try-on & Products, Shop, and Admin Dashboard.

| Part                     | What works                                                                                          | Held by                               |
| ------------------------ | --------------------------------------------------------------------------------------------------- | ------------------------------------- |
| Accounts                 | Sign-up with a code, sign-in, forgotten password, details, address, sessions that renew themselves  | `e2e/shop`, `e2e/access`, `unit/auth` |
| Cart and checkout        | Pieces and outfits, sold-out and changed prices, Paystack, declined and unfinished payments, orders | `e2e/shop`, `unit/guide-examples`     |
| Saved pieces and body    | They move to the account. The body only when somebody asks for it                                   | `e2e/shop`, `e2e/studio`              |
| Designs and the lookbook | Drafts, publishing, likes, reports, on the mannequin and on a photo                                 | `e2e/design`                          |
| Photo try-on             | Consent, tries left, progress, results by colour, removal                                           | `e2e/studio`, `unit/photo-store`      |
| Dashboard                | Products, pictures, prices, stock, orders, refunds, customers, designs, try-ons, team, settings     | `e2e/dashboard`, `unit/product-form`  |
| Everybody can use it     | Every page checked by axe and at 360 pixels wide, the checkout by keyboard alone                    | `e2e/access`, `e2e/dashboard`         |

### What the old shop had and the API does not

These went away with the server, because the guides have no address for them: a cart without an account, buying a tee with a design on it, delivery fees and dates by state, discount codes, staff roles other than admin and super admin, a record of every change, closed days, editing categories, and deleting your own account.

### Not said in the guides

A few replies are described in words only: whether a list comes bare or under a name, and the fields of low stock, customers, payments on an order and reports on a design. The site accepts the likely spellings (`domain/wire.ts`, `features/admin/api`). Check these four screens first once the real API answers.

## The live API

Checked on 27 December. `https://api-rackfit-studio.onrender.com` runs an older version than the guides describe:

- `GET /products` answers 500, so the shop shows its built-in pieces.
- `/auth`, `/me`, `/cart`, `/orders`, `/lookbook`, `/admin/orders` and `/admin/settings` answer 404, so those pages say they are not open yet.
- Health, photo status and the dashboard's sign-in answer.

Nothing has to change here when the new version is deployed. Then follow "Connect it to the API" in the [README](../README.md).

# Phase 1, against the PRD

## Built

| PRD item                                                | Where to see it                                          |
| ------------------------------------------------------- | -------------------------------------------------------- |
| 3D garment rack with 16 tops, and a 2D fallback         | `/studio`. "List view" switches                          |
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

The last two were 4.7 s and 3.1 s until shaders, room light and fabrics were prepared beside the page instead of on it. See "Starting without a stall" in [architecture.md](architecture.md). The first visit after a deployment is slower, because the pictures are resized then.

This is encouraging, but it is not a phone. See below.

## Not verified

These need something this machine did not have. Do them before relying on them.

- [ ] **The new API itself.** Everything was tested against a stand-in written from the three guides (`tests/stand-in`), and against the samples printed in them (`unit/guide-examples`).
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

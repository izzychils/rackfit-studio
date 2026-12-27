# Status

Last updated 26 December 2026.

## Phase 2: one fitting room, one checkout

Every release gate from the brief, and the tests that hold it. `npm test` runs the unit tests, `npm run test:e2e` and `npm run test:connected` the journeys.

| Gate   | What has to be true                                                                      | Held by                                                          |
| ------ | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| ST-01  | A top, bottoms, shoes and a hat survive a reload and a visit to the designer             | `e2e/studio`, `unit/outfit`                                      |
| FIT-01 | Moving the body updates the measurements and the fit. A missing chart is admitted        | `e2e/studio`, `e2e/dashboard`, `unit/fit-engine`                 |
| DS-01  | Snapping, undo, positions that survive resizing, no grid in the artwork, a checked area  | `e2e/design`, `unit/placement`, `unit/shop/cart`                 |
| CO-01  | Shop, studio and design pieces share a cart. The total is the server's. Sold out blocks  | `e2e/shop`, `unit/shop/cart`, `unit/shop/checkout`               |
| CO-02  | New fees reach new quotes and never an order that was placed                             | `e2e/dashboard`, `unit/shop/checkout`                            |
| PAY-01 | Reference, amount and currency are verified. A repeated webhook changes nothing          | `connected/paystack`, `unit/shop/checkout`, `unit/shop/paystack` |
| PAY-02 | Cancelled and failed payments can be retried. Expiry returns the stock. Late money waits | `connected/paystack`, `unit/shop/checkout`                       |
| AD-01  | Staff publish, count stock and move orders. A wrong role is refused. All of it is logged | `e2e/dashboard`, `unit/shop/admin`                               |
| QA-01  | Checkout works on a phone and by keyboard. Failures keep what was entered                | `e2e/shop` and `e2e/access` on a phone-sized screen              |

### Speed with the shop added

On the same laptop as the Phase 1 numbers below, production build, 1440 × 900, second visit to a running server:

| Page               | Transferred | Main content | Page held up | Frames a second |
| ------------------ | ----------- | ------------ | ------------ | --------------- |
| Landing            | 2.2 MB      | 0.8 s        | 0.5 s        | 61              |
| Shop               | 1.5 MB      | 0.8 s        | 0.4 s        | 62              |
| Rack               | 1.7 MB      | 0.4 s        | 0.5 s        | 47              |
| Avatar with outfit | 1.6 MB      | 1.0 s        | 0.7 s        | 61              |
| Designer           | 1.2 MB      | 1.0 s        | 0.4 s        | 61              |
| Cart and checkout  | 0.9 MB      | 0.3 s        | 0.1 s        | 61              |

### Not verified in Phase 2

- [ ] **Real Paystack.** No key was available. The adapter follows Paystack's documentation and was tested against a stand-in (`tests/stand-in/paystack.ts`), including the page, the signature and the webhook. Do one paid, one declined and one closed payment with a test key before showing it to anyone.
- [ ] **A hosted Postgres.** The same SQL runs on the Postgres inside Node. No hosted database was available.
- [ ] **Prices, stock, delivery fees, days and VAT** are placeholders. Set the real ones in the dashboard.

### Not in Phase 2

- **No email.** No receipts, no password reset. The order page is the receipt.
- **No virus scanner.** Pictures are decoded and drawn again, which drops anything hidden in the file.
- **From the brief's later list:** live payments, more sellers, commissions, split payouts, couriers, returns, cloth simulation in the browser.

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
| Clothsy integration: upload, start, poll, errors, quota | The Python API, or `src/server` without it               |
| The API's dashboard: products, pictures, try-ons, team  | `/admin/service`, once an API is connected               |
| Products and prices from the API                        | Everywhere, once an API is connected                     |
| Shoe shelf, hero sneaker, shoes on the avatar           | "Shoes"                                                  |
| Foot length lookup in the brand's own chart (P1)        | Any shoe                                                 |
| Trousers and skirts on the avatar (P1)                  | "Bottoms"                                                |
| Save looks                                              | Bookmark on any piece, then `/saved`                     |
| Landing, shop, product, lookbook, about and help pages  | The header and footer                                    |
| Whole outfits on the avatar                             | "Dress the whole outfit", `/lookbook`                    |
| Tee designer                                            | `/design`                                                |
| Accounts, and carrying on as a guest                    | `/sign-in`, `/sign-up`, `/account`                       |
| Consent, session-only access, delete                    | Photo room, and `/privacy`                               |

## Measured

On a laptop with integrated Intel graphics, production build, 1440 × 900 screen:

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

- [ ] **The real Python API.** Its public address answered "Domain not connected". The shop and the dashboard were tested against a stand-in written from the API guides (`tests/stand-in`), not the API itself.
- [ ] **A real Clothsy call.** No team key was available. The client follows the published API and is tested against recorded shapes, but it has never spoken to the live service.
- [ ] **A real phone.** It was checked in Chromium at phone sizes. Frame rate on a mid-range Android, and anything on iOS Safari, is unmeasured.
- [ ] **A real camera.** Denial, start and stop are tested with a stand-in stream.
- [ ] **Shared storage.** The Redis adapter is tested against its protocol, not a running database.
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

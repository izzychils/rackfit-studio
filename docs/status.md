# Status against the PRD

Last updated 24 December 2026.

## Built

| PRD item                                                | Where to see it                                          |
| ------------------------------------------------------- | -------------------------------------------------------- |
| 3D garment rack with 16 tops, and a 2D fallback         | `/studio`. "List view" switches                          |
| Two hero garments, two colours, five sizes each         | Halo Bomber, Field Overshirt                             |
| Same-SKU avatar comparison: front, side, back, drag     | Any garment, "Compare sizes on a body"                   |
| Sizing explanation from measurements                    | Numbered points beside the avatar                        |
| Every size of every garment on every body               | A size that is too small is shown stretched, and says so |
| Swapping pieces without leaving the room                | "Tops, Bottoms, Shoes" beside the avatar                 |
| Size finder on the landing page                         | `/`, "Which size is yours?"                              |
| Body presets, volume, four measurements, finishes       | "Body" in the avatar room                                |
| Guided camera still, countdown, retake, upload          | "Try it on my photo"                                     |
| Clothsy integration: upload, start, poll, errors, quota | The Python API, or `src/server` without it               |
| Dashboard: products, colours, pictures, try-ons, team   | `/admin`, once an API is connected                       |
| Products and prices from the API                        | Everywhere, once an API is connected                     |
| Shoe shelf, hero sneaker, shoes on the avatar           | "Shoes"                                                  |
| Foot length lookup in the brand's own chart (P1)        | Any shoe                                                 |
| Trousers and skirts on the avatar (P1)                  | "Bottoms"                                                |
| Save looks                                              | Bookmark on any piece, then `/saved`                     |
| Landing, shop, product, lookbook, about and help pages  | The header and footer                                    |
| Whole outfits on the avatar                             | "Dress the whole outfit", `/lookbook`                    |
| Tee designer                                            | `/design`                                                |
| Demo sign-in, skippable                                 | `/sign-in`                                               |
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
| Checkout, real accounts               | Outside this build. Sign-in is a demo behind an interface a real service can fill                                       |

## Sign-off checklist

- [ ] Live Clothsy result for the bomber in both colours on the deployed URL
- [ ] One retry shows a single credit spent
- [ ] Rack, photo and avatar keep the same colour and size on Android and iPhone
- [ ] M and XXL look different from the front, side and back on both presets
- [ ] Ten-second rack drag holds 30 frames a second on the test Android
- [ ] Camera light goes off when leaving the photo room
- [ ] Privacy copy reviewed against Clothsy's current terms
- [ ] Site opens in a private window with no login
- [ ] Demo sign-in is replaced, or its notice is still on the page

## Dates from the PRD

Freeze 27 December. Submit by 30 December WAT. The public timer and the written rules disagree about the final hour on 31 December, so do not plan around it.

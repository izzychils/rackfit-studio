# RackFit Studio

Browse a wardrobe, see a piece on your own photo, and compare how two sizes of it sit on a body like yours. Built for HackTheFashion Global '26.

- **Shop, lookbook and product pages.** 37 pieces, with search and filters, and six outfits on a mannequin you can walk around.
- **Rack and shelf.** Slide 3D garments along a rail, tap to turn one, tap again to open it. Everything also works as a 2D list and from the keyboard.
- **Compare sizes.** The same piece in two sizes, side by side from one camera, with the measurements that explain the difference. Every size shows on every body, and one that is too small says it is shown stretched.
- **Change anything.** Go from shoes to trousers to a jacket in two taps, without going back to the rack. The rest of the outfit stays on.
- **Design a tee.** Draw with words, stamps or a picture, and see it printed on moving cloth. Pictures stay in the browser.
- **On my photo.** One consented photo goes to [Clothsy AI](https://clothsyai.fabricvton.com/docs) and comes back as a labelled AI preview.
- **Dashboard.** At `/admin`, for the people who run the shop: products, prices, pictures, try-ons and team.

## Run it

Needs Node 22.18 or newer.

```sh
npm install
npm run dev
```

Open http://localhost:3000. The studio is at `/studio`. The "Network" address it prints works too, so you can open it on a phone on the same Wi-Fi. Phones only allow the camera over https; run `npx next dev --experimental-https` to test that.

Nothing needs configuring: everything except photo try-on works straight away, and photo try-on says it is not connected.

Sign-in is a **demo**. Any email and password will do, “Continue as a guest” skips it, and no page requires it. See [docs/architecture.md](docs/architecture.md#sign-in) for how to connect a real service.

To try the photo flow without a key, put `PHOTO_PROVIDER=simulated` in `.env.local`. Its images are stamped "Simulated" and are never presented as Clothsy results. For the real service, copy `.env.example` to `.env.local` and set `CLOTHSY_API_KEY`.

## Connect the API

Products, prices, photo try-on and the dashboard come from the RackFit API once it is connected. Without it the site runs on its own, with sample prices.

1. Set `RACKFIT_API_ORIGIN` to the API's address, such as `https://api.example.com`, **before building**. It is read while building.
2. On the API, add this site's address to `PUBLIC_ORIGINS`.
3. Sign in at `/admin`, open Products and press "Add the studio pieces" once. Then set your prices.

To try it without the real API, run `npm run api:stand-in` in one terminal and start the site with `RACKFIT_API_ORIGIN=http://127.0.0.1:8765` in another. The stand-in is for tests only: it follows the API guides, forgets everything when it stops and has made-up logins in `tests/stand-in/state.ts`.

## Commands

| Command                  | What it does                                                              |
| ------------------------ | ------------------------------------------------------------------------- |
| `npm run check`          | Lint, types and unit tests                                                |
| `npm run test:e2e`       | Full journeys in Chromium against a production build                      |
| `npm run test:connected` | The same with an API connected: the dashboard, live prices, try-ons       |
| `npm run assets:bake`    | Rebuilds the 3D garments from the catalogue's measurements. Takes a while |
| `npm run assets:stills`  | Re-photographs each colour and look, for the pages and for Clothsy        |

## Add a garment

1. Add it to the right file in `src/content/products/`, with its measurements, colours and intended ease. The catalogue is checked when the app starts, so a mistake fails the build.
2. Add how it is made (neckline, closure, pockets) to `tools/assets/styles/`.
3. Run `npm run assets:bake -- your-product-id`, then `npm run assets:stills -- your-product-id`.

No component changes. What a product offers comes from its `modes`, not from code that checks its category.

## Deploy

Any Node host works. With the API connected, `RACKFIT_API_ORIGIN` is all this site needs, and the rest belongs on the API. Without it, on Vercel or anywhere with more than one instance, set:

- `CLOTHSY_API_KEY` and `SESSION_SECRET`
- `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`, so every instance sees the same try-ons and limits

`GET /api/v1/health` reports whether the environment is valid and whether photo try-on is live.

## More

- [docs/architecture.md](docs/architecture.md): how it fits together and why
- [docs/assets.md](docs/assets.md): how the garments are made, and who owns what
- [docs/status.md](docs/status.md): what is done against the PRD, what is not, and the sign-off checklist

# RackFit Studio

Put an outfit together on a body like yours, see how each size should fit, make it your own, and buy it in one go. Built for HackTheFashion Global '26.

- **Studio.** Dress a mannequin set to your measurements, one place on the body at a time. Everything you put on stays on, also after a reload.
- **Fit in plain words.** The body's measurements move with the slider, and each size says whether it should fit and why.
- **Shop, lookbook and product pages.** 39 pieces, with search and filters, and six outfits you can walk around.
- **On my photo.** Take a picture with the camera or upload one. The outfit is laid over it on your own device. If you agree, the photo goes to [Clothsy AI](https://clothsyai.fabricvton.com/docs) for a labelled AI preview.
- **Design a tee.** Words, stamps and pictures on a grid with snapping, undo and exact positions, printed on moving cloth and sold with a printing fee.
- **One cart, one checkout.** Pieces, whole outfits and designs together, delivery by state with dates, and [Paystack](https://paystack.com) to pay. Accounts are optional.
- **Dashboard.** At `/admin`: products, stock, orders, delivery, staff with roles, and a record of every change.

## Run it

Needs Node 22.18 or newer.

```sh
npm install
npm run dev
```

Open http://localhost:3000. The studio is at `/studio`. The "Network" address it prints works too, so you can open it on a phone on the same Wi-Fi. Phones only allow the camera over https; run `npx next dev --experimental-https` to test that.

Nothing needs configuring:

- The shop keeps its records in `.data/shop`, in a Postgres that runs inside Node. Delete that folder to start over.
- Payments open a practice page with "paid" and "declined" buttons. No money moves, and the order says so.
- The dashboard lets you look around in any role until there is a real database. Buyers' details are hidden there.
- AI photo try-on says it is not connected. Put `PHOTO_PROVIDER=simulated` in `.env.local` to try its flow. Those images are stamped "Simulated".

## Open the shop for real

Copy `.env.example` to `.env.local`, or set these on your host. Every setting is explained in that file.

1. **`DATABASE_URL`**, any Postgres. On Vercel: Storage, then a Postgres provider. Tables are made on the first visit. Without it a serverless host **forgets accounts, carts and orders** when it restarts, and the site says so.
2. **`SESSION_SECRET`**, a long random text.
3. **`ADMIN_SETUP_CODE`**. Make an account at `/sign-up`, open `/admin` and enter the code. It works once and makes you the owner. Then add staff on the Staff page.
4. **`PAYSTACK_SECRET_KEY`**, the _test_ key from Paystack, under Settings, API Keys. In the same place set the webhook URL to `https://your-site/api/shop/webhooks/paystack`.
5. Check prices, stock, delivery fees and VAT in the dashboard. The ones it starts with are made up.

A live Paystack key is refused unless `PAYSTACK_ALLOW_LIVE=1` is set too, so real money never starts by accident.

## Connect the API

The RackFit API adds AI photo try-on and can be in charge of products and prices. It is optional. Cart, orders, stock and delivery always belong to this site.

1. Set `RACKFIT_API_ORIGIN` to the API's address, such as `https://api.example.com`, **before building**. It is read while building.
2. On the API, add this site's address to `PUBLIC_ORIGINS`.
3. Sign in at `/admin/service`, open Pieces and press "Add the studio pieces" once. Then set your prices.

From then on the API's list decides what is for sale, and the shop's own records follow it.

To try it without the real API, run `npm run api:stand-in` in one terminal and start the site with `RACKFIT_API_ORIGIN=http://127.0.0.1:8765` in another. The stand-in is for tests only: it follows the API guides, forgets everything when it stops and has made-up logins in `tests/stand-in/state.ts`.

## Commands

| Command                  | What it does                                                              |
| ------------------------ | ------------------------------------------------------------------------- |
| `npm run check`          | Lint, types and unit tests                                                |
| `npm run test:e2e`       | Full journeys in Chromium against a production build                      |
| `npm run test:connected` | The same with stand-ins for the API and Paystack connected                |
| `npm run assets:bake`    | Rebuilds the 3D garments from the catalogue's measurements. Takes a while |
| `npm run assets:stills`  | Re-photographs each colour and look, for the pages and for Clothsy        |

## Add a garment

1. Add it to the right file in `src/content/products/`, with its measurements, colours and intended ease. The catalogue is checked when the app starts, so a mistake fails the build.
2. Add how it is made (neckline, closure, pockets) to `tools/assets/styles/`.
3. Run `npm run assets:bake -- your-product-id`, then `npm run assets:stills -- your-product-id`.

No component changes. What a product offers comes from its `modes`, not from code that checks its category.

## Deploy

Any Node host works. See "Open the shop for real" for the shop, and [docs/status.md](docs/status.md) for what to check first.

For AI photo try-on without the RackFit API, on Vercel or anywhere with more than one instance, also set `CLOTHSY_API_KEY`, `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`, so every instance sees the same try-ons and limits. With the API connected those belong on the API.

`GET /api/v1/health` reports whether the environment is valid and whether photo try-on is live.

## More

- [docs/architecture.md](docs/architecture.md): how it fits together and why
- [docs/assets.md](docs/assets.md): how the garments are made, and who owns what
- [docs/status.md](docs/status.md): what is done against the PRD, what is not, and the sign-off checklist

# RackFit Studio

Put an outfit together on a body like yours, see how each size should fit, make it your own, and buy it in one go. Built for HackTheFashion Global '26.

- **Studio.** Dress a mannequin set to your measurements, one place on the body at a time. Everything you put on stays on, also after a reload.
- **Fit in plain words.** The body's measurements move with the slider, and each size says whether it should fit, why, and whether anybody has measured the real piece.
- **Works without 3D.** On an old phone the same figures are drawn on an ordinary canvas: every size, every body, the whole outfit, and a design on its tee.
- **Shop, lookbook and product pages.** 39 pieces, with search and filters, and six outfits you can walk around.
- **On my photo.** Take a picture with the camera or upload one. The outfit is laid over it on your own device. Or try it on the mannequin first. If you agree, the photo goes to [Clothsy AI](https://clothsyai.fabricvton.com/docs) for a labelled AI preview.
- **Design a tee.** Words, stamps and pictures on a grid with snapping, undo and exact positions, printed on moving cloth. Keep it, or publish it in the lookbook for everybody to try on.
- **Buy it.** One cart for pieces and whole outfits, filled without an account and paid on [Paystack](https://paystack.com)'s own page. Orders can be followed, paid later or cancelled.
- **Dashboard.** At `/admin`: products and pictures, prices, stock, orders, customers, designs people reported, photo try-ons and the team. `/for-shops` shows it to people without a sign-in.

This repository is the website only. Accounts, stock, orders, payments, designs and photo try-on belong to the RackFit API, which lives in a repository of its own.

## Run it

Needs Node 22.18 or newer.

```sh
npm install
npm run dev
```

Open http://localhost:3000. The studio is at `/studio`. It talks to the live API at `https://api-rackfit-studio.onrender.com`, so whatever you change in the dashboard is changed for everybody.

The "Network" address it prints works too, so you can open it on a phone on the same Wi-Fi. The API only accepts changes from addresses it knows, so signing in works on `localhost:3000` and on the live site. Phones only allow the camera over https; run `npx next dev --experimental-https` to test that.

### Without touching the live shop

`npm run api:stand-in` starts a small copy of the API on your computer. It follows the three API guides, plays Paystack, prints the codes that would be emailed, and forgets everything when it stops. Then start the site against it in another terminal:

```sh
RACKFIT_API_ORIGIN=http://127.0.0.1:8766 npm run dev
```

In PowerShell that is `$env:RACKFIT_API_ORIGIN='http://127.0.0.1:8766'; npm run dev`. The made-up staff logins are in `tests/stand-in/state.ts`.

## Connect it to the API

`RACKFIT_API_ORIGIN` is the only setting. It is read **while building**, and without it the live API is used. There are no secrets on this side.

On the API:

1. `PUBLIC_ORIGINS` has this site's exact address. Without it every change is refused.
2. `FRONTEND_URL` is this site's address, so Paystack sends people back to `/payment/verify`.
3. Paystack's webhook is `https://your-site/api/v1/webhooks/paystack`.

To open the shop, sign in at `/admin`:

1. **Products**: press "Add the studio pieces" once. It sends all 39 pieces with their colours, sizes and garment pictures.
2. Give every piece a price in naira. The ones it starts with are samples, and a piece with a sample price cannot be bought.
3. Open each piece and write down its stock. New pieces have none, so they are sold out.
4. Measure the finished pieces, type the numbers in under "Sizes" and say that they were measured. Until then shoppers read that nobody has.
5. **Settings**: set the delivery fee. Nobody can check out before that. 0 means free.

While the API is down, or older than this site, the shop shows its built-in pieces and says that the rest is not open yet.

## Commands

| Command                    | What it does                                                                            |
| -------------------------- | --------------------------------------------------------------------------------------- |
| `npm run check`            | Lint, types and unit tests                                                              |
| `npm run api:stand-in`     | A copy of the API on this computer, for trying things out                               |
| `npm run test:e2e`         | Full journeys in Chromium, against the stand-in                                         |
| `npm run assets:bake`      | Rebuilds the 3D garments from the catalogue's measurements. Takes a while               |
| `npm run assets:stills`    | Re-photographs each colour and look, for the pages and for Clothsy                      |
| `npm run assets:shop-tour` | Takes the pictures on `/for-shops` from the dashboard, with the stand-in's made-up shop |

## Add a garment

1. Add it to the right file in `src/content/products/`, with its measurements, colours and intended ease. The catalogue is checked when the app starts, so a mistake fails the build.
2. Add how it is made (neckline, closure, pockets) to `tools/assets/styles/`.
3. Run `npm run assets:bake -- your-product-id`, then `npm run assets:stills -- your-product-id`.

No component changes. What a product offers comes from its `modes`, not from code that checks its category.

## Deploy

Any Node host works. The live site is on Vercel and builds on every push to `main`. See "Connect it to the API" above, and [docs/status.md](docs/status.md) for what to check first.

`GET /api/v1/health` is answered by the API, through this site.

## More

- [docs/architecture.md](docs/architecture.md): how it fits together and why
- [docs/assets.md](docs/assets.md): how the garments are made, and who owns what
- [docs/status.md](docs/status.md): what is done against the PRD, what is not, and the sign-off checklist

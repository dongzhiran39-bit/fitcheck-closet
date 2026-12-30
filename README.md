# FitCheck Closet

A fashion fitting room for HackTheFashion Global ’26: preview individual garments, build complete top-and-bottom looks through chained Clothsy AI try-ons, compare before/after, and download branded PNG outfit cards. Includes a retailer widget and a zero-credit demo flow.

## Run

Requires Node 26. Install the small dependency set:

```sh
npm install --cache .npm-cache
# If needed, copy .env.example to .env and fill the server key.
npm run dev
```

Open http://localhost:5173. Express runs on port 8787. Vite proxies `/api` and `/results`; bundled samples and demo images are served locally. The UI starts in demo mode even when the server allows live mode. No API key is compiled into the client.

```sh
npm test
npm run build
npm start
```

Production runs at http://localhost:8787. Build before starting. The dev runner and production entry load `.env` using Node's `--env-file-if-exists`, without dotenv.

| Variable | Default | Meaning |
| --- | --- | --- |
| `CLOTHSY_API_KEY` | empty | Server-only Clothsy bearer key |
| `PORT` | `8787` | Express port; Vite proxy expects 8787 in development |
| `TRYON_MODE` | live allowed | `demo` forces demo and disables live credit/account calls |
| `MAX_LIVE_TRYONS` | `6` | Persistent installation cap on live starts |

## Credits and integration

The app uses plain server-side fetch against `https://api.clothsyai.fabricvton.com/api/v1`. Only `POST /tryons` starts a credit-spending operation. The browser must confirm consent and review a quote before a run starts. The quote accounts for disk cache hits; uncertain chain results count conservatively toward the maximum. Example: one top + one bottom + one complete outfit costs at most three credits. Dresses reuse their single garment result.

A person is uploaded once per live batch. Garments are uploaded or passed as public HTTPS URLs. Outfit chains upload the successful top-result bytes as the next person image and apply the bottom. Processing is serialized across runs, keeping Clothsy polling at approximately one request per 2.5 seconds. Live jobs pause polling after twenty minutes (Clothsy renders have been reported to take 10–17 minutes) and offer **Keep checking** without starting another try-on. Rate-limit and transient polling failures back off.

Each garment uses `${requestId}-${index}` and each chain `${requestId}-outfit-${index}` as its `Idempotency-Key`. Repeated batch IDs return the saved run; a changed request with the same ID is refused. Browser retries after a failed start preserve the same request ID. Cache entries use SHA-256 of person bytes plus garment identity; chains hash their actual intermediate image bytes. Successful result files are copied byte-for-byte, preserving AI metadata, to `server/data/cache/`, with a JSON metadata index. Local result images and thumbnails keep canvas exports on the same origin.

Before live batch admission, the server checks account credits. `/api/credits` caches balance reads for 30 seconds; admission refreshes the balance. Budget reservations prevent concurrent oversubscription. `server/data/budget.json` persists every start attempt *before* sending it: an uncertain network response consumes a conservative local budget slot even if Clothsy never accepted it. Accepted starts append JSON lines to `.hack/credits.log`: time, kind, garment title, Clothsy ID, idempotency key and last known credits. The account balance in the log is an estimate; failed Clothsy jobs may refund credits. Do not delete budget state to bypass the cap. A start that Clothsy refuses before accepting it (for example 502 START_FAILED, which uses no credit) releases its budget slot. Starts refused with 429/500/502/503 are retried up to three times with the same Idempotency-Key.

## Demo results: honest seeding

The repository includes two real Clothsy AI results for the bundled sample person: the cropped denim jacket, and the same jacket combined with black wide-leg trousers. Demo mode replays these results with zero credits. The demo's standalone trousers card reuses the complete outfit and labels that reuse. Categories without a saved result show an explicit unchanged-photo placeholder. Saved demo images are only replayed by demo mode; they are not added to the live cache.

To seed real replay after your own authorized live test:

1. Use the bundled sample person with sample garments in live mode. Include outfits if you want chain fixtures.
2. Run `npm run seed-demo`. This is an **offline** copy from successful disk cache results for the sample person into `public/demo/`.
3. Review and include `public/demo/manifest.json` and copied JPGs in your own commit. Only share images you have permission to publish.

The manifest records `personHash`, `garmentIdentity`, `category`, optional `combo` (`top-ID+bottom-ID`), `file`, source and Clothsy ID. Demo prefers exact sample matches, then a category match with the same single/chained type. Non-matching photos show **Demo preview (cached sample result)**. Missing categories remain explicit unchanged-photo placeholders. Demo never contacts Clothsy, including the credits endpoint. `TRYON_MODE=demo npm start` forces this behavior.

## Retailer widget

```html
<script src="https://HOST/widget.js" defer></script>
<div data-fitcheck-tryon
     data-product-image="https://shop.example/p.jpg"
     data-product-title="Linen shirt"
     data-product-category="top"></div>
```

The secret-free widget opens a new tab with `?embed=1&product=...&title=...&category=...`. Buttons inserted later are detected with MutationObserver. The app has copyable embed code and a working fake storefront in **For retailers**; `/demo-store` loads the same app and preview. A shopper still gives consent and reviews costs. Product URLs must be direct public HTTPS JPEG/PNG images, default port, no credentials or redirects. Export thumbnails use a server-side public-IPv4-only fetch with DNS pinning, a 12-second timeout and a 4 MB limit.

## Architecture and endpoints

- `src/main.jsx`, `src/style.css`: responsive React client, browser JPEG resizing (1600px maximum, EXIF dropped), accessible native compare sliders and canvas cards.
- `server/clothsy.js`: injectable fetch wrapper, stable error mapping and image validation.
- `server/engine.js`: quotes, queue, cached jobs, polling and chained outfits.
- `server/cache.js`, `credits.js`, `demo.js`: persistence, budget/audit log and replay.
- `server/remote-image.js`: bounded same-origin retailer thumbnails.
- `public/widget.js`: retailer script without secrets.

| Endpoint | Purpose |
| --- | --- |
| `GET /api/config` | Catalog, mode, budget and demo-seed status |
| `GET /api/credits?mode=demo` | Cached balance; no Clothsy call in demo |
| `POST /api/quote` | Multipart cost estimate, no Clothsy call |
| `POST /api/runs` | Multipart batch creation |
| `GET /api/runs/:id` | Current per-garment/outfit states |
| `POST /api/runs/:id/resume` | Continue paused polling without a new start |
| `GET /api/thumbnails/:key` | Registered product thumbnail, no arbitrary URL parameter |
| `GET /results/:hash.jpg` | Local cached image bytes |

Quote/run multipart fields: `consent=true`, `requestId` (8–80 letters/digits/underscore/hyphen), `mode=demo|live`, `outfits=true|false`, `samplePerson=true|false`, optional `person` file, `garments` JSON array (1–6). Garment entries use `sample` ID or `title`, `category`, and either `url` or a `garment-{index}` file.

## Privacy and operational limits

Consent is required before any photo request leaves the browser. User photos live in memory during processing; Clothsy deletes uploaded photos within 35 days. Result images, garment thumbnails, run metadata and audit/budget files persist on this server. Demo-seeded files are public. There is no automatic local retention deletion; operate on a trusted hackathon installation and remove saved images when appropriate.

This MVP is a **single-process, single-install** application. The global queue and budget reservations are process-local; don't run multiple replicas against the same files. It has same-origin API checks but no user accounts or production rate limiter. Deploy with access control before sharing live-credit access publicly. Run IDs are unguessable browser-generated UUIDs.

Active polling cannot automatically resume after a server restart; saved progress and accepted IDs survive, and repeat batch IDs return that progress without creating extra jobs. Complete cache entries and budget remain valid. Finish active jobs before restarting. URLs are treated as garment identity; if a retailer changes bytes behind an unchanged URL, a cached result can be stale.

## Public static demo

Build the normal local application with `npm run build`. A normal build clears `dist`, so build the static version afterwards:

```sh
npm run build:static
# For GitHub Pages:
STATIC_BASE=/fitcheck-closet/ npm run build:static
```

Publish only the contents of `dist/static-demo/`. This version runs entirely in the browser, replays saved results, and contains neither the server nor an API key. It cannot consume Clothsy credits.

## Verification

`npm test` uses Node's built-in test runner and mocked services. It covers API errors, idempotency, caching, budget limits, chained outfits, stopping after a failed try-on, bundled demo results, and image validation. Tests do not call Clothsy.

## Current status (2026-12-31)

Live integration was verified with Clothsy on December 31, 2026: one jacket try-on and one chained trousers try-on using the jacket result. Both saved results are bundled in `public/demo/`. See [DEVPOST.md](DEVPOST.md) for the project description.

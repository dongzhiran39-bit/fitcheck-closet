# FitCheck Closet MVP changes

Built a React/Vite fashion-editorial client and Express API with server-only Clothsy fetch integration, consent, browser JPEG resizing, six sample garments, uploaded/URL garments, multi-select, up to three outfit combinations, chained top + bottom try-ons, before/after sliders, PNG cards, retailer widget and live store preview.

Added disk result caching, SHA-256 identities, idempotency keys, account preflight, persisted installation budget (default 6), credit audit JSON lines, serialized processing, friendly errors, 3-minute polling pause/resume and same-origin image serving. Demo uses realistic task latency, exact/category replay and an honest original-photo placeholder when no real fixture exists. Added an offline seed command for successful sample-person results.

## Run

- `npm install --cache .npm-cache`
- `npm run dev`: http://localhost:5173, server 8787; reads .env without dotenv.
- `npm run build && npm start`: production on http://localhost:8787.
- `TRYON_MODE=demo npm start`: force zero-credit demo.
- `npm run seed-demo`: offline import of saved sample-person Clothsy results.

## Verification

- `npm test`: 13/13 tests pass, all fetch mocked. Includes explicit intermediate-image chaining, repeat-chain cache reuse, and dress reuse checks.
- `npm run build`: BLOCKED — npm registry DNS EAI_AGAIN; escalation automatically rejected; Vite unavailable.
- Real Clothsy requests: ZERO, including GET /account. No credits spent.
- No git commit made. Key never read into source, printed, or sent to client. .env remains ignored.

## Known gaps

- No actual Clothsy fixture images were supplied. Demo is functional but shows explicit unchanged-photo placeholders until authorized live results are seeded. Never fabricated real try-on results.
- Build and browser visual verification need installed dependencies; unavailable in this network-restricted session.
- Active in-memory jobs pause permanently on server restart; saved progress, cache, budget and audit logs survive. Same batch IDs will not start duplicates.
- Single-process hackathon deployment; add authentication, request quotas and local retention policy for public production use.
- URL garment identity does not detect content changing at the same URL.

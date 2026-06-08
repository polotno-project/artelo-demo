# Design — "Order print" flow

**Date:** 2026-06-08
**Status:** Approved, pending implementation plan

## Goal

Add the one-click order flow that turns the current Polotno canvas into a real
(test-mode) Artelo print order: **export canvas → upload image to a public URL →
`POST /orders/create` (`isTestOrder: true`) → show the returned order status.**

This is the piece called out as "not yet implemented" in `CLAUDE.md`. The editor
and the fixed-size constraint already exist; this design only adds the order flow
and the serverless backend that holds the Artelo key.

## Scope

In scope:
- Client "Order print" button + a small status dialog (progress + final status).
- A Cloudflare Worker backend: holds the Artelo key, proxies the image upload to
  R2, and proxies `POST /orders/create`.
- README covering what it is, the flow, and how to run.

Out of scope (per `CLAUDE.md`): auth, real payments, template gallery, polish,
multiple product types, frames/framing services, error-recovery UX beyond
reporting failures. Test mode only (`isTestOrder: true`).

## Decisions (confirmed with user)

| Decision | Choice | Why |
| --- | --- | --- |
| Serverless backend | **Cloudflare Workers** | Native R2 binding (no S3 keys), free 100k req/day, key as encrypted secret, one ecosystem with the existing R2 bucket. |
| Image → R2 | **Worker proxies the upload** | Simplest: client POSTs PNG to the Worker; Worker writes to R2 via binding. No S3 presigning. A 3000×3000 PNG is well under the 100 MB Worker body limit. |
| Order recipient + prices | **Hardcoded dummy recipient** | Matches test-mode/one-happy-path scope; truly one-click. |
| Product type | **`IndividualArtPrint`, unframed** | Single product type only; frames out of scope. |

## Architecture

Three pieces: the client order flow, the Cloudflare Worker, and config/secrets.

### 1. Client order flow — `src/order/`

- **`src/order/orderPrint.js`** (pure-ish orchestration, no React):
  `orderPrint(store, { apiBase, onStep })` runs three steps, reporting progress
  via `onStep(step)`:
  1. **Export** — `await store.toBlob({ pageId: store.activePage.id, mimeType:
     'image/png', dpi: 300, dpiMetadata: 'always' })`. The canvas is already at
     print pixels (e.g. 3000×3000 px = 10×10 in @ 300 DPI), so the default
     `pixelRatio: 1` yields a true 300-DPI PNG. `dpi: 300, dpiMetadata: 'always'`
     embeds the resolution tag so Artelo's DPI check passes cleanly.
  2. **Upload** — `POST {apiBase}/upload` with the PNG blob as the raw body
     (`Content-Type: image/png`) → `{ url }`.
  3. **Order** — read the active page's persisted SKU spec via the existing
     `getActiveSelection(store)` (`custom.arteloSize` + `arteloOrientation`),
     then `POST {apiBase}/order` with `{ imageUrl: url, size, orientation }` →
     the Artelo order object.
  Returns the order object; throws with a readable message on any step failure.
- **`src/order/OrderButton.jsx`** (MobX `observer`, Blueprint):
  a button rendered in the editor that opens a Blueprint `Dialog`. The dialog
  shows the current step (Exporting → Uploading → Ordering), then the returned
  order **id + status** on success, or the error message on failure. One
  "Order print" action; no retry UX.
- **`src/Editor.jsx`** mounts `<OrderButton store={store} />` (e.g. above the
  `Toolbar` or in the side area). `apiBase` comes from
  `import.meta.env.VITE_API_BASE || '/api'`.

### 2. Cloudflare Worker — `worker/`

A standalone subproject (its own `package.json` + wrangler toolchain), kept out
of the Vite build.

- **`worker/src/index.js`** — a `fetch` handler that routes on method + path and
  always answers CORS preflight:
  - `OPTIONS *` → 204 with permissive CORS headers (so a deployed frontend on a
    different origin works; in dev the Vite proxy makes calls same-origin).
  - `POST /api/upload` → `key = 'orders/' + crypto.randomUUID() + '.png'`;
    `await env.BUCKET.put(key, request.body, { httpMetadata: { contentType:
    'image/png' } })`; returns `{ url: env.PUBLIC_BASE_URL + '/' + key }`.
  - `POST /api/order` → reads `{ imageUrl, size, orientation }`, builds the
    Artelo payload (below), calls
    `fetch('https://www.artelo.io/api/open/orders/create', { method: 'POST',
    headers: { Authorization: 'Bearer ' + env.ARTELO_API_KEY, 'Content-Type':
    'application/json' }, body })`, and returns Artelo's status code + JSON body
    back to the client.
  - Anything else → 404 JSON.
- **`worker/wrangler.toml`**:
  ```toml
  name = "artelo-order-proxy"
  main = "src/index.js"
  compatibility_date = "2026-06-08"

  [[r2_buckets]]
  binding = "BUCKET"
  bucket_name = "artelo-demo"

  [vars]
  PUBLIC_BASE_URL = "https://pub-90f01d310f5442db871a6d50fd15aaef.r2.dev"
  # ARTELO_API_KEY is a secret — set via `wrangler secret put`, never here.
  ```
- **`worker/package.json`** — `wrangler` devDependency + scripts:
  `dev` → `wrangler dev --remote`, `deploy` → `wrangler deploy`.
- **`worker/.dev.vars.example`** — documents `ARTELO_API_KEY=...` for local dev.
  Real `worker/.dev.vars` is gitignored.

### 3. Artelo payload (server-side, never built from a client-supplied key)

```jsonc
{
  "orderId":   "<crypto.randomUUID()>",
  "createdAt": "<new Date().toISOString()>",
  "currency":  "USD",
  "customerAddress": {            // hardcoded dummy test recipient
    "name": "Test Recipient", "street1": "123 Demo St",
    "city": "Miami", "state": "Florida", "zipcode": "33101", "country": "US"
  },
  "items": [{
    "orderItemId": "<crypto.randomUUID()>",
    "quantity": 1,
    "unitPrice": 0,
    "productInfo": {
      "catalogProductId": "IndividualArtPrint",   // single product type, unframed
      "size":        "<from custom.arteloSize, e.g. x10x10>",
      "orientation": "<from custom.arteloOrientation, null for square>",
      "designs": [{ "sourceImage": { "url": "<R2 public url>" } }]
    }
  }],
  "total": 0,
  "isTestOrder": true
}
```

- `size`/`orientation` come straight from the persisted page `custom` — the same
  values `applyProduct()` writes. The `size` enum (`x10x10`, …) already matches
  Artelo's catalog verbatim.
- Frame attributes (`frameColor`, `includeFramingService`, …) are omitted — frames
  are out of scope.
- `unitPrice`/`total` are nominal placeholders (required numbers; ignored because
  the order is created with "Ignored" status in test mode).
- The Worker validates that `size` is one of the known Artelo sizes and that
  `imageUrl` is under `PUBLIC_BASE_URL` before forwarding (cheap guardrails so the
  proxy can't be used to submit arbitrary payloads).

## Data flow

```
[Editor] --click Order print-->
  store.toBlob({ pageId, mimeType:'image/png', dpi:300 })   // 3000×3000 PNG
  --POST /api/upload (PNG bytes)--> [Worker] env.BUCKET.put() --> { url }
  --POST /api/order { url, size, orientation }--> [Worker]
        build payload (dummy recipient, isTestOrder:true, Bearer ARTELO_API_KEY)
        --POST artelo.io/api/open/orders/create--> [Artelo]
        <-- order { id, status:"Ignored" } --
  <-- order status --
[Editor] status dialog shows id + status
```

## Config & secrets

| Name | Where | Value / source |
| --- | --- | --- |
| `ARTELO_API_KEY` | Worker secret (`wrangler secret put`) + local `worker/.dev.vars` | Provided by user; **never** in client or repo. |
| `BUCKET` | `wrangler.toml` r2 binding | bucket `artelo-demo`. |
| `PUBLIC_BASE_URL` | `wrangler.toml` var | `https://pub-90f01d310f5442db871a6d50fd15aaef.r2.dev` (public access already enabled). |
| `VITE_API_BASE` | frontend `.env` (optional) | defaults to `/api` (Vite dev proxy → `localhost:8787`). |

`.gitignore` additions: `worker/.dev.vars`, `worker/.wrangler/`, `worker/node_modules`.

## Dev / run workflow

The critical constraint: **Artelo (an external server) must be able to GET the
uploaded image**, so R2 writes must hit the *real* bucket, not wrangler's local
simulation.

1. Terminal 1: `cd worker && npm install && npx wrangler dev --remote`
   → Worker on `http://localhost:8787`; R2 writes go to the real `artelo-demo`
   bucket; uploaded image is publicly reachable at `PUBLIC_BASE_URL/...`.
2. Terminal 2 (repo root): `npm run dev` → Vite on `:5173`. A Vite proxy maps
   `/api` → `http://localhost:8787` so client calls are same-origin in dev.
3. Click **Order print** → full flow runs.

Hosted demo: `cd worker && npx wrangler deploy` (free), set `VITE_API_BASE` to the
deployed Worker URL, then `npm run build`.

`vite.config.js` gains a dev `server.proxy` entry for `/api`.

## Error handling

Minimal, per scope: each step is wrapped; the Worker returns a non-2xx JSON
`{ error }` on failure; the client surfaces the message in the status dialog. No
retries, no recovery flow.

## Verification (no test runner)

Run both processes, click **Order print**, and confirm:
- The R2 object exists and is publicly fetchable at the returned URL.
- Artelo returns an order with **"Ignored"** status (test-mode marker).
- The status dialog shows the order id + status.
- `npm run build` still passes.

## Files

New:
- `src/order/orderPrint.js`
- `src/order/OrderButton.jsx`
- `worker/src/index.js`
- `worker/wrangler.toml`
- `worker/package.json`
- `worker/.dev.vars.example`
- `README.md` (or update if present)
- `.claude/order-print-flow/PROGRESS.md`

Modified:
- `src/Editor.jsx` (mount `OrderButton`)
- `vite.config.js` (`/api` dev proxy)
- `.gitignore` (worker dev artifacts)
- `.env.example` (optional `VITE_API_BASE`)

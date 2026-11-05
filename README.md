# Artelo × Polotno — one-click print order demo

[Artelo](https://artelo.co) is a print-on-demand API that lets you place real orders against a product catalogue. [Polotno](https://polotno.com) is a JavaScript library for building canvas-based design editors and creative automation.

Design on a Polotno canvas locked to a real Artelo product size, then place a
real (test-mode) Artelo print order in one click: export → upload to Cloudflare
R2 → `POST /orders/create` (`isTestOrder: true`) → show the order status.

## Flow

Editor → export a 300-DPI PNG (`store.toBlob`) → POST to the Worker → the Worker
puts the image in R2 and returns its public URL → the Worker POSTs the Artelo
order with the secret API key → the order status is shown in the editor.

The Artelo API key lives only in the Cloudflare Worker (as a secret); it never
reaches the browser.

## Prerequisites

- Node 20+
- A Polotno key (free: https://polotno.com/login/)
- A Cloudflare account with an R2 bucket (`artelo-demo`) that has public access
  enabled, and `wrangler login` completed
- An Artelo API key

## Setup

1. `npm install`
2. `cp .env.example .env` and set `VITE_POLOTNO_KEY`
3. `cd worker && npm install`
4. `cp .dev.vars.example .dev.vars` and set `ARTELO_API_KEY`

## Run (two terminals)

The Worker also serves the built frontend in production (see Deploy), so its
`[assets]` config makes `wrangler dev` expect a `dist/` directory. Build it once:

```bash
npm run build      # creates dist/ — only needed once for local dev
```

Then, in two terminals:

- Worker: `cd worker && npm run dev`   # wrangler dev --remote → :8787
- Editor: `npm run dev`                 # Vite → :5173 (proxies /api → :8787)

Open http://localhost:5173 — Vite serves the live, hot-reloading editor; the
built copy the Worker holds is only there to satisfy its assets binding. Pick a
size, design, and click **Order print**.

> The Worker runs with `--remote` so uploads land in the real R2 bucket and
> Artelo can fetch the public image URL.

## Deploy to Cloudflare (one Worker serves the editor + API)

A single Worker hosts the built SPA *and* runs the `/api/*` routes, so the editor
and the API share one origin — no CORS, and `/api` works in production exactly as
in dev. Static asset loads are free; only `/api/*` counts as Worker invocations.

```bash
npm run build                              # → dist/  (leave VITE_API_BASE as /api)
cd worker
npx wrangler secret put ARTELO_API_KEY     # once; stored encrypted in Cloudflare
npx wrangler deploy                        # uploads the Worker + dist/ + the R2 binding
```

The editor and `/api/*` are then served at
`https://artelo-order-proxy.<your-subdomain>.workers.dev`. Redeploy with
`npm run build && (cd worker && npx wrangler deploy)`.

The unified routing lives in `worker/wrangler.toml`:

```toml
[assets]
directory = "../dist"
not_found_handling = "single-page-application"  # SPA fallback to index.html
run_worker_first = [ "/api/*" ]                 # only /api/* invokes the Worker
```

Notes:
- Add your deployed domain in the Polotno dashboard — the Polotno key is
  domain-restricted, or the editor's API-backed panels won't load.
- R2 / `PUBLIC_BASE_URL` are unchanged: uploads still land in `artelo-demo` and
  Artelo fetches the image from `pub-…r2.dev`.

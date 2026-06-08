# Artelo × Polotno — one-click print order demo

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
- A Polotno key (free: https://polotno.com/cabinet/)
- A Cloudflare account with an R2 bucket (`artelo-demo`) that has public access
  enabled, and `wrangler login` completed
- An Artelo API key

## Setup

1. `npm install`
2. `cp .env.example .env` and set `VITE_POLOTNO_KEY`
3. `cd worker && npm install`
4. `cp .dev.vars.example .dev.vars` and set `ARTELO_API_KEY`

## Run (two terminals)

- Worker: `cd worker && npm run dev`   # wrangler dev --remote → :8787
- Editor: `npm run dev`                 # Vite → :5173 (proxies /api → :8787)

Open http://localhost:5173, pick a size, design, and click **Order print**.

> The Worker runs with `--remote` so uploads land in the real R2 bucket and
> Artelo can fetch the public image URL.

## Deploy (optional)

- `cd worker && wrangler secret put ARTELO_API_KEY && npm run deploy`
- Set `VITE_API_BASE=<deployed-worker-url>/api`, then `npm run build`.

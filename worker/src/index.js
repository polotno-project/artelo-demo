import { handleUpload } from './upload.js';
import { handleOrder } from './order.js';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

// Re-emits a Response with permissive CORS headers so a deployed frontend on a
// different origin can call the Worker (in dev the Vite proxy makes it moot).
function withCors(res) {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
  return new Response(res.body, { status: res.status, headers });
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS });
    }
    const { pathname } = new URL(request.url);
    try {
      if (request.method === 'POST' && pathname === '/api/upload') {
        return withCors(await handleUpload(request, env));
      }
      if (request.method === 'POST' && pathname === '/api/order') {
        return withCors(await handleOrder(request, env));
      }
      return withCors(Response.json({ error: 'Not found' }, { status: 404 }));
    } catch (err) {
      return withCors(
        Response.json({ error: String(err?.message || err) }, { status: 500 })
      );
    }
  },
};

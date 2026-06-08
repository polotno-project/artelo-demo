import { buildArteloPayload, isValidSize } from './payload.js';

const ARTELO_ORDERS_URL = 'https://www.artelo.io/api/open/orders/create';

// Handles POST /api/order — validates the SKU spec, builds the Artelo payload,
// and forwards it with the secret API key. Passes Artelo's status + body back.
export async function handleOrder(request, env) {
  const { imageUrl, size, orientation } = await request.json();

  if (!imageUrl || !imageUrl.startsWith(env.PUBLIC_BASE_URL)) {
    return Response.json(
      { error: 'imageUrl must be an uploaded R2 URL' },
      { status: 400 }
    );
  }
  if (!isValidSize(size)) {
    return Response.json({ error: `Unknown Artelo size: ${size}` }, { status: 400 });
  }

  const payload = buildArteloPayload({ imageUrl, size, orientation });
  const arteloRes = await fetch(ARTELO_ORDERS_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.ARTELO_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const body = await arteloRes.text();
  return new Response(body, {
    status: arteloRes.status,
    headers: {
      'Content-Type': arteloRes.headers.get('Content-Type') || 'application/json',
    },
  });
}

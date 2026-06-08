import { getActiveSelection } from '../artelo/products';

// Orchestrates the order flow for the active page:
//   1. export a 300-DPI PNG (the canvas is already at print pixels),
//   2. upload it to R2 through the Worker,
//   3. place the Artelo test order.
// `onStep` reports progress: 'exporting' | 'uploading' | 'ordering'.
// Resolves to { order, imageUrl, product, orientation } so the UI can render a
// receipt (the order, the uploaded print preview, and the chosen SKU); throws
// with a readable message on failure.
export async function orderPrint(store, { apiBase = '/api', onStep = () => {} } = {}) {
  const { product, orientation } = getActiveSelection(store);
  if (!product) throw new Error('No Artelo product selected for this page.');

  onStep('exporting');
  // The canvas is already sized at inches × 300 px (e.g. 3000×3000 for 10×10 in),
  // so the exported PNG's pixel dimensions ARE the 300-DPI print resolution —
  // Artelo derives DPI from pixels ÷ product size, not from embedded metadata.
  // (Polotno 2.41.1's toBlob ignores dpi/dpiMetadata; only toDataURL embeds them.)
  const blob = await store.toBlob({
    pageId: store.activePage.id,
    mimeType: 'image/png',
  });

  onStep('uploading');
  const uploadRes = await fetch(`${apiBase}/upload`, {
    method: 'POST',
    headers: { 'Content-Type': 'image/png' },
    body: blob,
  });
  if (!uploadRes.ok) throw new Error(`Upload failed: ${await readError(uploadRes)}`);
  const { url } = await uploadRes.json();

  onStep('ordering');
  const orderRes = await fetch(`${apiBase}/order`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageUrl: url,
      size: product.id,
      orientation: product.square ? null : orientation,
    }),
  });
  if (!orderRes.ok) throw new Error(`Order failed: ${await readError(orderRes)}`);
  const order = await orderRes.json();
  return { order, imageUrl: url, product, orientation: product.square ? null : orientation };
}

// Best-effort extraction of a human-readable error from a failed Response.
async function readError(res) {
  try {
    const data = await res.json();
    return data.error || JSON.stringify(data);
  } catch {
    return `HTTP ${res.status}`;
  }
}

// Handles POST /api/upload — streams the request body (a PNG) straight into R2
// via the binding and returns its public URL. No S3 presigning required.
export async function handleUpload(request, env) {
  if (!request.body) {
    return Response.json({ error: 'Empty body' }, { status: 400 });
  }
  const key = `orders/${crypto.randomUUID()}.png`;
  await env.BUCKET.put(key, request.body, {
    httpMetadata: { contentType: 'image/png' },
  });
  return Response.json({ url: `${env.PUBLIC_BASE_URL}/${key}` });
}

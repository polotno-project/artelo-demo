// Builds the Artelo `POST /orders/create` request body for a single design.
// Pure function (no env, no I/O) so it is trivial to reason about and verify.

// The Artelo `size` enum we support (mirrors src/artelo/products.js).
const VALID_SIZES = ['x4x4', 'x5x5', 'x6x6', 'x8x8', 'x10x10', 'x12x12', 'x14x14'];

export const isValidSize = (size) => VALID_SIZES.includes(size);

// Hardcoded dummy recipient — test orders only (isTestOrder: true).
const TEST_RECIPIENT = {
  name: 'Test Recipient',
  street1: '123 Demo St',
  city: 'Miami',
  state: 'Florida',
  zipcode: '33101',
  country: 'US',
};

// `id`/`nowISO` are injected so the builder stays pure and deterministic in tests.
export function buildArteloPayload(
  { imageUrl, size, orientation },
  id = () => crypto.randomUUID(),
  nowISO = () => new Date().toISOString()
) {
  return {
    orderId: id(),
    createdAt: nowISO(),
    currency: 'USD',
    customerAddress: TEST_RECIPIENT,
    items: [
      {
        orderItemId: id(),
        quantity: 1,
        unitPrice: 0,
        productInfo: {
          catalogProductId: 'IndividualArtPrint',
          size,
          // Artelo's create-order schema requires a Vertical|Horizontal enum here
          // (it rejects null even though orientation is "not relevant" for square
          // gallery products). Square images are symmetric, so default to Vertical.
          orientation: orientation || 'Vertical',
          // Required SKU attribute. We don't sell frames (out of scope), and
          // 'Unframed' is Artelo's explicit no-frame value.
          frameColor: 'Unframed',
          // An unframed IndividualArtPrint is a paper print, so Artelo requires a
          // real paper stock here (it rejects null/absent). Hardcoded default for
          // this demo — 'ArchivalMatteFineArt' is a standard fine-art matte stock.
          paperType: 'ArchivalMatteFineArt',
          designs: [{ sourceImage: { url: imageUrl } }],
        },
      },
    ],
    total: 0,
    isTestOrder: true,
  };
}

// Single source of truth for Artelo's fixed print products.
//
// Source: Artelo API — Product Object
// https://www.artelo.io/artelo-api/documentation/product-sets/product-object
//   size:        x4x4 | x5x5 | x6x6 | x8x8 | x10x10 | x12x12 | x14x14
//   orientation: Vertical | Horizontal  ("not relevant for gallery products")
//
// The size enum encodes inches as `x{W}x{H}` (e.g. x10x10 -> 10×10 in). Every
// catalogued size is square, so orientation has no effect on canvas dimensions
// today — the toggle below only ever appears if a non-square size is added.
//
// The canvas must match a real product exactly or the export won't map. Every
// product is printed at 300 DPI, so the canvas dimensions are `inches * 300`
// (e.g. 10×10 in -> 3000×3000 px), which always clears Artelo's 150 DPI check.

export const DPI = 300;

export const inToPx = (inches) => Math.round(inches * DPI);

// Artelo's `orientation` enum.
export const ORIENTATION = { VERTICAL: 'Vertical', HORIZONTAL: 'Horizontal' };

// Each entry is one fixed Artelo `size`, measured in inches.
//  - `id`     is the verbatim Artelo `size` enum value (maps the export to a SKU).
//  - `square` products are orientation-agnostic.
//  - rectangular products (none in the current catalog) would omit `square` and
//    declare both edges in any order; orientation then decides width vs height.
export const ARTELO_PRODUCTS = [
  { id: 'x4x4', label: '4 × 4 in', w: 4, h: 4, square: true },
  { id: 'x5x5', label: '5 × 5 in', w: 5, h: 5, square: true },
  { id: 'x6x6', label: '6 × 6 in', w: 6, h: 6, square: true },
  { id: 'x8x8', label: '8 × 8 in', w: 8, h: 8, square: true },
  { id: 'x10x10', label: '10 × 10 in', w: 10, h: 10, square: true },
  { id: 'x12x12', label: '12 × 12 in', w: 12, h: 12, square: true },
  { id: 'x14x14', label: '14 × 14 in', w: 14, h: 14, square: true },
  // Should Artelo add rectangular sizes, list them here with the verbatim enum
  // id and native edges in inches; the Vertical/Horizontal toggle then appears
  // automatically. For example:
  // { id: 'x8x10', label: '8 × 10 in', w: 8, h: 10 },
];

export const DEFAULT_PRODUCT_ID = 'x10x10';
export const DEFAULT_ORIENTATION = ORIENTATION.VERTICAL;

export const getProductById = (id) =>
  ARTELO_PRODUCTS.find((product) => product.id === id);

// Resolves a product + orientation into concrete canvas dimensions.
export function resolveDimensions(product, orientation = DEFAULT_ORIENTATION) {
  const longEdge = Math.max(product.w, product.h);
  const shortEdge = Math.min(product.w, product.h);

  let wIn;
  let hIn;
  if (product.square) {
    wIn = product.w;
    hIn = product.h;
  } else if (orientation === ORIENTATION.HORIZONTAL) {
    wIn = longEdge;
    hIn = shortEdge;
  } else {
    wIn = shortEdge;
    hIn = longEdge;
  }

  return { wIn, hIn, wPx: inToPx(wIn), hPx: inToPx(hIn) };
}

// Finds the product whose print size matches the given canvas dimensions, in
// either orientation. Used to highlight the active size before any selection is
// persisted (e.g. right after the canvas is first initialized).
export function findProductBySize(wPx, hPx) {
  return ARTELO_PRODUCTS.find((product) => {
    const vertical = resolveDimensions(product, ORIENTATION.VERTICAL);
    const horizontal = resolveDimensions(product, ORIENTATION.HORIZONTAL);
    return (
      (vertical.wPx === wPx && vertical.hPx === hPx) ||
      (horizontal.wPx === wPx && horizontal.hPx === hPx)
    );
  });
}

// Applies a fixed product to the canvas:
//  1. locks the unit/DPI to inches @ 300 DPI (print metrics for the UI),
//  2. resizes the canvas to the product's exact print dimensions,
//  3. refits the existing design via magic resize (3rd arg of setSize),
//  4. records the chosen Artelo `size`/`orientation` on every page so the export
//     can map back to a real SKU. Orientation is null for (square) gallery
//     products, mirroring the API ("not relevant for gallery products").
export function applyProduct(store, product, orientation = DEFAULT_ORIENTATION) {
  if (!product) return;
  const { wPx, hPx } = resolveDimensions(product, orientation);

  store.setUnit({ unit: 'in', dpi: DPI });
  // The third argument enables "magic resize": existing elements are scaled and
  // repositioned proportionally so the design refits the new canvas.
  store.setSize(wPx, hPx, true);

  store.pages.forEach((page) =>
    page.set({
      custom: {
        ...page.custom,
        arteloSize: product.id,
        arteloOrientation: product.square ? null : orientation,
      },
    })
  );
}

// Resolves which product/orientation the canvas is currently on. Prefers the
// `size` persisted on the active page, falling back to matching the live canvas.
export function getActiveSelection(store) {
  const page = store.activePage;
  const persistedSize = page?.custom?.arteloSize;
  const product =
    getProductById(persistedSize) || findProductBySize(store.width, store.height) || null;

  const orientation =
    page?.custom?.arteloOrientation ||
    (store.width > store.height ? ORIENTATION.HORIZONTAL : ORIENTATION.VERTICAL);

  return { product, orientation };
}

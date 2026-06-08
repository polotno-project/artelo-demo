import { observer } from 'mobx-react-lite';
import { Button } from '@blueprintjs/core';
import { SectionTab } from 'polotno/side-panel';
import MdAspectRatio from '@meronex/icons/md/MdAspectRatio';

import {
  ARTELO_PRODUCTS,
  ORIENTATION,
  applyProduct,
  getActiveSelection,
  resolveDimensions,
} from './products';

// Custom side panel section that replaces Polotno's free-form "Resize" panel.
// It offers ONLY Artelo's fixed product sizes/orientations — there are no
// arbitrary width/height inputs — so selecting one snaps the canvas to that
// product's exact 300 DPI print dimensions and refits the design.
const SizePanel = observer(({ store }) => {
  const { product: activeProduct, orientation } = getActiveSelection(store);

  return (
    <div style={{ padding: 16, height: '100%', overflowY: 'auto' }}>
      <div style={{ fontWeight: 600, marginBottom: 4 }}>Canvas size</div>

      {ARTELO_PRODUCTS.map((product) => {
        const dims = resolveDimensions(product, orientation);
        const active = activeProduct?.id === product.id;
        return (
          <Button
            key={product.id}
            fill
            active={active}
            intent={active ? 'primary' : 'none'}
            onClick={() => applyProduct(store, product, orientation)}
            style={{ height: 48, marginBottom: 8 }}
          >
            {product.label}
            <span style={{ fontSize: '0.75em', opacity: 0.7, marginLeft: 8 }}>
              {dims.wPx} × {dims.hPx} px
            </span>
          </Button>
        );
      })}

      {/* Orientation toggle — Artelo's Vertical/Horizontal. Only shown for
          non-square sizes (all current gallery sizes are square, so it's
          hidden; the API notes orientation isn't relevant for them). */}
      {activeProduct && !activeProduct.square && (
        <div style={{ marginTop: 16 }}>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>Orientation</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button
              fill
              active={orientation === ORIENTATION.VERTICAL}
              intent={orientation === ORIENTATION.VERTICAL ? 'primary' : 'none'}
              onClick={() => applyProduct(store, activeProduct, ORIENTATION.VERTICAL)}
            >
              Vertical
            </Button>
            <Button
              fill
              active={orientation === ORIENTATION.HORIZONTAL}
              intent={orientation === ORIENTATION.HORIZONTAL ? 'primary' : 'none'}
              onClick={() => applyProduct(store, activeProduct, ORIENTATION.HORIZONTAL)}
            >
              Horizontal
            </Button>
          </div>
        </div>
      )}
    </div>
  );
});

// Keeping the name 'size' means this drops into the exact slot of the default
// Resize tab when we swap it into the sections list.
export const ArteloSizeSection = {
  name: 'size',
  Tab: (props) => (
    <SectionTab name="Size" {...props}>
      <MdAspectRatio />
    </SectionTab>
  ),
  Panel: SizePanel,
};

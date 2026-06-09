import { PolotnoContainer, SidePanelWrap, WorkspaceWrap } from 'polotno';
import { Toolbar } from 'polotno/toolbar/toolbar';
import { PagesTimeline } from 'polotno/pages-timeline';
import { ZoomButtons } from 'polotno/toolbar/zoom-buttons';
import { SidePanel, DEFAULT_SECTIONS } from 'polotno/side-panel';
import { Workspace } from 'polotno/canvas/workspace';

import '@blueprintjs/core/lib/css/blueprint.css';

import { createStore } from 'polotno/model/store';

import { ArteloSizeSection } from './artelo/SizeSection';
import { OrderButton } from './order/OrderButton';
import {
  applyProduct,
  getProductById,
  DEFAULT_PRODUCT_ID,
  DEFAULT_ORIENTATION,
} from './artelo/products';

// The canvas opens with this artwork pre-loaded. It is bundled as a same-origin
// static asset (public/preload/…) instead of loaded from its r2.dev URL on
// purpose: Polotno requests canvas images with crossOrigin="anonymous", but
// r2.dev returns no Access-Control-Allow-Origin header. A cross-origin load
// would fail to render AND taint the canvas, breaking the order-flow export
// (store.toBlob). A same-origin asset avoids both.
const PRELOAD_IMAGE_SRC = '/preload/MonaLisaSquare_1500x.jpg';

const store = createStore({
  // Get a free key at https://polotno.com/cabinet/
  // Set VITE_POLOTNO_KEY in a .env file to override the placeholder below.
  key: import.meta.env.VITE_POLOTNO_KEY || 'YOUR_API_KEY',
  // You can hide the back-link on a paid license, but keeping it
  // helps support the Polotno project.
  showCredit: true,
});

store.addPage();
// Initialize the canvas to a fixed Artelo product so it is never an arbitrary
// size, even on first load.
applyProduct(store, getProductById(DEFAULT_PRODUCT_ID), DEFAULT_ORIENTATION);

// Pre-load the default artwork, filling the (square) canvas. applyProduct's
// magic resize rescales it proportionally on any later product-size change.
store.activePage.addElement({
  type: 'image',
  name: 'Default artwork',
  src: PRELOAD_IMAGE_SRC,
  x: 0,
  y: 0,
  width: store.width,
  height: store.height,
});
// addElement auto-selects the new element; clear it so the canvas opens clean,
// without transform handles on first load.
store.selectElements([]);

// Replace Polotno's free-form "Resize" section (name: 'size') with the Artelo
// fixed-size selector, and promote it to the FIRST tab so picking a product
// size is the first step on load. With no arbitrary width/height inputs — and
// no on-canvas page-resize handles in Polotno — the artboard size is
// effectively locked to real products.
const sections = [
  ArteloSizeSection,
  ...DEFAULT_SECTIONS.filter((section) => section.name !== 'size'),
];

export const Editor = () => {
  return (
    <PolotnoContainer style={{ width: '100vw', height: '100vh' }}>
      <SidePanelWrap>
        <SidePanel store={store} sections={sections} defaultSection="size" />
      </SidePanelWrap>
      <WorkspaceWrap>
        <div
          style={{
            padding: '8px 12px',
            borderBottom: '1px solid #e1e8ed',
            display: 'flex',
            justifyContent: 'flex-end',
          }}
        >
          <OrderButton store={store} />
        </div>
        <Toolbar store={store} downloadButtonEnabled />
        <Workspace store={store} />
        <ZoomButtons store={store} />
        <PagesTimeline store={store} />
      </WorkspaceWrap>
    </PolotnoContainer>
  );
};

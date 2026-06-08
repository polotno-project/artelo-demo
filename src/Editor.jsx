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

// Replace Polotno's free-form "Resize" section (name: 'size') with the Artelo
// fixed-size selector. Reusing the same name keeps it in its original tab slot.
// With no arbitrary width/height inputs — and no on-canvas page-resize handles
// in Polotno — the artboard size is effectively locked to real products.
const sections = DEFAULT_SECTIONS.map((section) =>
  section.name === 'size' ? ArteloSizeSection : section
);

export const Editor = () => {
  return (
    <PolotnoContainer style={{ width: '100vw', height: '100vh' }}>
      <SidePanelWrap>
        <SidePanel store={store} sections={sections} />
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

import { useState } from 'react';
import { observer } from 'mobx-react-lite';
import { Button, Dialog } from '@blueprintjs/core';
import { orderPrint } from './orderPrint';
import './OrderButton.css';

const API_BASE = import.meta.env.VITE_API_BASE || '/api';

// The unframed paper stock the Worker sends (worker/src/payload.js), shown for
// confirmation. Kept in sync by hand — it's a single fixed product for the demo.
const FINISH = 'Unframed · Archival Matte Fine Art';

const STEPS = [
  { key: 'exporting', label: 'Export print file' },
  { key: 'uploading', label: 'Upload to storage' },
  { key: 'ordering', label: 'Place Artelo order' },
];

export const OrderButton = observer(({ store }) => {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [showRaw, setShowRaw] = useState(false);

  const running = !!step;

  const run = async () => {
    setOpen(true);
    setResult(null);
    setError(null);
    setShowRaw(false);
    setStep('exporting');
    try {
      setResult(await orderPrint(store, { apiBase: API_BASE, onStep: setStep }));
    } catch (err) {
      setError(err.message);
    } finally {
      setStep(null);
    }
  };

  const close = () => {
    if (!running) setOpen(false);
  };

  return (
    <>
      <Button intent="primary" icon="shopping-cart" onClick={run} disabled={running}>
        Order print
      </Button>
      <Dialog
        isOpen={open}
        onClose={close}
        className="order-dialog"
        canOutsideClickClose={!running}
        canEscapeKeyClose={!running}
      >
        {running && <RunningView step={step} />}
        {result && (
          <SuccessView
            result={result}
            showRaw={showRaw}
            onToggleRaw={() => setShowRaw((v) => !v)}
            onDone={close}
          />
        )}
        {error && <ErrorView message={error} onRetry={run} onClose={close} />}
      </Dialog>
    </>
  );
});

function RunningView({ step }) {
  const activeIdx = STEPS.findIndex((s) => s.key === step);
  return (
    <div className="order-card order-running">
      <div className="order-running-title">Placing your order…</div>
      <ul className="order-steps">
        {STEPS.map((s, i) => {
          const state = i < activeIdx ? 'done' : i === activeIdx ? 'active' : 'todo';
          return (
            <li key={s.key} className={`order-step is-${state}`}>
              <span className="order-step-dot">{state === 'done' ? '✓' : i + 1}</span>
              <span className="order-step-label">{s.label}</span>
              {state === 'active' && <span className="order-step-spin" />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function SuccessView({ result, showRaw, onToggleRaw, onDone }) {
  const { order, imageUrl, product, orientation } = result;
  // Artelo's order shape isn't contractually fixed, so read defensively and keep
  // the raw response one click away.
  const status = order?.status || order?.data?.status || order?.state || 'Submitted';
  const ref = order?.id || order?.orderId || order?.data?.id || order?.data?.orderId;

  return (
    <div className="order-card order-success">
      <div className="order-hero">
        <svg className="order-check" viewBox="0 0 52 52" aria-hidden="true">
          <circle className="order-check-circle" cx="26" cy="26" r="24" />
          <path className="order-check-mark" d="M15 27 l7.5 7.5 L38 18" />
        </svg>
        <h2 className="order-title">Order placed</h2>
        <p className="order-subtitle">Your print is queued for production</p>
      </div>

      <div className="order-preview">
        <div className="order-frame">
          <img src={imageUrl} alt="Your print" />
        </div>
      </div>

      <dl className="order-receipt">
        <Row k="Product" v="Individual Art Print" />
        {product?.label && <Row k="Size" v={product.label} />}
        <Row k="Finish" v={FINISH} />
        {orientation && <Row k="Orientation" v={orientation} />}
        <Row k="Resolution" v="300 DPI" />
        <div className="order-perf" />
        <Row k="Status" v={<span className="order-tag">{status}</span>} />
        {ref && <Row k="Reference" v={<code>{ref}</code>} />}
      </dl>

      <p className="order-note">Test order — not charged or fulfilled.</p>

      <div className="order-actions">
        <button className="order-link" onClick={onToggleRaw}>
          {showRaw ? 'Hide raw response' : 'View raw response'}
        </button>
        <button className="order-done" onClick={onDone}>
          Done
        </button>
      </div>
      {showRaw && <pre className="order-raw">{JSON.stringify(order, null, 2)}</pre>}
    </div>
  );
}

function ErrorView({ message, onRetry, onClose }) {
  return (
    <div className="order-card order-error">
      <div className="order-error-badge">!</div>
      <h2 className="order-title">Order failed</h2>
      <pre className="order-error-msg">{message}</pre>
      <div className="order-actions">
        <button className="order-link" onClick={onClose}>
          Close
        </button>
        <button className="order-done" onClick={onRetry}>
          Try again
        </button>
      </div>
    </div>
  );
}

function Row({ k, v }) {
  return (
    <div className="order-row">
      <dt>{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}

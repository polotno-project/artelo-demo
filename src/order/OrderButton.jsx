import { useState } from 'react';
import { observer } from 'mobx-react-lite';
import { Button, Dialog, DialogBody, Spinner } from '@blueprintjs/core';
import { orderPrint } from './orderPrint';

const API_BASE = import.meta.env.VITE_API_BASE || '/api';

const STEP_LABEL = {
  exporting: 'Exporting print-resolution image…',
  uploading: 'Uploading to storage…',
  ordering: 'Placing Artelo test order…',
};

export const OrderButton = observer(({ store }) => {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(null);
  const [order, setOrder] = useState(null);
  const [error, setError] = useState(null);

  const run = async () => {
    setOpen(true);
    setOrder(null);
    setError(null);
    setStep('exporting');
    try {
      const result = await orderPrint(store, { apiBase: API_BASE, onStep: setStep });
      setOrder(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setStep(null);
    }
  };

  return (
    <>
      <Button intent="primary" icon="shopping-cart" onClick={run} disabled={!!step}>
        Order print
      </Button>
      <Dialog
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Order print"
        canOutsideClickClose={!step}
        canEscapeKeyClose={!step}
      >
        <DialogBody>
          {step && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Spinner size={20} />
              <span>{STEP_LABEL[step]}</span>
            </div>
          )}
          {order && (
            <div>
              <p style={{ fontWeight: 600 }}>Order placed (test mode).</p>
              <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12, maxHeight: 320, overflow: 'auto' }}>
                {JSON.stringify(order, null, 2)}
              </pre>
            </div>
          )}
          {error && (
            <div style={{ color: '#c23030' }}>
              <p style={{ fontWeight: 600 }}>Order failed</p>
              <p>{error}</p>
            </div>
          )}
        </DialogBody>
      </Dialog>
    </>
  );
});

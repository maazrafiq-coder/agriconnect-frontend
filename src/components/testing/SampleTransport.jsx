// Sample transport on a lab test: the party who arranges the sample books it here, once the quotation is approved.
// Uses the ordinary transport request (pick a transporter, review, send). Nothing is sent without that confirmation.
import { useState } from 'react';
import { Btn } from '../ui';
import T from '../../theme';
import OrderLogisticsDialog from '../orders/OrderLogisticsDialog';

// test: { id, ref, product, status, by, method, transport, preferredId, pickup, deliverTo, labCity, scheduledAt }; viewer: 'REQUESTER' | 'LAB'
export default function SampleTransport({ test, viewer, onChanged, onOpen }) {
  const [open, setOpen] = useState(false);
  const t = test.transport;
  if (test.method !== 'TRANSPORT' || test.by !== viewer) return null;
  const approved = String(test.status).toUpperCase() === 'ASSIGNED';
  const again = t?.status === 'NEEDS_TRANSPORTER';
  if (!t && !approved) return null;
  const orphan = String(test.status).toUpperCase() === 'CANCELLED' && t.status !== 'DELIVERED';
  return (
    <div style={{ marginTop: 8, fontWeight: 400 }}>
      {orphan && <div role="status" style={{ fontSize: 13, color: T.warnText, marginBottom: 6 }}>This test was cancelled but its transport request is still open. Cancel it under Transport if it is no longer needed.</div>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {approved && (!t || again) && <Btn size="sm" onClick={() => setOpen(true)}>{again ? 'Choose another transporter' : 'Request sample transport'}</Btn>}
        {t && <Btn size="sm" variant="secondary" onClick={() => onOpen(t.id)}>View transport</Btn>}
      </div>
      {open && <OrderLogisticsDialog kind="transport" sample={{ ...test, resendId: again ? t.id : null }} onClose={() => setOpen(false)} onChanged={onChanged} />}
    </div>
  );
}

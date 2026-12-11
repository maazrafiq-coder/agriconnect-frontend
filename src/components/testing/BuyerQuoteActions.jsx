import { useState } from 'react';
import { Btn, Modal, ModalFooter } from '../ui';
import { inputStyle } from '../ui/formStyles';
import T from '../../theme';
import { apiApproveTestQuote, apiRejectTestQuote } from '../../lib/api';
import QuoteSummary from './QuoteSummary';
import { latestQuote, rs, dt } from './quoteFormat';

// Buyer-side quotation panel for one testing request (Buyer Portal -> Testing).
export default function BuyerQuoteActions({ request, onChanged }) {
  const [rejecting, setRejecting] = useState(false); const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const q = latestQuote(request.quotes);
  const st = request.status; // lowercase, from the adapter
  if (!q && !request.labRejectReason) return null;

  const run = async (fn) => { setBusy(true); setErr(''); try { await fn(); setRejecting(false); onChanged?.(); } catch (e) { setErr(e.message || 'Something went wrong'); } finally { setBusy(false); } };

  return (
    <div style={{ marginTop: 8 }}>
      {st === 'lab_rejected' && <div role="status" style={{ fontSize: 13, color: T.dangerText }}>The laboratory declined: {request.labRejectReason}</div>}
      {q && <QuoteSummary quote={q} />}
      {st === 'assigned' && q?.status === 'APPROVED' && <div style={{ fontSize: 13, color: T.tealText, marginTop: 6 }}>You approved {rs(q.total)}. The laboratory will arrange sample collection.</div>}
      {st === 'quote_expired' && <div style={{ fontSize: 13, color: T.warnText, marginTop: 6 }}>This quotation expired on {dt(q?.validUntil)}. The laboratory can send a new one.</div>}
      {st === 'quote_rejected' && <div style={{ fontSize: 13, color: T.muted, marginTop: 6 }}>You declined this quotation. Waiting to see whether the laboratory sends a revised one.</div>}
      {st === 'quoted' && (
        <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          <Btn size="sm" disabled={busy} onClick={() => run(() => apiApproveTestQuote(request.id))}>{busy ? '…' : `Approve ${rs(q.total)}`}</Btn>
          <Btn size="sm" variant="secondary" disabled={busy} onClick={() => setRejecting(true)}>Decline quotation</Btn>
        </div>
      )}
      {err && !rejecting && <div role="alert" style={{ color: T.dangerText, fontSize: 13, marginTop: 6 }}>{err}</div>}
      {rejecting && (
        <Modal title="Decline this quotation" onClose={() => setRejecting(false)}>
          <label htmlFor="bq-reason" style={{ fontSize: 12, fontWeight: 600, color: T.muted, display: 'block', marginBottom: 6 }}>Tell the laboratory why (they can send a revised quotation)</label>
          <textarea id="bq-reason" style={{ ...inputStyle, minHeight: 80 }} value={reason} onChange={e => setReason(e.target.value)} />
          {err && <div role="alert" style={{ color: T.dangerText, fontSize: 13, marginTop: 8 }}>{err}</div>}
          <ModalFooter>
            <Btn variant="secondary" onClick={() => setRejecting(false)}>Cancel</Btn>
            <Btn variant="danger" disabled={busy || reason.trim().length < 3} onClick={() => run(() => apiRejectTestQuote(request.id, reason.trim()))}>Decline quotation</Btn>
          </ModalFooter>
        </Modal>
      )}
    </div>
  );
}

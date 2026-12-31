// Proof of payment on an invoice: list, view (fresh signed link each time), attach and remove.
// Buyer attaches while the invoice is open; the seller sees it after the buyer submits payment.
// The server decides who may do what; this only mirrors it.
import { useState, useEffect, useCallback, useRef } from 'react';
import { Btn } from '../ui';
import Icon from '../ui/Icon';
import T from '../../theme';
import {
  apiGetInvoiceEvidence, apiGetInvoiceEvidenceUrl, apiUploadInvoiceEvidence, apiRemoveInvoiceEvidence,
  apiGetPaymentProofs, apiGetPaymentProofUrl, apiUploadPaymentProof, apiRemovePaymentProof,
} from '../../lib/api';
import { EVIDENCE_ACCEPT, evidenceFilesError, fileSizeLabel, stamp } from '../../lib/paymentEvidence';

// kind: omit for a seller invoice; 'transport' | 'lab' | 'warehouse' for the others. role: 'buyer' = whoever pays.
export default function InvoiceEvidence({ invoice, role, kind }) {
  const buyer = role === 'buyer';
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  const canAttach = buyer && ['ISSUED', 'PAYMENT_SUBMITTED'].includes(invoice.status);
  const canRemove = buyer && invoice.status === 'ISSUED';
  const visible = buyer || ['PAYMENT_SUBMITTED', 'PAYMENT_CONFIRMED'].includes(invoice.status) || role === 'admin';

  const load = useCallback(async () => {
    try { setItems(await (kind ? apiGetPaymentProofs(kind, invoice.id) : apiGetInvoiceEvidence(invoice.id))); setError(null); }
    catch (e) { setItems([]); setError(e?.message || 'Could not load the proof of payment.'); }
  }, [invoice.id, kind]);
  useEffect(() => { if (visible) load(); }, [visible, load, invoice.status]);

  if (!visible) return null;
  if (items && items.length === 0 && !canAttach && !error) return null;

  const view = async (ev) => {
    setError(null);
    try { const { url } = await (kind ? apiGetPaymentProofUrl(kind, invoice.id, ev.id) : apiGetInvoiceEvidenceUrl(invoice.id, ev.id)); window.open(url, '_blank', 'noopener,noreferrer'); }
    catch (e) { setError(e?.message || 'Could not open the file.'); }
  };
  const attach = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    const problem = evidenceFilesError(files, items?.length || 0);
    if (problem) { setError(problem); return; }
    if (!files.length) return;
    setBusy(true); setError(null);
    try { await (kind ? apiUploadPaymentProof(kind, invoice.id, files) : apiUploadInvoiceEvidence(invoice.id, files)); await load(); }
    catch (err) { setError(err?.message || 'The upload failed. Try again.'); }
    finally { setBusy(false); }
  };
  const remove = async (ev) => {
    setBusy(true); setError(null);
    try { await (kind ? apiRemovePaymentProof(kind, invoice.id, ev.id) : apiRemoveInvoiceEvidence(invoice.id, ev.id)); await load(); }
    catch (err) { setError(err?.message || 'Could not remove the file.'); }
    finally { setBusy(false); }
  };

  return (
    <div data-testid="invoice-evidence" style={{ marginTop: 8, borderTop: `1px solid ${T.border}`, paddingTop: 8 }}>
      <div style={{ fontSize: 12, fontWeight: 600, color: T.muted, letterSpacing: 0.4, marginBottom: 4 }}>PROOF OF PAYMENT</div>
      {items === null && <div style={{ color: T.muted }}>Loading…</div>}
      {items?.length === 0 && <div style={{ color: T.muted }}>No proof attached yet.</div>}
      {items?.map(ev => (
        <div key={ev.id} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 4 }}>
          <Icon name="document" />
          <span style={{ wordBreak: 'break-word' }}>{ev.fileName}</span>
          <span style={{ color: T.muted, fontSize: 12 }}>{fileSizeLabel(ev.sizeBytes)} · {stamp(ev.uploadedAt)}</span>
          <Btn variant="ghost" size="sm" onClick={() => view(ev)} aria-label={`View ${ev.fileName}`}>View</Btn>
          {canRemove && <Btn variant="ghost" size="sm" disabled={busy} onClick={() => remove(ev)} aria-label={`Remove ${ev.fileName}`}>Remove</Btn>}
        </div>
      ))}
      {canAttach && (
        <div style={{ marginTop: 4 }}>
          <input ref={input} type="file" accept={EVIDENCE_ACCEPT} multiple hidden onChange={attach} data-testid="evidence-input" />
          <Btn variant="ghost" size="sm" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Uploading…' : 'Attach proof'}</Btn>
        </div>
      )}
      {error && <div role="alert" style={{ color: T.danger, marginTop: 4 }}>{error}</div>}
    </div>
  );
}

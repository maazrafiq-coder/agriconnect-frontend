// Invoice actions for one order, shown in the order's Actions area (never inside the details).
//   seller: Issue invoice, Confirm payment received / Not received, Replace invoice, Void
//   buyer : Submit payment
// The server is the authority on every transition; the buttons only mirror it.
import { useState, useEffect } from 'react';
import { Btn, Modal, ModalFooter, LoadingState } from '../ui';
import ConfirmDialog from '../ui/ConfirmDialog';
import T from '../../theme';
import {
  apiGetInvoicePreview, apiIssueInvoice, apiSubmitInvoicePayment, apiSaleConfirmInvoicePayment,
  apiRejectInvoicePayment, apiVoidInvoice, apiReplaceInvoice, apiUploadInvoiceEvidence,
} from '../../lib/api';
import { describeTerms, money } from '../../lib/paymentTerms';
import { EVIDENCE_ACCEPT, evidenceFilesError } from '../../lib/paymentEvidence';

export const ISSUABLE = ['confirmed', 'in_transit', 'delivered', 'completed'];
const input = { width: '100%', padding: '9px 12px', border: `1px solid ${T.border}`, borderRadius: 8, fontSize: 13, fontFamily: 'inherit', boxSizing: 'border-box' };

// Which invoice actions apply right now (also used to decide whether an order needs attention).
export function invoiceActionKeys({ order, role, invoices = [] }) {
  const live = invoices.find(i => i.status !== 'VOID');
  const seller = role === 'seller';
  const keys = [];
  if (seller && !live && ISSUABLE.includes(order.status)) keys.push('issue');
  if (!seller && live?.status === 'ISSUED') keys.push('submit');
  if (seller && live?.status === 'PAYMENT_SUBMITTED') keys.push('confirm', 'reject');
  if (seller && live && ['ISSUED', 'PAYMENT_SUBMITTED'].includes(live.status)) keys.push('replace', 'void');
  return keys;
}

// Step 1: the seller sees exactly what will be issued (nothing is stored yet). Step 2: they tick the box and
// confirm. The preview token ties the confirmation to what was shown, so a changed order is never issued blindly.
function InvoicePreviewDialog({ orderId, onClose }) {
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    apiGetInvoicePreview(orderId).then(p => { if (live) setPreview(p); }).catch(e => { if (live) setError(e?.message || 'Could not load the invoice preview.'); });
    return () => { live = false; };
  }, [orderId]);

  if (error) {
    return (
      <Modal title="Invoice preview" onClose={onClose}>
        <div role="alert" style={{ color: T.dangerText, fontSize: 13, marginBottom: 12 }}>{error}</div>
        <ModalFooter style={{ display: 'flex', justifyContent: 'flex-end' }}><Btn variant="ghost" onClick={onClose}>Close</Btn></ModalFooter>
      </Modal>
    );
  }
  if (!preview) return <Modal title="Invoice preview" onClose={onClose}><LoadingState label="Preparing the invoice preview…" /></Modal>;

  const rows = [
    ...(preview.orderNumber ? [{ label: 'Order', value: preview.orderNumber }] : []),
    { label: 'Buyer', value: preview.buyerName || '—' },
    { label: 'Item', value: preview.itemDescription },
    { label: 'Quantity', value: `${Number(preview.quantity).toLocaleString()} ${preview.unit || ''}`.trim() },
    { label: 'Unit price', value: money(preview.unitPrice) },
    { label: 'Buyer owes (total)', value: money(preview.orderAmount) },
    { label: 'Payment terms', value: preview.termsSummary || describeTerms(null) },
    ...(preview.schedule || []).map(s => ({ label: s.label, value: `${money(s.amount)} - ${s.dueRule}${s.dueDate ? ` (${new Date(s.dueDate).toLocaleDateString('en-GB')})` : ''}` })),
    { label: 'Platform fee (not shown to buyer)', value: `${money(preview.sellerSettlement.platformFee)} (${preview.sellerSettlement.platformFeePct}%)` },
    { label: 'You receive', value: money(preview.sellerSettlement.sellerNet) },
  ];
  return (
    <ConfirmDialog
      title="Review invoice before issuing" confirmLabel="Confirm and issue invoice" confirmingLabel="Issuing…" width={520}
      description="This is what the buyer will receive. Nothing is issued until you confirm."
      rows={rows}
      consequences={['The buyer is notified and receives a PDF for the full order amount.', 'If something is wrong you can void it and issue a corrected one (a new number).']}
      initialState={{ reviewed: false }}
      renderFields={(state, set) => (
        <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13, cursor: 'pointer' }}>
          <input type="checkbox" checked={state.reviewed} onChange={e => set({ reviewed: e.target.checked })} style={{ marginTop: 3 }} />
          <span>I have checked the quantity, price, total and payment terms.</span>
        </label>
      )}
      confirmDisabled={(state) => !state.reviewed}
      onConfirm={() => apiIssueInvoice(orderId, { previewToken: preview.previewToken })}
      success={(inv) => ({ title: 'Invoice issued', reference: inv?.invoiceNumber, message: 'The buyer has been notified.', rows: [{ label: 'Amount due', value: money(inv?.orderAmount ?? preview.orderAmount) }] })}
      onClose={onClose}
    />
  );
}

export default function InvoiceActions({ order, role, invoices = [], onChanged }) {
  const [dialog, setDialog] = useState(null); // { kind, invoice? }
  const raw = order._raw || {};
  const orderId = raw.id || order.id;
  const terms = raw.paymentTermsSnapshot || order.terms || null;
  const total = Number(raw.totalAmount || 0);
  const live = invoices.find(i => i.status !== 'VOID');
  const keys = invoiceActionKeys({ order, role, invoices });
  const close = () => { setDialog(null); onChanged?.(); };

  return (
    <>
      {keys.includes('issue') && <Btn variant="primary" size="sm" onClick={() => setDialog({ kind: 'issue' })}>Issue invoice</Btn>}
      {keys.includes('submit') && <Btn variant="primary" size="sm" onClick={() => setDialog({ kind: 'submit', invoice: live })}>I've paid — submit payment</Btn>}
      {keys.includes('confirm') && <Btn variant="primary" size="sm" onClick={() => setDialog({ kind: 'confirm', invoice: live })}>Confirm payment received</Btn>}
      {keys.includes('reject') && <Btn variant="ghost" size="sm" onClick={() => setDialog({ kind: 'reject', invoice: live })}>Not received</Btn>}
      {keys.includes('replace') && <Btn variant="ghost" size="sm" onClick={() => setDialog({ kind: 'replace', invoice: live })}>Replace invoice</Btn>}
      {keys.includes('void') && <Btn variant="ghost" size="sm" onClick={() => setDialog({ kind: 'void', invoice: live })}>Void</Btn>}

      {dialog?.kind === 'issue' && <InvoicePreviewDialog orderId={orderId} onClose={close} />}
      {dialog?.kind === 'submit' && (
        <ConfirmDialog
          title="Submit your payment" confirmLabel="Submit payment" confirmingLabel="Submitting…"
          description={`You are telling the seller you paid ${money(dialog.invoice.orderAmount)} for ${dialog.invoice.invoiceNumber}. They will check and confirm.`}
          initialState={{ reference: '', note: '', files: [] }}
          renderFields={(state, set) => (
            <>
              <label htmlFor="pay-ref" style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Payment reference *</label>
              <input id="pay-ref" value={state.reference} onChange={e => set({ reference: e.target.value })} placeholder="Bank transfer / cheque / receipt number" style={{ ...input, marginBottom: 8 }} />
              <label htmlFor="pay-note" style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Note (optional)</label>
              <input id="pay-note" value={state.note} onChange={e => set({ note: e.target.value })} style={{ ...input, marginBottom: 8 }} />
              <label htmlFor="pay-proof" style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Proof of payment (optional)</label>
              <input id="pay-proof" type="file" multiple accept={EVIDENCE_ACCEPT} onChange={e => set({ files: Array.from(e.target.files || []) })} style={{ fontSize: 13 }} />
              <div style={{ fontSize: 12, color: T.muted, marginTop: 4 }}>Screenshot, receipt or PDF — JPG, PNG or PDF, up to 5 files of 10 MB. The seller can view it.</div>
            </>
          )}
          validate={(state) => (state.reference.trim().length < 3 ? 'Enter the payment reference (at least 3 characters).' : evidenceFilesError(state.files, 0))}
          onConfirm={async ({ state }) => {
            // Submit first so the payment is on record whatever happens to the upload.
            await apiSubmitInvoicePayment(dialog.invoice.id, { reference: state.reference.trim(), note: state.note.trim() || undefined });
            if (!state.files.length) return { attached: 0 };
            try { await apiUploadInvoiceEvidence(dialog.invoice.id, state.files); return { attached: state.files.length }; }
            catch { return { attached: 0, uploadFailed: true }; }
          }}
          success={(r) => (r?.uploadFailed
            ? { title: 'Payment submitted', message: 'Your payment was submitted, but the proof could not be attached. You can attach it from the invoice in the order details.' }
            : { title: 'Payment submitted', message: r?.attached ? 'The seller has been asked to confirm they received it, and can see your proof of payment.' : 'The seller has been asked to confirm they received it.' })}
          onClose={close}
        />
      )}
      {dialog?.kind === 'confirm' && (
        <ConfirmDialog
          title="Confirm payment received" confirmLabel="Confirm payment" confirmingLabel="Confirming…"
          rows={[{ label: 'Invoice', value: dialog.invoice.invoiceNumber }, { label: 'Amount', value: money(dialog.invoice.orderAmount) }, { label: 'Buyer reference', value: dialog.invoice.paymentReference }]}
          consequences={['The invoice is marked paid and the order is marked as paid.', 'This cannot be undone.']}
          onConfirm={() => apiSaleConfirmInvoicePayment(dialog.invoice.id)}
          success={() => ({ title: 'Payment confirmed', message: 'The buyer has been notified.' })}
          onClose={close}
        />
      )}
      {dialog?.kind === 'reject' && (
        <ConfirmDialog
          title="Payment not received" confirmLabel="Send back to buyer" danger
          description="The invoice goes back to “awaiting payment” and the buyer sees your reason."
          reasonLabel="What did you find?" reasonRequired reasonPlaceholder="e.g. Nothing arrived with that reference"
          validate={(_s, reason) => (reason.length < 5 ? 'Please write at least 5 characters.' : null)}
          onConfirm={({ reason }) => apiRejectInvoicePayment(dialog.invoice.id, reason)}
          onClose={close}
        />
      )}
      {dialog?.kind === 'void' && (
        <ConfirmDialog
          title="Void invoice" confirmLabel="Void invoice" danger
          description={`Void ${dialog.invoice.invoiceNumber}? The buyer is notified and can no longer pay it. You can issue a new one afterwards.`}
          reasonLabel="Reason (the buyer will see it)" reasonRequired
          validate={(_s, reason) => (reason.length < 5 ? 'Please write at least 5 characters.' : null)}
          onConfirm={({ reason }) => apiVoidInvoice(dialog.invoice.id, reason)}
          onClose={close}
        />
      )}
      {dialog?.kind === 'replace' && (
        <ConfirmDialog
          title="Replace invoice" confirmLabel="Void & issue new" confirmingLabel="Replacing…"
          description={`${dialog.invoice.invoiceNumber} is voided and a corrected invoice with a new number is issued straight away.`}
          reasonLabel="What was wrong with it?" reasonRequired
          validate={(_s, reason) => (reason.length < 5 ? 'Please write at least 5 characters.' : null)}
          onConfirm={({ reason }) => apiReplaceInvoice(dialog.invoice.id, reason)}
          success={(inv) => ({ title: 'Invoice replaced', reference: inv?.invoiceNumber, message: 'The buyer has been notified.' })}
          onClose={close}
        />
      )}
    </>
  );
}

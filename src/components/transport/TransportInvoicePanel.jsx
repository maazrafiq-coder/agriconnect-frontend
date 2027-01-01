// The invoice for one shipment. InvoicePanel is shared with laboratory invoices (invoices/LabInvoicePanel).
//   provider : issue (from booking onwards, so it can ask for an advance), confirm / send back a submitted payment, void, replace
//   requester: view the amount owed, download the PDF, submit a payment reference and receipt
// The amount is the agreed price - set by the server, never typed here. No platform fee on transport.
// The server is the authority on every transition; the buttons only mirror it.
import { useEffect, useState } from 'react';
import { Btn } from '../ui';
import ConfirmDialog from '../ui/ConfirmDialog';
import T from '../../theme';
import {
  apiTransportInvoicesForRequest, apiGetTransportInvoice, apiIssueTransportInvoice, apiSubmitTransportInvoicePayment,
  apiConfirmTransportInvoicePayment, apiRejectTransportInvoicePayment, apiVoidTransportInvoice, apiReplaceTransportInvoice,
} from '../../lib/api';
import { money, describeTerms } from '../../lib/paymentTerms';
import { fmtDate } from './transportStatus';
import PaymentDialog from '../invoices/PaymentDialog';
import InvoiceEvidence from '../invoices/InvoiceEvidence';

import Icon from '../ui/Icon';
const INVOICE_STATUS = {
  ISSUED:            { label: 'Awaiting payment',  bg: '#FBF4E3', c: '#7A5208' },
  PAYMENT_SUBMITTED: { label: 'Payment submitted', bg: '#EDF2F7', c: '#2F5D8A' },
  PAYMENT_CONFIRMED: { label: 'Paid',              bg: '#EAF1EB', c: '#1F5E3F' },
  VOID:              { label: 'Void',              bg: '#F2F5F1', c: '#4C5A52' },
};
const TRANSPORT = {
  kind: 'transport', payee: 'transporter', noDueDate: 'Per payment terms',
  issuable: ['BOOKED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'COMPLETED', 'DISPUTED'], notYet: 'You can invoice this shipment once it is booked.',
  issueRows: (r) => [{ label: 'Shipment', value: `${r.from} → ${r.to}` }, { label: 'Transport order', value: r.transportOrderRef }, { label: 'Request ref', value: r.requestRef }],
  list: (id) => apiTransportInvoicesForRequest(id), get: (id) => apiGetTransportInvoice(id), issue: (id) => apiIssueTransportInvoice(id),
  submit: (id, body) => apiSubmitTransportInvoicePayment(id, body), confirm: (id) => apiConfirmTransportInvoicePayment(id),
  reject: (id, reason) => apiRejectTransportInvoicePayment(id, reason), void: (id, reason) => apiVoidTransportInvoice(id, reason), replace: (id, reason) => apiReplaceTransportInvoice(id, reason),
};
const input = { width: '100%', padding: '9px 12px', border: `1px solid ${T.border}`, borderRadius: 8, fontSize: 13, fontFamily: 'inherit', boxSizing: 'border-box' };
const min5 = (_s, reason) => (reason.length < 5 ? 'Please write at least 5 characters.' : null);

export default function TransportInvoicePanel(props) { return <InvoicePanel svc={TRANSPORT} {...props} />; }

// svc: who is paid and which API calls to use; initial: invoices already loaded with the page (skips the first fetch)
export function InvoicePanel({ svc, initial, request, role, onChanged }) {
  const [invoices, setInvoices] = useState(initial ?? null);
  const [loadError, setLoadError] = useState('');
  const [dialog, setDialog] = useState(null);
  const [pdfError, setPdfError] = useState('');
  const provider = role === 'PROVIDER';
  const disputed = request.status === 'DISPUTED';

  const load = () => {
    svc.list(request.id)
      .then(d => { setInvoices(Array.isArray(d) ? d : []); setLoadError(''); })
      .catch(e => { setInvoices([]); setLoadError(e?.message || 'Could not load the invoice.'); });
  };
  useEffect(() => { if (initial) setInvoices(initial); else load(); }, [initial, request.id, request.invoice?.id, request.invoice?.status]); // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => { setDialog(null); load(); onChanged?.(); };

  const openPdf = async (inv) => {
    setPdfError('');
    try {
      const full = await svc.get(inv.id);
      if (!full?.downloadUrl) throw new Error('The PDF is not available right now - please try again in a moment.');
      window.open(full.downloadUrl, '_blank', 'noopener');
    } catch (e) { setPdfError(e?.message || 'Could not open the invoice PDF.'); }
  };

  if (!invoices) return <div style={{ fontSize: 12, color: T.muted }}>Loading invoice…</div>;
  const live = invoices.find(i => i.status !== 'VOID');
  const agreed = request.agreedPrice;
  if (!provider && !invoices.length) {
    return <div style={{ fontSize: 12, color: T.muted }}>The {svc.payee} has not issued an invoice yet.</div>;
  }

  return (
    <div data-testid="transport-invoices">
      {loadError && <div role="alert" style={{ color: T.danger, fontSize: 12, marginBottom: 6 }}><Icon name="warning" /> {loadError}</div>}
      {invoices.map(inv => {
        const st = INVOICE_STATUS[inv.status] || INVOICE_STATUS.ISSUED;
        const isLive = inv.status !== 'VOID';
        return (
          <div key={inv.id} data-testid="transport-invoice-card" data-focus-id={inv.id} style={{ border: `1px solid ${T.border}`, borderRadius: 10, padding: '10px 12px', marginBottom: 8, background: isLive ? '#fff' : T.surface, opacity: isLive ? 1 : 0.8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <div style={{ fontWeight: 600 }}>{inv.invoiceNumber}{inv.version > 1 ? ` (v${inv.version})` : ''}</div>
              <span style={{ background: st.bg, color: st.c, padding: '2px 8px', borderRadius: 10, fontSize: 12, fontWeight: 600 }}>{st.label}</span>
            </div>
            {(inv.orderNumber || request.transportOrderRef) && <div data-testid="invoice-order" style={{ fontSize: 12, margin: '4px 0' }}>Transport order: <strong>{inv.orderNumber || request.transportOrderRef}</strong></div>}
            {inv.description && <div style={{ margin: '4px 0', fontSize: 12 }}>{inv.description}</div>}
            {(inv.paymentTermsSnapshot || request.paymentTermsSnapshot) && <div data-testid="invoice-terms" style={{ fontSize: 12, margin: '4px 0' }}>Payment terms: {describeTerms(inv.paymentTermsSnapshot || request.paymentTermsSnapshot)}</div>}
            <div style={{ fontWeight: 600 }}>{provider ? 'Requester owes' : 'Amount due'}: {money(inv.amount)}
              {isLive && inv.status !== 'PAYMENT_CONFIRMED' && (inv.dueDate
                ? <span style={{ fontWeight: 400, color: T.muted }}> · due {fmtDate(inv.dueDate)}</span>
                : <span data-testid="invoice-due-rule" style={{ fontWeight: 400, color: T.muted }}> · {svc.noDueDate}</span>)}
            </div>
            {inv.status === 'VOID' && inv.voidReason && <div style={{ color: T.danger, marginTop: 6, fontSize: 12 }}>Voided: {inv.voidReason}</div>}
            {inv.paymentRejectedNote && inv.status === 'ISSUED' && <div style={{ color: T.danger, marginTop: 6, fontSize: 12 }}>Payment not received: {inv.paymentRejectedNote}</div>}
            {inv.paymentReference && ['PAYMENT_SUBMITTED', 'PAYMENT_CONFIRMED'].includes(inv.status) && (
              <div style={{ marginTop: 6, fontSize: 12 }}>Payment reference: <strong>{inv.paymentReference}</strong>{inv.paymentNote ? ` — ${inv.paymentNote}` : ''}</div>
            )}
            {isLive && <InvoiceEvidence kind={svc.kind} invoice={inv} role={provider ? 'seller' : 'buyer'} />}
            {disputed && isLive && inv.status === 'ISSUED' && <div style={{ marginTop: 6, fontSize: 12, color: '#9B2C24' }}>This shipment is under dispute{provider ? '' : ' - payment can be submitted once it is resolved'}.</div>}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
              {isLive && <Btn variant="ghost" size="sm" onClick={() => openPdf(inv)}><Icon name="document" /> Invoice PDF</Btn>}
              {!provider && inv.status === 'ISSUED' && !disputed && <Btn variant="primary" size="sm" onClick={() => setDialog({ kind: 'submit', invoice: inv })}>I've paid — submit payment</Btn>}
              {provider && inv.status === 'PAYMENT_SUBMITTED' && (
                <>
                  <Btn variant="primary" size="sm" onClick={() => setDialog({ kind: 'confirm', invoice: inv })}>Confirm payment received</Btn>
                  <Btn variant="ghost" size="sm" onClick={() => setDialog({ kind: 'reject', invoice: inv })}>Not received</Btn>
                </>
              )}
              {provider && ['ISSUED', 'PAYMENT_SUBMITTED'].includes(inv.status) && (
                <>
                  <Btn variant="ghost" size="sm" onClick={() => setDialog({ kind: 'replace', invoice: inv })}>Replace invoice</Btn>
                  <Btn variant="ghost" size="sm" onClick={() => setDialog({ kind: 'void', invoice: inv })}>Void</Btn>
                </>
              )}
            </div>
          </div>
        );
      })}
      {pdfError && <div role="alert" style={{ color: T.danger, margin: '4px 0', fontSize: 12 }}><Icon name="warning" /> {pdfError}</div>}
      {provider && !live && svc.issuable.includes(request.status) && (
        <Btn variant="primary" size="sm" onClick={() => setDialog({ kind: 'issue' })}>Issue invoice</Btn>
      )}
      {provider && !live && svc.notYet && !svc.issuable.includes(request.status) && (
        <div style={{ fontSize: 12, color: T.muted }}>{svc.notYet}</div>
      )}

      {dialog?.kind === 'issue' && (
        <ConfirmDialog
          title="Issue invoice" confirmLabel="Issue invoice" confirmingLabel="Issuing…"
          rows={[...svc.issueRows(request), { label: 'Requester owes', value: money(agreed) }]}
          initialState={{ dueDate: '' }}
          renderFields={svc.choosesDueDate ? (state, set) => (
            <>
              <label htmlFor="inv-due" style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Payment due date (optional)</label>
              <input id="inv-due" type="date" min={new Date().toISOString().slice(0, 10)} value={state.dueDate} onChange={e => set({ dueDate: e.target.value })} style={input} />
              <div style={{ fontSize: 12, color: T.muted, marginTop: 4 }}>Leave empty for payment on receipt.</div>
            </>
          ) : undefined}
          consequences={['The amount is the agreed price. It is fixed by the server and cannot be edited here.', 'The requester is notified and gets a PDF. If something is wrong you can void it and issue a corrected one (a new number).']}
          onConfirm={({ state } = {}) => svc.issue(request.id, { dueDate: state?.dueDate })}
          success={(inv) => ({ title: 'Invoice issued', reference: inv?.invoiceNumber, message: 'The requester has been notified.', rows: [{ label: 'Amount due', value: money(inv?.amount ?? agreed) }] })}
          onClose={close}
        />
      )}
      {dialog?.kind === 'submit' && (
        <PaymentDialog kind={svc.kind} payee={svc.payee} invoiceId={dialog.invoice.id} invoiceNumber={dialog.invoice.invoiceNumber} amount={dialog.invoice.amount}
          onSubmit={(body) => svc.submit(dialog.invoice.id, body)} onClose={close} />
      )}
      {dialog?.kind === 'confirm' && (
        <ConfirmDialog
          title="Confirm payment received" confirmLabel="Confirm payment" confirmingLabel="Confirming…"
          rows={[{ label: 'Invoice', value: dialog.invoice.invoiceNumber }, { label: 'Amount', value: money(dialog.invoice.amount) }, { label: 'Reference', value: dialog.invoice.paymentReference }]}
          consequences={['The invoice is marked paid.', 'This cannot be undone.']}
          onConfirm={() => svc.confirm(dialog.invoice.id)}
          success={() => ({ title: 'Payment confirmed', message: 'The requester has been notified.' })}
          onClose={close}
        />
      )}
      {dialog?.kind === 'reject' && (
        <ConfirmDialog
          title="Payment not received" confirmLabel="Send back to requester" danger
          description="The invoice goes back to “awaiting payment” and the requester sees your reason."
          reasonLabel="What did you find?" reasonRequired reasonPlaceholder="e.g. Nothing arrived with that reference"
          validate={min5}
          onConfirm={({ reason }) => svc.reject(dialog.invoice.id, reason)}
          onClose={close}
        />
      )}
      {dialog?.kind === 'void' && (
        <ConfirmDialog
          title="Void invoice" confirmLabel="Void invoice" danger
          description={`Void ${dialog.invoice.invoiceNumber}? The requester is notified and can no longer pay it. You can issue a new one afterwards.`}
          reasonLabel="Reason (the requester will see it)" reasonRequired
          validate={min5}
          onConfirm={({ reason }) => svc.void(dialog.invoice.id, reason)}
          onClose={close}
        />
      )}
      {dialog?.kind === 'replace' && (
        <ConfirmDialog
          title="Replace invoice" confirmLabel="Void & issue new" confirmingLabel="Replacing…"
          description={`${dialog.invoice.invoiceNumber} is voided and a corrected invoice with a new number is issued straight away.`}
          reasonLabel="What was wrong with it?" reasonRequired
          validate={min5}
          onConfirm={({ reason }) => svc.replace(dialog.invoice.id, reason)}
          success={(inv) => ({ title: 'Invoice replaced', reference: inv?.invoiceNumber, message: 'The requester has been notified.' })}
          onClose={close}
        />
      )}
    </div>
  );
}

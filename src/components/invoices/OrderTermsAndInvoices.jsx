// Inside an order's details: the payment terms that were agreed (frozen on the
// order) and the seller invoice(s) for it.
//
// The ACTIONS on invoices (issue, pay, confirm, void, replace) live in the order's Actions area
// (see InvoiceActions). This component renders them itself only when `showActions` is true
// (the default, kept so it still works as a self-contained block); the order list passes
// showActions={false} and shows the buttons in its Actions column instead.
//
//   seller: sees a separate "your settlement" section (platform fee / net)
//   buyer : sees the invoice (full amount owed) and the payment reference they submitted
//
// The server is the authority on every transition; the buttons only mirror it.
import { useState } from 'react';
import { Btn } from '../ui';
import PaymentTermsView from '../PaymentTermsView';
import InvoiceActions from './InvoiceActions';
import InvoiceEvidence from './InvoiceEvidence';
import { stamp } from '../../lib/paymentEvidence';
import T from '../../theme';
import { apiSaleGetInvoice } from '../../lib/api';
import { money } from '../../lib/paymentTerms';

import Icon from '../ui/Icon';
const INVOICE_STATUS = {
  ISSUED:            { label: 'Awaiting payment',   bg: '#FBF4E3', c: '#7A5208' },
  PAYMENT_SUBMITTED: { label: 'Payment submitted',  bg: '#EDF2F7', c: '#2F5D8A' },
  PAYMENT_CONFIRMED: { label: 'Paid',               bg: '#EAF1EB', c: '#1F5E3F' },
  VOID:              { label: 'Void',               bg: '#F2F5F1', c: '#4C5A52' },
};
const fmtDate = (d) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

export default function OrderTermsAndInvoices({ order, role, invoices = [], onChanged, focusInvoiceId, showActions = true, showTerms = true }) {
  const [pdfError, setPdfError] = useState('');
  const raw = order._raw || {};
  const terms = raw.paymentTermsSnapshot || order.terms || null;
  const total = Number(raw.totalAmount || 0);
  const seller = role === 'seller';

  const openPdf = async (inv) => {
    setPdfError('');
    try {
      const full = await apiSaleGetInvoice(inv.id);
      if (!full?.downloadUrl) throw new Error('The PDF is not available right now - please try again in a moment.');
      window.open(full.downloadUrl, '_blank', 'noopener');
    } catch (e) { setPdfError(e?.message || 'Could not open the invoice PDF.'); }
  };

  return (
    <div style={showTerms ? { marginTop: 12, borderTop: `1px solid ${T.border}`, paddingTop: 10 } : undefined}>
      {showTerms && (<>
        <div style={{ fontSize: 12, fontWeight: 600, color: T.muted, letterSpacing: 0.4, marginBottom: 4 }}>Agreed payment terms</div>
        <div data-testid="order-terms">
          <PaymentTermsView terms={terms} total={total} />
          {raw.termsAcceptedAt && <div style={{ color: T.muted, fontSize: 12, marginTop: 4 }}>Accepted {fmtDate(raw.termsAcceptedAt)} · fixed for this order</div>}
        </div>
        <div style={{ fontSize: 12, fontWeight: 600, color: T.muted, letterSpacing: 0.4, margin: '14px 0 6px' }}>Invoice</div>
      </>)}
      {invoices.length === 0 && <div style={{ color: T.muted, fontSize: 13 }}>{seller ? 'No invoice issued yet.' : 'The seller has not issued an invoice yet.'}</div>}

      {invoices.map(inv => {
        const st = INVOICE_STATUS[inv.status] || INVOICE_STATUS.ISSUED;
        const isLive = inv.status !== 'VOID';
        return (
          <div key={inv.id} data-focus-id={inv.id} data-testid="invoice-card" style={{ border: `1px solid ${T.border}`, borderRadius: 10, padding: '10px 12px', marginBottom: 8, background: isLive ? '#fff' : T.surface, opacity: isLive ? 1 : 0.8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <div style={{ fontWeight: 600 }}>{inv.invoiceNumber}{inv.version > 1 ? ` (v${inv.version})` : ''}</div>
              <span style={{ background: st.bg, color: st.c, padding: '2px 8px', borderRadius: 10, fontSize: 12, fontWeight: 600 }}>{st.label}</span>
            </div>
            <div style={{ margin: '4px 0' }}>{inv.itemDescription}</div>
            <div style={{ fontWeight: 600 }}>{seller ? 'Buyer owes' : 'Amount due'}: {money(inv.orderAmount)}
              {inv.dueDate && isLive && inv.status !== 'PAYMENT_CONFIRMED' && <span style={{ fontWeight: 400, color: T.muted }}> · due {fmtDate(inv.dueDate)}</span>}
            </div>
            <div style={{ marginTop: 6 }}><PaymentTermsView terms={inv.paymentTermsSnapshot} total={Number(inv.orderAmount)} schedule={inv.schedule} /></div>

            {inv.status === 'VOID' && inv.voidReason && <div style={{ color: T.danger, marginTop: 6 }}>Voided: {inv.voidReason}</div>}
            {inv.paymentRejectedNote && inv.status === 'ISSUED' && <div style={{ color: T.danger, marginTop: 6 }}>Payment not received: {inv.paymentRejectedNote}</div>}
            {inv.paymentSubmittedAt && ['PAYMENT_SUBMITTED', 'PAYMENT_CONFIRMED'].includes(inv.status) && (
              <div data-testid="payment-timeline" style={{ marginTop: 6 }}>
                <div>Buyer submitted payment on <strong>{stamp(inv.paymentSubmittedAt)}</strong>
                  {inv.paymentReference ? <> — reference <strong>{inv.paymentReference}</strong></> : null}{inv.paymentNote ? ` — ${inv.paymentNote}` : ''}</div>
                {inv.status === 'PAYMENT_CONFIRMED' && inv.paymentConfirmedAt && (
                  <div style={{ color: '#1F5E3F', fontWeight: 600 }}>Seller confirmed receipt on {stamp(inv.paymentConfirmedAt)}</div>
                )}
                {inv.status === 'PAYMENT_SUBMITTED' && <div style={{ color: T.muted }}>Waiting for the seller to confirm receipt.</div>}
              </div>
            )}
            {!inv.paymentSubmittedAt && inv.paymentReference && ['PAYMENT_SUBMITTED', 'PAYMENT_CONFIRMED'].includes(inv.status) && (
              <div style={{ marginTop: 6 }}>Payment reference: <strong>{inv.paymentReference}</strong>{inv.paymentNote ? ` — ${inv.paymentNote}` : ''}</div>
            )}
            {isLive && <InvoiceEvidence invoice={inv} role={role} />}

            {seller && inv.sellerSettlement && isLive && (
              <div data-testid="seller-settlement" style={{ background: '#F1F6F2', borderRadius: 8, padding: '8px 10px', marginTop: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: T.muted, letterSpacing: 0.4 }}>YOUR SETTLEMENT (not shown to the buyer)</div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Platform fee ({inv.sellerSettlement.platformFeePct}%)</span><span>− {money(inv.sellerSettlement.platformFee)}</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}><span>You receive</span><span>{money(inv.sellerSettlement.sellerNet)}</span></div>
              </div>
            )}

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
              {isLive && <Btn variant="ghost" size="sm" onClick={() => openPdf(inv)}><Icon name="document" /> Invoice PDF</Btn>}
            </div>
          </div>
        );
      })}
      {pdfError && <div role="alert" style={{ color: T.danger, margin: '4px 0' }}><Icon name="warning" /> {pdfError}</div>}

      {showActions && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
          <InvoiceActions order={order} role={role} invoices={invoices} onChanged={onChanged} />
        </div>
      )}
    </div>
  );
}

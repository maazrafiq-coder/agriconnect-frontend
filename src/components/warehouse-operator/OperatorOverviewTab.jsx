import { apiGetInvoice, apiGetGrn, apiGetGateOutPass } from '../../lib/api';
import { Card, Btn, StatusBadge, Alert, EmptyState } from '../ui';
import InvoiceEvidence from '../invoices/InvoiceEvidence';
import { warehousePaymentState } from '../../lib/paymentEvidence';
import T from '../../theme';

import Icon from '../ui/Icon';
// ─── OperatorOverviewTab ───
export function OperatorOverviewTab({ setReceiptBooking, setRejectBooking, actionError, actioningId, setDetailBooking, handleAccept, handleComplete, handleGenerateInvoice, handleConfirmPayment, handleRejectPayment, handleRecordClearance, handleRequestGateOut, openDoc, recentBookings }) {
  return (
    recentBookings.length === 0 ? (
      <Card><EmptyState icon="checklist" title="No bookings yet" subtitle="Bookings show up here once a depositor books storage." /></Card>
    ) : (
      <div style={{ display: 'grid', gap: 10 }}>
        {actionError && (
          <Alert tone="danger">{actionError}</Alert>
        )}
        {recentBookings.map(b => {
          const status = (b.status || 'requested').toLowerCase();
          const busy = actioningId === b.id;
          return (
            <Card key={b.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: T.muted }}>{b.bookingReference}</span>
                  <StatusBadge status={status} label={undefined} />
                  {['ACTIVE', 'PENDING'].includes(b.receipt?.lien?.status) && (
                    <span style={{ background: T.warnBg, color: T.warnText, border: `1px solid ${T.warnBorder}`, padding: '2px 9px', borderRadius: 6, fontSize: 12, fontWeight: 600 }}>{b.receipt.lien.status === 'PENDING' ? 'Loan application pending' : 'Under bank lien'}</span>
                  )}
                </div>
                <div style={{ fontSize: 15, fontWeight: 600, color: T.text }}>
                  {b.commodity} {b.variety ? `· ${b.variety}` : ''} — {b.quantityTons} tons
                </div>
                <div style={{ fontSize: 13, color: T.muted, marginTop: 2 }}>
                  {b.depositor?.profile?.fullName || 'Depositor'} · {b.depositor?.profile?.city || ''} · Entry {new Date(b.entryDate).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <Btn variant="ghost" size="sm" onClick={() => setDetailBooking(b)}>
                  <Icon name="document" /> Details & Messages{b._count?.messages ? ` (${b._count.messages})` : ''}
                </Btn>
                {status === 'requested' && (
                  <>
                    <Btn variant="primary" size="sm" disabled={busy} onClick={() => handleAccept(b)}>{busy ? 'Accepting…' : 'Accept'}</Btn>
                    <Btn variant="ghost" size="sm" disabled={busy} onClick={() => setRejectBooking(b)}>Decline</Btn>
                  </>
                )}
                {status === 'accepted' && (
                  <Btn variant="secondary" size="sm" onClick={() => setReceiptBooking(b)}>Issue Receipt</Btn>
                )}
                {status === 'active' && (() => {
                  const released = (b.gateOutPasses || []).some(g => g.status === 'APPROVED');
                  return (
                    <Btn variant="secondary" size="sm" disabled={busy || !released}
                      title={released ? '' : 'Complete is available once a gate-out pass has been approved'}
                      onClick={() => handleComplete(b)}>{busy ? 'Completing…' : 'Mark Complete'}</Btn>
                  );
                })()}
              </div>

              {/* Paperwork (NEW_Changes item 10): invoice, GRN, gate-out pass */}
              {!['rejected', 'cancelled'].includes(status) && (() => {
                const gp = b.gateOutPasses?.[0];
                return (
                  <div style={{ flexBasis: '100%', borderTop: `1px solid ${T.border}`, paddingTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', fontSize: 13 }}>
                    {/* Invoice */}
                    {b.invoice ? (
                      <>
                        <span style={{ color: T.muted }}>Invoice {b.invoice.invoiceNumber}:</span>
                        <span style={{ fontWeight: 600, color: b.invoice.status === 'PAID' ? T.tealText : T.warnText }}>{b.invoice.status === 'PAID' ? 'Paid' : b.invoice.paymentSubmittedAt ? 'Payment submitted' : 'Unpaid'}</span>
                        <Btn variant="ghost" size="sm" onClick={() => openDoc(apiGetInvoice, b.invoice.id)}><Icon name="document" /> PDF</Btn>
                        {b.invoice.status === 'UNPAID' && (
                          <Btn variant="secondary" size="sm" disabled={busy} onClick={() => handleConfirmPayment(b)}>Confirm Payment</Btn>
                        )}
                        {b.invoice.status === 'UNPAID' && b.invoice.paymentSubmittedAt && (
                          <>
                            <Btn variant="ghost" size="sm" disabled={busy} onClick={() => handleRejectPayment(b)}>Not received</Btn>
                            <span>Reference: <strong>{b.invoice.paymentReference}</strong>{b.invoice.paymentNote ? ` (${b.invoice.paymentNote})` : ''}</span>
                          </>
                        )}
                        <div style={{ flexBasis: '100%' }}><InvoiceEvidence kind="warehouse" role="seller" invoice={{ id: b.invoice.id, status: warehousePaymentState(b.invoice) }} /></div>
                      </>
                    ) : (
                      <Btn variant="secondary" size="sm" disabled={busy} onClick={() => handleGenerateInvoice(b)}><Icon name="receipt" /> Generate & Send Invoice</Btn>
                    )}

                    {/* GRN — auto-issued with the receipt */}
                    {b.goodsReceiptNote ? (
                      <Btn variant="ghost" size="sm" onClick={() => openDoc(apiGetGrn, b.goodsReceiptNote.id)}><Icon name="package" /> GRN {b.goodsReceiptNote.grnNumber}</Btn>
                    ) : (
                      <span style={{ color: T.muted }}><Icon name="package" /> GRN: issued when you issue the receipt</span>
                    )}

                    {/* Bank lien: goods are collateral — no release until the bank clears */}
                    {b.receipt?.lien?.status === 'PENDING' && (
                      <div style={{ flexBasis: '100%', background: T.infoBg, border: `1px solid ${T.infoBorder}`, borderRadius: 8, padding: '10px 12px', color: T.info }}>
                        <Icon name="pending" /> A <strong>{b.receipt.lien.bankName}</strong> loan application of ₨{Number(b.receipt.lien.loanAmount).toLocaleString()} is awaiting confirmation. <strong>Do not release these goods</strong> while it is pending.
                      </div>
                    )}
                    {b.receipt?.lien?.status === 'ACTIVE' && (
                      <div style={{ flexBasis: '100%', background: T.warnBg, border: `1px solid ${T.warnBorder}`, borderRadius: 8, padding: '10px 12px', color: T.warnText, display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                        <span><Icon name="bank" /> <strong>{b.receipt.lien.bankName}</strong> holds a lien of ₨{Number(b.receipt.lien.loanAmount).toLocaleString()} on these goods. <strong>Do not release them</strong> — gate-out is blocked until the bank's clearance is recorded.</span>
                        <Btn variant="secondary" size="sm" disabled={busy} onClick={() => handleRecordClearance(b)}>{b.receipt.lien.releaseNote ? 'Send clearance again' : 'Report bank clearance'}</Btn>
                      </div>
                    )}

                    {/* Gate-out pass */}
                    {status === 'active' && (!gp || gp.status === 'REJECTED') && !['ACTIVE', 'PENDING'].includes(b.receipt?.lien?.status) && (
                      <Btn variant="secondary" size="sm" disabled={busy} onClick={() => handleRequestGateOut(b)}><Icon name="gate" /> Request Gate-Out</Btn>
                    )}
                    {gp?.status === 'PENDING' && <span style={{ color: T.warnText, fontWeight: 600 }}><Icon name="gate" /> Gate-out awaiting depositor/admin approval</span>}
                    {gp?.status === 'REJECTED' && <span style={{ color: T.dangerText }}>Last gate-out rejected{gp.rejectionNote ? `: ${gp.rejectionNote}` : ''}</span>}
                    {gp?.status === 'APPROVED' && (
                      <Btn variant="ghost" size="sm" onClick={() => openDoc(apiGetGateOutPass, gp.id)}><Icon name="gate" /> Gate Pass {gp.passNumber}</Btn>
                    )}
                    {!gp && status !== 'active' && (
                      <span style={{ color: T.muted }}><Icon name="gate" /> Gate-out pass: available once goods are in storage and release is approved</span>
                    )}
                  </div>
                );
              })()}
            </Card>
          );
        })}
      </div>
    )
  );
}

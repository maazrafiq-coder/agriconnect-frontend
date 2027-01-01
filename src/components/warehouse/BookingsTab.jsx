import { useState } from 'react';
import T from '../../theme';
import { apiGetInvoice, apiGetGrn, apiGetGateOutPass, apiSubmitWarehousePayment } from '../../lib/api';
import PaymentDialog from '../invoices/PaymentDialog';
import InvoiceEvidence from '../invoices/InvoiceEvidence';
import { warehousePaymentState } from '../../lib/paymentEvidence';
import { STATUS_COLORS } from '../ui/statusColors';
import { Btn, Card, LoadingState } from '../ui';

import Icon from '../ui/Icon';
// ─── BookingsTab ───
export function BookingsTab({ openLogin, MY_BOOKINGS, bookingsState, setThreadBooking, docError, docBusyId, openDoc, decideGateOut, loadBookings, setCancelBookingTarget }) {
  const [paying, setPaying] = useState(null); // invoice being reported as paid
  return (
    <div>
      {paying && (
        <PaymentDialog kind="warehouse" payee="warehouse" invoiceId={paying.id} invoiceNumber={paying.invoiceNumber} amount={Number(paying.totalAmount)}
          onSubmit={(body) => apiSubmitWarehousePayment(paying.id, body)} onClose={() => { setPaying(null); loadBookings(); }} />
      )}
      {bookingsState==='guest' && (
        <div style={{textAlign:'center',padding:'48px 20px',color:T.muted,background:T.white,borderRadius:12,border:`1px solid ${T.border}`}}>
          <div style={{fontSize:32,marginBottom:10}}><Icon name="lock" /></div>
          <div style={{fontSize:14,fontWeight:600,color:T.text,marginBottom:10}}>Log in to view your bookings</div>
          <Btn variant="primary" onClick={openLogin}>Log In</Btn>
        </div>
      )}
      {bookingsState==='loading' && <LoadingState label="Loading your bookings…" />}
      {bookingsState==='error' && (
        <div style={{textAlign:'center',padding:'40px 20px',background:'#FBEEEC',border:'1px solid #EFCBC6',borderRadius:12}}>
          <div style={{fontSize:28,marginBottom:10}}><Icon name="warning" /></div>
          <div style={{fontSize:13,fontWeight:600,color:'#9B2C24',marginBottom:4}}>Couldn't load your bookings</div>
          <div style={{fontSize:12,color:'#9B2C24',marginBottom:16}}>Something went wrong talking to the server. Please try again.</div>
          <button onClick={loadBookings} style={{background:'#9B2C24',color:'#fff',border:'none',borderRadius:8,padding:'8px 18px',fontSize:12,fontWeight:600,cursor:'pointer',fontFamily:'inherit'}}>Retry</button>
        </div>
      )}
      {bookingsState==='ready' && MY_BOOKINGS.length===0 && (
        <div style={{textAlign:'center',padding:'48px 20px',color:T.muted}}>
          <div style={{fontSize:32,marginBottom:10}}><Icon name="checklist" /></div>
          <div style={{fontSize:14,fontWeight:600,color:T.text}}>No booking requests yet</div>
          <div style={{fontSize:12,marginTop:4}}>Browse warehouses and send a booking request to get started.</div>
        </div>
      )}
      {bookingsState==='ready' && MY_BOOKINGS.length>0 && (
        <div style={{display:'grid',gap:10}}>
          {docError && (
            <div style={{background:'#FBEEEC',border:'1px solid #EFCBC6',borderRadius:8,padding:'10px 12px',fontSize:12,color:'#9B2C24'}}><Icon name="warning" /> {docError}</div>
          )}
          {MY_BOOKINGS.map(b=>{
            const sc = STATUS_COLORS[b.status] || { bg:'#F2F5F1', c:'#66736B', l:b.status };
            const canCancel = b.status==='requested' || b.status==='accepted';
            return (
              <div key={b.id} data-focus-id={b.id}><Card style={{display:'flex',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:10}}>
                <div>
                  <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:3}}>
                    <span style={{fontSize:12,fontWeight:600,color:T.muted,letterSpacing:0.3}}>{b.reference}</span>
                    <span style={{background:sc.bg,color:sc.c,padding:'2px 8px',borderRadius:8,fontSize:12,fontWeight:600}}>{sc.l}</span>
                    {b.lien && <span style={{background:'#FBF4E3',color:'#8A5A0B',padding:'2px 8px',borderRadius:8,fontSize:12,fontWeight:600}}>{b.lien.status==='pending' ? 'Loan application pending' : 'Under bank lien'}</span>}
                  </div>
                  <div style={{fontSize:13,fontWeight:600,color:T.text}}>
                    {b.commodity}{b.variety ? ` · ${b.variety}` : ''} — {b.qty} tons
                  </div>
                  <div style={{fontSize:12,color:T.muted,marginTop:2}}>
                    {b.warehouseName} · {b.warehouseCity} · Entry {b.entryDate ? new Date(b.entryDate).toLocaleDateString('en-PK',{day:'numeric',month:'short',year:'numeric'}) : '—'}
                  </div>
                  {b.status==='rejected' && b.rejectionReason && (
                    <div style={{fontSize:12,color:T.danger,marginTop:4}}>Reason: {b.rejectionReason}</div>
                  )}
                  {b.status==='cancelled' && b.cancelReason && (
                    <div style={{fontSize:12,color:T.muted,marginTop:4}}>Reason: {b.cancelReason}</div>
                  )}
                </div>
                <div style={{display:'flex',gap:8,alignItems:'center'}}>
                  <span style={{fontSize:12,fontWeight:600,color:T.green}}>₨{b.totalCost.toLocaleString()}</span>
                  <Btn variant="ghost" size="sm" onClick={()=>setThreadBooking(b)}><Icon name="message" /> Messages{b.messageCount ? ` (${b.messageCount})` : ''}</Btn>
                  {canCancel && (
                    <Btn variant="ghost" size="sm" onClick={()=>setCancelBookingTarget(b)}>Cancel</Btn>
                  )}
                </div>

                {!['rejected','cancelled'].includes(b.status) && (
                  <div style={{flexBasis:'100%',borderTop:`1px solid ${T.border}`,paddingTop:10,display:'flex',gap:8,flexWrap:'wrap',alignItems:'center',fontSize:12}}>
                    {b.invoice && (
                      <>
                        <span style={{color:T.muted}}>Invoice {b.invoice.invoiceNumber} (₨{Number(b.invoice.totalAmount).toLocaleString()}):</span>
                        <span style={{fontWeight:600,color:b.invoice.status==='PAID'?'#256B4A':'#8A5A0B'}}>{b.invoice.status==='PAID'?'Paid':b.invoice.paymentSubmittedAt?'Payment submitted':'Unpaid'}</span>
                        <Btn variant="ghost" size="sm" onClick={()=>openDoc(apiGetInvoice,b.invoice.id)}><Icon name="document" /> Invoice PDF</Btn>
                        {warehousePaymentState(b.invoice)==='ISSUED' && <Btn variant="primary" size="sm" onClick={()=>setPaying(b.invoice)}>I've paid — submit payment</Btn>}
                        {b.invoice.paymentRejectedNote && <div role="status" style={{flexBasis:'100%',color:T.danger}}>Payment not received: {b.invoice.paymentRejectedNote}</div>}
                        <div style={{flexBasis:'100%'}}><InvoiceEvidence kind="warehouse" role="buyer" invoice={{id:b.invoice.id,status:warehousePaymentState(b.invoice)}} /></div>
                      </>
                    )}
                    {b.lien && (
                      <div style={{flexBasis:'100%',background:'#FBF4E3',border:'1px solid #E6D3A0',borderRadius:8,padding:'8px 12px',color:'#7A5208'}}>
                        {b.lien.status==='pending'
                          ? <><Icon name="pending" /> A <strong>{b.lien.bank}</strong> loan application of ₨{b.lien.amount.toLocaleString()} (since {b.lien.placed}) is awaiting confirmation. The goods are on hold until it is decided.</>
                          : <><Icon name="bank" /> These goods are collateral for a <strong>{b.lien.bank}</strong> loan of ₨{b.lien.amount.toLocaleString()} (since {b.lien.placed}). The warehouse cannot release them until the bank's clearance is recorded.</>}
                      </div>
                    )}
                    {!b.invoice && <span style={{color:T.muted}}><Icon name="receipt" /> Invoice: sent by the warehouse after acceptance</span>}
                    {b.grn
                      ? <Btn variant="ghost" size="sm" onClick={()=>openDoc(apiGetGrn,b.grn.id)}><Icon name="package" /> GRN {b.grn.grnNumber}</Btn>
                      : <span style={{color:T.muted}}><Icon name="package" /> GRN: issued when the warehouse receives your goods</span>}
                    {!b.gatePass && <span style={{color:T.muted}}><Icon name="gate" /> Gate-out pass: issued when you approve a release request</span>}
                    {b.gatePass?.status==='PENDING' && (
                      <>
                        <span style={{color:'#8A5A0B',fontWeight:600}}><Icon name="gate" /> Warehouse requests release of your goods</span>
                        <Btn variant="primary" size="sm" disabled={docBusyId===b.id} onClick={()=>decideGateOut(b.id,b.gatePass.id,true)}>Approve</Btn>
                        <Btn variant="ghost" size="sm" disabled={docBusyId===b.id} onClick={()=>decideGateOut(b.id,b.gatePass.id,false)}>Reject</Btn>
                      </>
                    )}
                    {b.gatePass?.status==='APPROVED' && (
                      <Btn variant="ghost" size="sm" onClick={()=>openDoc(apiGetGateOutPass,b.gatePass.id)}><Icon name="gate" /> Gate Pass {b.gatePass.passNumber}</Btn>
                    )}
                    {b.gatePass?.status==='REJECTED' && <span style={{color:T.muted}}>Last release request rejected</span>}
                  </div>
                )}
              </Card></div>
            );
          })}
        </div>
      )}
    </div>
  );
}

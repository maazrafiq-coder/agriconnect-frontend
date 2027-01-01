import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  apiGetWarehouseDashboard,
  apiAcceptBooking,
  apiCompleteBooking,
  apiGenerateInvoice,
  apiConfirmInvoicePayment,
  apiRejectWarehousePayment,
  apiGetInvoice,
  apiRequestGateOut,
  apiGetGateOutPass,
  apiReleaseLien,
  apiGetOperatorInvoices,
  apiGetOperatorGateOutPasses,
  apiGetMyProviderClarifications, apiGetWarehousePledges,
  apiRespondToClarification,
} from '../lib/api';
import { Btn, Modal, LoadingState, PortalLayout, StatCard, ActionRequired } from '../components/ui';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import MediaManagerModal from '../components/MediaManager';
import T from '../theme';
import { RegisterWarehouseForm } from '../components/warehouse-operator/RegisterWarehouseForm';
import { EditWarehouseModal } from '../components/warehouse-operator/EditWarehouseModal';
import { RejectBookingModal } from '../components/warehouse-operator/RejectBookingModal';
import { IssueReceiptModal } from '../components/warehouse-operator/IssueReceiptModal';
import { BookingDetailModal } from '../components/warehouse-operator/BookingDetailModal';
import { OperatorList } from '../components/warehouse-operator/OperatorList';
import { OperatorOverviewTab } from '../components/warehouse-operator/OperatorOverviewTab';
import { OperatorListingTab } from '../components/warehouse-operator/OperatorListingTab';
import AuctionReleases from '../components/auctions/AuctionReleases';
import OperatorPledgesTab from '../components/warehouse-operator/OperatorPledgesTab';
import { OperatorReviewTab } from '../components/warehouse-operator/OperatorReviewTab';

import { useDeepLink } from '../lib/deeplink';
import Icon from '../components/ui/Icon';
// ─── MAIN DASHBOARD ──────────────────────────────────────────────────────────
export default function WarehouseOperatorDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('overview');
  // Notification links: ?tab=invoices|gateout|review|overview&type=…&id=…
  const deepLink = useDeepLink({ validTabs: ['overview', 'invoices', 'gateout', 'pledges', 'listing', 'review'], setTab });
  const [pledges, setPledges] = useState([]); // goods pledged to a bank under eLoan
  const loadPledges = () => apiGetWarehousePledges().then(r => setPledges(Array.isArray(r) ? r : [])).catch(() => {});
  useEffect(() => { loadPledges(); }, []);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [receiptBooking, setReceiptBooking] = useState(null);
  const [rejectBooking, setRejectBooking] = useState(null);
  const [actionError, setActionError] = useState('');
  const [rejectPayDialog, setRejectPayDialog] = useState(null); // booking whose reported payment did not arrive
  const [payDialog, setPayDialog] = useState(null);   // booking whose invoice payment is being confirmed
  const [gateOutDialog, setGateOutDialog] = useState(null); // booking awaiting gate-out request confirmation
  const [askClearance, setAskClearance] = useState(null); // booking awaiting a clearance reference
  const [invoiceDialog, setInvoiceDialog] = useState(null); // booking awaiting invoice-generation confirmation
  const [acceptDialog, setAcceptDialog] = useState(null); // booking awaiting accept confirmation
  const [actioningId, setActioningId] = useState(null);
  const [selectedWarehouseId, setSelectedWarehouseId] = useState(null);
  const [addingAnother, setAddingAnother] = useState(false);
  const [clarifications, setClarifications] = useState([]);
  const [detailBooking, setDetailBooking] = useState(null);

  const loadClarifications = () => {
    apiGetMyProviderClarifications('WAREHOUSE_PROFILE')
      .then(d => setClarifications(Array.isArray(d) ? d : []))
      .catch(() => {});
  };

  const handleRespondToClarification = async (id, message, files, reqId) => {
    const saved = await apiRespondToClarification(id, message, files, reqId);
    loadClarifications();
    return saved;
  };

  const load = (warehouseId) => {
    setLoading(true);
    apiGetWarehouseDashboard(warehouseId || selectedWarehouseId || undefined)
      .then(d => { setData(d); setSelectedWarehouseId(d.warehouse.id); })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  };

  // Switching which of the operator's warehouses is shown (NEW_Changes
  // item 10 — an operator can now run more than one). Passes the id
  // straight through rather than relying on state + a useEffect
  // dependency, so switching doesn't cost an extra redundant fetch.
  const switchWarehouse = (id) => load(id);

  useEffect(() => load(), []);
  useEffect(loadClarifications, []);

  const handleAccept = (booking) => setAcceptDialog(booking);

  const handleComplete = async (booking) => {
    setActionError('');
    setActioningId(booking.id);
    try {
      await apiCompleteBooking(booking.id);
      load();
    } catch (err) {
      setActionError(err.message || 'Could not mark this booking complete.');
    } finally {
      setActioningId(null);
    }
  };

  const handleGenerateInvoice = (b) => setInvoiceDialog(b);
  const handleConfirmPayment = (b) => setPayDialog(b);
  const handleRejectPayment = (b) => setRejectPayDialog(b);
  // The bank sends the warehouse a release letter when the loan is cleared;
  // the operator records its reference here, which frees the goods.
  const handleRecordClearance = (b) => setAskClearance(b);
  const handleRequestGateOut = (b) => setGateOutDialog(b);

  // Documents are private — fetch a fresh short-lived signed URL right
  // when the operator clicks, then open it, rather than keeping a
  // long-lived link in the page.
  const openDoc = async (fetcher, id) => {
    setActionError('');
    try {
      const doc = await fetcher(id);
      if (doc.downloadUrl) window.open(doc.downloadUrl, '_blank', 'noopener');
      else setActionError('This document has not been issued yet.');
    } catch (err) {
      setActionError(err.message || 'Could not open the document.');
    }
  };

  if (loading) {
    return <LoadingState label="Loading your warehouse dashboard…" />;
  }

  if (notFound || !data) {
    return (
      <div style={{ padding: '48px 20px' }}>
        <RegisterWarehouseForm onRegistered={load} />
      </div>
    );
  }

  const { warehouse, stats, recentBookings, warehouses = [] } = data;
  const openClarifications = clarifications.filter(c => c.status === 'OPEN').length;
  const requestedCount = recentBookings.filter(b => String(b.status).toLowerCase() === 'requested').length;
  const toReceiptCount = recentBookings.filter(b => String(b.status).toLowerCase() === 'accepted').length;
  const unpaidCount = recentBookings.filter(b => b.invoice?.status === 'UNPAID').length;
  const submittedCount = recentBookings.filter(b => b.invoice?.status === 'UNPAID' && b.invoice.paymentSubmittedAt).length;
  const attention = [
    submittedCount > 0 && { key: 'paid', icon: 'receipt', text: `${submittedCount} payment${submittedCount > 1 ? 's' : ''} to check and confirm`, cta: 'Review bookings', go: () => setTab('overview') },
    requestedCount > 0 && { key: 'req', icon: 'pending', text: `${requestedCount} booking request${requestedCount > 1 ? 's' : ''} awaiting your decision`, cta: 'Review bookings', go: () => setTab('overview') },
    toReceiptCount > 0 && { key: 'rcpt', icon: 'document', text: `${toReceiptCount} accepted booking${toReceiptCount > 1 ? 's are' : ' is'} waiting for a receipt`, cta: 'Issue receipts', go: () => setTab('overview') },
    unpaidCount > 0 && { key: 'unpaid', icon: 'receipt', text: `${unpaidCount} invoice${unpaidCount > 1 ? 's' : ''} unpaid`, cta: 'View invoices', go: () => setTab('invoices') },
    openClarifications > 0 && { key: 'clar', icon: 'search', text: `${openClarifications} listing review question${openClarifications > 1 ? 's need' : ' needs'} your reply`, cta: 'Open review', go: () => setTab('review') },
  ].filter(Boolean);
  const pledgesToConfirm = pledges.filter(p => p.needsAcknowledgement || p.releases.some(r => r.status === 'INSTRUCTED')).length;
  if (pledgesToConfirm > 0) attention.push({ key: 'pledges', icon: 'bank', text: `${pledgesToConfirm} bank pledge${pledgesToConfirm > 1 ? 's' : ''} to confirm or release`, cta: 'Open pledges', go: () => setTab('pledges') });
  const nav = [
    { id: 'overview', label: 'Bookings', icon: 'checklist', badge: requestedCount },
    { id: 'invoices', label: 'Invoices', icon: 'receipt', badge: unpaidCount },
    { id: 'gateout', label: 'Gate-Out Passes', icon: 'gate' },
    { id: 'pledges', label: 'Bank Pledges', icon: 'bank', badge: pledgesToConfirm },
    { id: 'listing', label: 'Listing Details', icon: 'warehouse' },
    { id: 'review', label: 'Listing Review', icon: 'search', badge: openClarifications },
  ];

  return (
    <PortalLayout
      title={warehouse.name} icon="warehouse"
      description={`${warehouse.city}, ${warehouse.province} · ${warehouse.isVerified ? 'Verified' : 'Pending verification'}`}
      actions={<>
        <Btn variant="outline" size="sm" onClick={() => setMediaOpen(true)}><Icon name="camera" /> Photos & documents</Btn>
        <Btn variant="outline" size="sm" onClick={() => setEditOpen(true)}><Icon name="edit" /> Edit details</Btn>
        <Btn variant="ghost" size="sm" onClick={() => navigate(`/warehouse`)}>View public listing</Btn>
      </>}
      nav={nav} active={tab} onChange={setTab}
      banner={
        /* Warehouse picker — an operator can run more than one warehouse
           (NEW_Changes item 10), so switch between them here. */
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', margin: '0 0 18px' }} role="group" aria-label="Your warehouses">
          {warehouses.map(w => {
            const on = w.id === warehouse.id;
            return (
              <button key={w.id} type="button" onClick={() => switchWarehouse(w.id)} aria-pressed={on}
                style={{
                  padding: '6px 14px', borderRadius: 999, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                  border: `1px solid ${on ? T.green : T.borderStrong}`,
                  background: on ? T.green : '#fff', color: on ? '#fff' : T.text,
                }}>
                {w.name} · {w.city}
              </button>
            );
          })}
          <button type="button" onClick={() => setAddingAnother(true)}
            style={{ padding: '6px 14px', borderRadius: 999, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', border: `1px dashed ${T.borderStrong}`, background: 'transparent', color: T.mid }}>
            <Icon name="plus" /> Add another warehouse
          </button>
        </div>
      }
    >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 14, marginBottom: 24 }}>
          <StatCard label="Total bookings" value={stats.totalBookings} icon="checklist" />
          <StatCard label="Active receipts" value={stats.activeReceipts} icon="document" />
          <StatCard label="Used capacity" value={`${stats.usedCapacityTons.toLocaleString()} t`} icon="warehouse" />
          <StatCard label="Available capacity" value={`${stats.availableCapacityTons.toLocaleString()} t`} icon="package" />
          <StatCard label="Revenue" value={`₨${Number(stats.totalRevenue).toLocaleString()}`} icon="wallet" />
        </div>

        {tab === 'overview' && (
          <ActionRequired items={attention} />
        )}

        {tab === 'overview' && <OperatorOverviewTab setReceiptBooking={setReceiptBooking} setRejectBooking={setRejectBooking} actionError={actionError} actioningId={actioningId} setDetailBooking={setDetailBooking} handleAccept={handleAccept} handleComplete={handleComplete} handleGenerateInvoice={handleGenerateInvoice} handleConfirmPayment={handleConfirmPayment} handleRejectPayment={handleRejectPayment} handleRecordClearance={handleRecordClearance} handleRequestGateOut={handleRequestGateOut} openDoc={openDoc} recentBookings={recentBookings} />}

        {tab === 'invoices' && <OperatorList kind="invoices" fetcher={apiGetOperatorInvoices} onOpen={(row) => openDoc(apiGetInvoice, row.id)} error={actionError} />}
        {tab === 'gateout' && <AuctionReleases />}
        {tab === 'gateout' && <OperatorList kind="gateout" fetcher={apiGetOperatorGateOutPasses} onOpen={(row) => openDoc(apiGetGateOutPass, row.id)} error={actionError} />}

        {tab === 'pledges' && <OperatorPledgesTab focusId={deepLink.params.type === 'loan' ? deepLink.params.id : undefined} onChanged={loadPledges} />}

        {tab === 'listing' && <OperatorListingTab setEditOpen={setEditOpen} warehouse={warehouse} />}

        {tab === 'review' && <OperatorReviewTab clarifications={clarifications} handleRespondToClarification={handleRespondToClarification} />}

      {addingAnother && (
        <Modal title="Add Another Warehouse" onClose={() => setAddingAnother(false)} width={640}>
          <RegisterWarehouseForm onRegistered={() => { setAddingAnother(false); load(); }} />
        </Modal>
      )}

    {rejectPayDialog && (
      <ConfirmDialog
        title="Payment not received" confirmLabel="Send back to depositor" danger
        description={`${rejectPayDialog.invoice?.invoiceNumber} goes back to unpaid and the depositor sees your reason.`}
        reasonLabel="What did you find?" reasonRequired reasonPlaceholder="e.g. Nothing arrived with that reference"
        validate={(_s, reason) => (reason.length < 5 ? 'Please write at least 5 characters.' : null)}
        onConfirm={({ reason }) => apiRejectWarehousePayment(rejectPayDialog.invoice.id, reason)}
        onClose={() => { setRejectPayDialog(null); load(); }}
      />
    )}
    {payDialog && (
      <ConfirmDialog
        title="Confirm payment received"
        description="Confirm that the depositor's payment for this invoice has been received."
        consequences={['The invoice is marked as paid.']}
        confirmLabel="Confirm payment"
        rows={[
          { label: 'Booking', value: payDialog.bookingReference },
          { label: 'Invoice', value: payDialog.invoice?.invoiceNumber },
          { label: 'Amount', value: payDialog.invoice?.amount != null ? `₨${Number(payDialog.invoice.amount).toLocaleString()}` : (payDialog.totalCost != null ? `₨${Number(payDialog.totalCost).toLocaleString()}` : undefined) },
        ]}
        initialState={{ ref: payDialog.invoice?.paymentReference || '' }}
        renderFields={(st, set) => (
          <div>
            <label htmlFor="pay-ref" style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 6 }}>Payment reference (optional)</label>
            <input id="pay-ref" value={st.ref} onChange={e => set({ ref: e.target.value })} placeholder="Bank transfer ID, cheque no., etc." style={{ width: '100%', padding: '9px 12px', border: `1px solid ${T.border}`, borderRadius: 8, fontSize: 13, boxSizing: 'border-box' }} />
          </div>
        )}
        onConfirm={async ({ state }) => { await apiConfirmInvoicePayment(payDialog.invoice.id, state.ref.trim() || undefined); return state.ref.trim(); }}
        success={(ref) => ({
          title: 'Payment recorded',
          message: 'The invoice is marked as paid. AgriConnect did not move any money - this records the payment you received.',
          rows: [{ label: 'Invoice', value: payDialog.invoice?.invoiceNumber }, { label: 'Payment reference', value: ref || 'Not provided' }],
        })}
        onClose={() => { setPayDialog(null); load(); }}
      />
    )}
    {gateOutDialog && (
      <ConfirmDialog
        title="Request gate-out approval"
        description="Request gate-out approval from the depositor for the full stored quantity?"
        consequences={['The depositor is asked to approve the release.', 'A Gate Out Pass is issued only after they approve.']}
        confirmLabel="Send request"
        onConfirm={async () => { await apiRequestGateOut(gateOutDialog.id); }}
        success={() => ({ title: 'Gate-out request sent', message: 'The depositor has been asked to approve the release. A Gate Out Pass is issued only after they approve.', rows: [{ label: 'Booking', value: gateOutDialog.bookingReference }] })}
        onClose={() => { setGateOutDialog(null); load(); }}
      />
    )}
    {invoiceDialog && (
      <ConfirmDialog
        title="Generate invoice"
        description="Issue an invoice to the depositor for this booking?"
        rows={[
          { label: 'Booking', value: invoiceDialog.bookingReference },
          { label: 'Depositor', value: invoiceDialog.depositor?.profile?.fullName },
          { label: 'Commodity', value: invoiceDialog.commodity },
          { label: 'Quantity', value: invoiceDialog.quantityTons != null ? `${invoiceDialog.quantityTons} tons` : undefined },
          { label: 'Booking total', value: invoiceDialog.totalCost != null ? `₨${Number(invoiceDialog.totalCost).toLocaleString()}` : undefined },
        ]}
        consequences={['An invoice with its own number is issued for this booking.', 'You can open the PDF from the Invoices tab and confirm payment once it is received.']}
        confirmLabel="Generate invoice"
        confirmingLabel="Generating…"
        onConfirm={() => apiGenerateInvoice(invoiceDialog.id)}
        success={(inv) => ({
          title: 'Invoice generated',
          reference: inv?.invoiceNumber,
          message: 'The invoice has been issued. Open it from the Invoices tab.',
          rows: [{ label: 'Booking', value: invoiceDialog.bookingReference }],
        })}
        onClose={() => { setInvoiceDialog(null); load(); }}
      />
    )}
    {askClearance && (
      <ConfirmDialog
        title="Report bank clearance"
        description={`${askClearance.receipt?.lien?.bankName || 'The bank'} has cleared the loan. Send its reference to AgriConnect, which checks it with the bank.`}
        rows={[
          { label: 'Booking', value: askClearance.bookingReference },
          { label: 'Bank', value: askClearance.receipt?.lien?.bankName },
        ]}
        consequences={['The goods stay on hold until AgriConnect has checked the reference with the bank.']}
        confirmLabel="Send for checking"
        confirmingLabel="Sending…"
        initialState={{ ref: '' }}
        renderFields={(st, set) => (
          <div>
            <label htmlFor="clearance-ref" style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 6 }}>Bank's release letter / reference number</label>
            <input id="clearance-ref" value={st.ref} onChange={e => set({ ref: e.target.value })} style={{ width: '100%', padding: '9px 12px', border: `1px solid ${T.border}`, borderRadius: 8, fontSize: 13, boxSizing: 'border-box' }} />
          </div>
        )}
        validate={(st) => (st.ref.trim() ? null : "Enter the bank's release letter or reference number.")}
        onConfirm={async ({ state }) => { await apiReleaseLien(askClearance.receipt.lien.id, state.ref.trim()); return state.ref.trim(); }}
        success={(ref) => ({ title: 'Sent for checking', message: 'The goods stay on hold until AgriConnect has checked it with the bank.', rows: [{ label: 'Booking', value: askClearance.bookingReference }, { label: 'Bank reference', value: ref }] })}
        onClose={() => { setAskClearance(null); load(); }}
      />
    )}

      {acceptDialog && (
        <ConfirmDialog
          title={`Accept Booking - ${acceptDialog.bookingReference || ''}`}
          description={`Accept ${acceptDialog.depositor?.profile?.fullName || 'the depositor'}'s request to store ${acceptDialog.quantityTons} tons of ${acceptDialog.commodity}?`}
          rows={[
            { label: 'Quantity', value: `${acceptDialog.quantityTons} tons` },
            { label: 'Duration', value: acceptDialog.durationDays ? `${acceptDialog.durationDays} days` : undefined },
            { label: 'Total cost', value: acceptDialog.totalCost != null ? `₨${Number(acceptDialog.totalCost).toLocaleString()}` : undefined },
          ]}
          consequences={['Capacity is reserved for the depositor.', 'The depositor is notified and brings the goods for receiving.']}
          confirmLabel="Accept booking"
          confirmingLabel="Accepting…"
          onConfirm={() => apiAcceptBooking(acceptDialog.id)}
          success={() => ({ title: 'Booking accepted', message: 'The depositor has been notified.', rows: [{ label: 'Booking', value: acceptDialog.bookingReference }] })}
          onClose={() => { setAcceptDialog(null); load(); }}
        />
      )}

      {detailBooking && (
        <BookingDetailModal
          booking={detailBooking}
          onClose={() => setDetailBooking(null)}
          onAccept={(b) => { setDetailBooking(null); handleAccept(b); }}
          onDecline={(b) => { setDetailBooking(null); setRejectBooking(b); }}
        />
      )}

      {editOpen && (
        <EditWarehouseModal
          warehouse={warehouse}
          onClose={() => setEditOpen(false)}
          onSaved={() => { setEditOpen(false); load(); }}
        />
      )}

      {mediaOpen && (
        <MediaManagerModal
          mode="listing" entityType="warehouse" entityId={warehouse.id}
          title="Warehouse Photos & Documents"
          onClose={() => setMediaOpen(false)}
        />
      )}

      {receiptBooking && (
        <IssueReceiptModal
          booking={receiptBooking}
          onClose={() => { setReceiptBooking(null); load(); }}
          onIssued={() => { setReceiptBooking(null); load(); }}
        />
      )}

      {rejectBooking && (
        <RejectBookingModal
          booking={rejectBooking}
          onClose={() => { setRejectBooking(null); load(); }}
          onRejected={() => { setRejectBooking(null); load(); }}
        />
      )}
    </PortalLayout>
  );
}

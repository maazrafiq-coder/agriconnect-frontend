import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import T from '../theme';
import { apiGetInsuranceProducts, apiGetLoanProducts, apiGetWarehouses, apiGetMyReceipts, apiWithdrawLien, apiGetMyBookings, apiApproveGateOut, apiRejectGateOut } from '../lib/api';
import { adaptWarehouses, adaptReceipts, adaptBookings } from '../lib/adapters';
import { useAuth } from '../context/AuthContext';
import BookingThread from '../components/BookingThread';
import { Modal, TabBar } from '../components/warehouse/shared';
import { PageHeader, StatCard } from '../components/ui';
import { ReceiptDetailModal } from '../components/warehouse/ReceiptDetailModal';
import { BankLienModal } from '../components/warehouse/BankLienModal';
import { InsuranceModal } from '../components/warehouse/InsuranceModal';
import { CancelBookingModal } from '../components/warehouse/CancelBookingModal';
import { BookingModal } from '../components/warehouse/BookingModal';
import { WarehouseDetailModal } from '../components/warehouse/WarehouseDetailModal';
import { BrowseTab } from '../components/warehouse/BrowseTab';
import { BookingsTab } from '../components/warehouse/BookingsTab';
import { ReceiptsTab } from '../components/warehouse/ReceiptsTab';
import { HowItWorksTab } from '../components/warehouse/HowItWorksTab';

import { useApprovalGate } from '../context/ApprovalGate';
import { useDeepLink } from '../lib/deeplink';
import DeepLinkNotice from '../components/DeepLinkNotice';
import ConfirmDialog from '../components/ui/ConfirmDialog';
// ─── MAIN MODULE ──────────────────────────────────────────────────────────────
export default function WarehouseModule() {
  const { user, openLogin } = useAuth();
  const navigate = useNavigate();
  const gate = useApprovalGate();
  const [tab, setTab] = useState('browse');
  const [WAREHOUSES, setWAREHOUSES] = useState([]);
  const [warehousesState, setWarehousesState] = useState('loading'); // loading | ready | error
  const [MY_RECEIPTS, setMY_RECEIPTS] = useState([]);
  const [receiptsState, setReceiptsState] = useState('loading'); // loading | ready | error | guest
  const [MY_BOOKINGS, setMY_BOOKINGS] = useState([]);
  const [bookingsState, setBookingsState] = useState('loading'); // loading | ready | error | guest

  const loadWarehouses = () => {
    setWarehousesState('loading');
    apiGetWarehouses()
      .then(data => { setWAREHOUSES(adaptWarehouses(Array.isArray(data) ? data : [])); setWarehousesState('ready'); })
      .catch(() => {
        setWarehousesState('error');
      });
  };

  const loadReceipts = () => {
    if (!user) { setReceiptsState('guest'); setMY_RECEIPTS([]); return; }
    setReceiptsState('loading');
    apiGetMyReceipts()
      .then(data => { setMY_RECEIPTS(adaptReceipts(Array.isArray(data) ? data : [])); setReceiptsState('ready'); })
      .catch(() => {
        setReceiptsState('error');
      });
  };

  // Depositor-side paperwork actions (NEW_Changes item 10). Documents are
  // private, so a fresh short-lived signed URL is fetched on click.
  const [threadBooking, setThreadBooking] = useState(null);
  const [docError, setDocError] = useState('');
  const [docBusyId] = useState(null);
  const openDoc = async (fetcher, id) => {
    setDocError('');
    try {
      const doc = await fetcher(id);
      if (doc.downloadUrl) window.open(doc.downloadUrl, '_blank', 'noopener');
      else setDocError('This document has not been issued yet.');
    } catch (e) { setDocError(e.message || 'Could not open the document.'); }
  };
  const [gateDecision, setGateDecision] = useState(null); // { passId, approve }
  const [withdrawTarget, setWithdrawTarget] = useState(null); // receipt whose loan application is being withdrawn
  const decideGateOut = (bookingId, passId, approve) => { setDocError(''); setGateDecision({ bookingId, passId, approve }); };

  const loadBookings = () => {
    if (!user) { setBookingsState('guest'); setMY_BOOKINGS([]); return; }
    setBookingsState('loading');
    apiGetMyBookings()
      .then(data => { setMY_BOOKINGS(adaptBookings(Array.isArray(data) ? data : [])); setBookingsState('ready'); })
      .catch(() => setBookingsState('error'));
  };

  useEffect(() => { loadWarehouses(); loadReceipts(); loadBookings(); }, [user]);
  const [filter, setFilter] = useState({ type:'All', province:'All', commodity:'All', search:'' });
  const [bookingWarehouse, setBookingWarehouse] = useState(null);
  const [viewWarehouse, setViewWarehouse] = useState(null);
  const [viewReceipt, setViewReceipt] = useState(null);
  const [lienReceipt, setLienReceipt] = useState(null);
  const [insureReceipt, setInsureReceipt] = useState(null);
  const [cancelBookingTarget, setCancelBookingTarget] = useState(null);

  // Notification links: ?tab=bookings&type=booking&id=… (also receipts).
  const deepLink = useDeepLink({
    validTabs: ['browse', 'bookings', 'receipts', 'howItWorks'],
    setTab,
    lookup: { booking: { ready: bookingsState === 'ready', ids: MY_BOOKINGS.map(b => b.id) } },
  });


  // Guests must not be able to reach the booking / lien / insurance forms at
  // all — trying to submit and only then discovering the request 401'd is a
  // worse experience than being asked to log in up front. The backend
  // (JwtAuthGuard on POST /warehouse/book, /lien/apply, /insurance/buy)
  // remains the real enforcement point; this is just so guests aren't led
  // through a form only to hit an auth wall at the very end.
  const requireAuth = (fn) => (...args) => {
    if (!user) { openLogin(); return; }
    if (!gate.approved) { gate(null, 'use this warehouse service')(); return; }
    fn(...args);
  };
  const handleBook = requireAuth(setBookingWarehouse);
  // Once eLoan is on, loans go through it; until then the original form is used.
  const handlePlaceLien = requireAuth(async (r) => {
    const eloan = await apiGetLoanProducts().catch(() => null);
    if (eloan?.enabled) navigate(`/loans?receipt=${encodeURIComponent(r.id)}`); else setLienReceipt(r);
  });
  // Once eInsurance is on, licensed insurers offer the cover; until then the warehouse's own form is used.
  const handleBuyInsurance = requireAuth(async (r) => {
    const insurers = await apiGetInsuranceProducts().catch(() => null);
    if (insurers?.enabled) navigate(`/insurance?category=WAREHOUSE&subject=${encodeURIComponent(r.id)}`); else setInsureReceipt(r);
  });

  const filtered = useMemo(() => {
    let r = [...WAREHOUSES];
    if (filter.type!=='All') r=r.filter(w=>w.type===filter.type);
    if (filter.province!=='All') r=r.filter(w=>w.province===filter.province);
    if (filter.commodity!=='All') r=r.filter(w=>w.commodities.includes(filter.commodity));
    if (filter.search) r=r.filter(w=>w.name.toLowerCase().includes(filter.search.toLowerCase())||w.city.toLowerCase().includes(filter.search.toLowerCase()));
    return r;
  // WAREHOUSES was missing here: warehouses load asynchronously (state
  // starts as []), and useMemo only recomputes when a *dependency*
  // changes — not on every render — so the list stayed frozen at "no
  // results" until something touched `filter` (e.g. pressing "Clear"),
  // even though the real data had already arrived.
  }, [filter, WAREHOUSES]);

  const stats = [
    ['store', 'Warehouses', WAREHOUSES.length],
    ['package', 'Total capacity', WAREHOUSES.length===0 ? '—' : `${(WAREHOUSES.reduce((s,w)=>s+w.capacity,0)/1000).toFixed(0)}K tons`],
    ['success', 'Available now', WAREHOUSES.length===0 ? '—' : `${(WAREHOUSES.reduce((s,w)=>s+w.available,0)/1000).toFixed(1)}K tons`],
    ['document', 'My receipts', MY_RECEIPTS.length],
    ['bank', 'Under lien', MY_RECEIPTS.filter(r=>r.status==='lien').length],
    ['shield', 'Insured lots', MY_RECEIPTS.filter(r=>r.insurance).length],
  ];

  return (
    <div style={{maxWidth:1200,margin:'0 auto',padding:'28px 20px 56px'}}>
      <PageHeader icon="store" title="Warehouse & storage" description="Book storage, get digital warehouse receipts, apply for bank loans and buy insurance." />
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))',gap:14,marginBottom:24}}>
        {stats.map(([icon,label,val])=><StatCard key={label} label={label} value={val} icon={icon} loading={warehousesState==='loading' && label==='Warehouses'} />)}
      </div>

      {/* MAIN CONTENT */}
      <div>
        <DeepLinkNotice notice={deepLink.notice} onDismiss={deepLink.dismiss} />
        <TabBar
          tabs={[['browse','Browse Warehouses'],['bookings','My Bookings ('+MY_BOOKINGS.length+')'],['receipts','My Receipts ('+MY_RECEIPTS.length+')'],['howItWorks','How It Works']]}
          active={tab} onChange={setTab}
        />

        {/* BROWSE TAB */}
        {tab==='browse' && <BrowseTab warehousesState={warehousesState} loadWarehouses={loadWarehouses} filter={filter} setFilter={setFilter} setViewWarehouse={setViewWarehouse} handleBook={handleBook} filtered={filtered} />}

        {/* MY BOOKINGS TAB */}
        {tab==='bookings' && <BookingsTab openLogin={openLogin} MY_BOOKINGS={MY_BOOKINGS} bookingsState={bookingsState} setThreadBooking={setThreadBooking} docError={docError} docBusyId={docBusyId} openDoc={openDoc} decideGateOut={decideGateOut} loadBookings={loadBookings} setCancelBookingTarget={setCancelBookingTarget} />}

        {/* RECEIPTS TAB */}
        {tab==='receipts' && <ReceiptsTab openLogin={openLogin} setTab={setTab} MY_RECEIPTS={MY_RECEIPTS} receiptsState={receiptsState} loadReceipts={loadReceipts} setViewReceipt={setViewReceipt} />}

        {/* HOW IT WORKS TAB */}
        {tab==='howItWorks' && <HowItWorksTab />}
      </div>

      {/* MODALS */}
      {bookingWarehouse && <BookingModal warehouse={bookingWarehouse} onClose={()=>setBookingWarehouse(null)}/>}
      {viewWarehouse && <WarehouseDetailModal w={viewWarehouse} onClose={()=>setViewWarehouse(null)} onBook={w=>{setViewWarehouse(null);handleBook(w);}}/>}
      {viewReceipt && (
        <ReceiptDetailModal
          receipt={viewReceipt}
          onClose={()=>setViewReceipt(null)}
          onPlaceLien={r=>{setViewReceipt(null);handlePlaceLien(r);}}
          onWithdrawLien={r=>setWithdrawTarget(r)}
          onBuyInsurance={r=>{setViewReceipt(null);handleBuyInsurance(r);}}
        />
      )}
      {lienReceipt && <BankLienModal receipt={lienReceipt} onClose={()=>{setLienReceipt(null); loadReceipts(); loadBookings();}}/>}
      {insureReceipt && <InsuranceModal receipt={insureReceipt} onClose={()=>{setInsureReceipt(null); loadReceipts();}}/>}
      {gateDecision && (
        <ConfirmDialog
          title={gateDecision.approve ? 'Approve gate-out' : 'Reject gate-out'}
          danger={!gateDecision.approve}
          confirmLabel={gateDecision.approve ? 'Approve release' : 'Reject release'}
          description={gateDecision.approve ? 'Approve release of your goods?' : 'Reject this release request?'}
          consequences={gateDecision.approve ? ['A Gate Out Pass will be issued.'] : ['The goods stay in the warehouse.']}
          reasonLabel={gateDecision.approve ? undefined : 'Reason for rejecting this release'}
          reasonRequired={!gateDecision.approve}
          success={() => ({
            icon: gateDecision.approve ? 'gate' : 'success',
            title: gateDecision.approve ? 'Release approved' : 'Release rejected',
            message: gateDecision.approve ? 'The warehouse can now issue your Gate Out Pass.' : 'Your goods stay in the warehouse and the operator has been told why.',
          })}
          onDone={() => setGateDecision(null)}
          onConfirm={async ({ reason }) => {
            if (gateDecision.approve) await apiApproveGateOut(gateDecision.passId);
            else await apiRejectGateOut(gateDecision.passId, reason);
            loadBookings();
          }}
          onClose={() => setGateDecision(null)}
        />
      )}
      {withdrawTarget && (
        <ConfirmDialog
          title="Withdraw loan application" danger confirmLabel="Withdraw application"
          description="Withdraw this loan application?"
          consequences={['Your goods will no longer be on hold.']}
          success={() => ({ title: 'Application withdrawn', message: 'Your goods are no longer on hold.' })}
          onConfirm={async () => { await apiWithdrawLien(withdrawTarget.lien.id); setViewReceipt(null); loadReceipts(); loadBookings(); }}
          onClose={() => setWithdrawTarget(null)}
        />
      )}
      {threadBooking && (
        <Modal title={`Messages — ${threadBooking.reference || threadBooking.warehouseName}`} onClose={()=>{setThreadBooking(null); loadBookings();}} width={560}>
          <div style={{fontSize:12,color:T.muted,marginBottom:10}}>{threadBooking.warehouseName} · {threadBooking.commodity} — {threadBooking.qty} tons</div>
          <BookingThread bookingId={threadBooking.id} closed={['rejected','cancelled'].includes(threadBooking.status)} />
        </Modal>
      )}
      {cancelBookingTarget && (
        <CancelBookingModal
          booking={cancelBookingTarget}
          onClose={()=>{ setCancelBookingTarget(null); loadBookings(); loadWarehouses(); }}
          onCancelled={()=>{ setCancelBookingTarget(null); loadBookings(); loadWarehouses(); }}
        />
      )}
    </div>
  );
}

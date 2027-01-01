import { SellerTestingTab } from '../components/seller/SellerTestingTab';
import { useState, useEffect } from 'react';
import { apiGetReceivedOffers, apiGetOrders, apiGetMyProducts, apiGetIssuedInvoices } from '../lib/api';
import { adaptOffers, adaptOrders, adaptProducts } from '../lib/adapters';
import { useNavigate } from 'react-router-dom';
import { Btn, PortalLayout } from '../components/ui';
import MediaManagerModal from '../components/MediaManager';
import PortalWarehouseTab from '../components/PortalWarehouseTab';
import usePortalProfile from '../lib/usePortalProfile';
import { STATUS_COLORS as SC } from '../components/ui/statusColors';
import T from '../theme';
import { DeclineOfferModal } from '../components/seller/DeclineOfferModal';
import { NewListingModal } from '../components/seller/NewListingModal';
import { SellerOverviewTab } from '../components/seller/SellerOverviewTab';
import { SellerListingsTab } from '../components/seller/SellerListingsTab';
import { SellerOffersTab } from '../components/seller/SellerOffersTab';
import { SellerOrdersTab } from '../components/seller/SellerOrdersTab';
import { awaitingPaymentOrderIds, matchesOrderFilter } from '../lib/orderFilters';
import { SellerMessagesTab } from '../components/seller/SellerMessagesTab';

import { useAuth } from '../context/AuthContext';
import { useApprovalGate } from '../context/ApprovalGate';
import { BORROWER_ROLES } from '../lib/roles';
import MyAuctionsTab from '../components/auctions/MyAuctionsTab';
import MyLoansTab from '../components/loans/MyLoansTab';
import { useDeepLink } from '../lib/deeplink';
import DeepLinkNotice from '../components/DeepLinkNotice';
import Icon from '../components/ui/Icon';
export default function SellerDashboard() {
  const navigate = useNavigate();
  const [tab, setTab] = useState('overview');
  const [declineModal, setDeclineModal] = useState(null);
  const [newListingModal, setNewListingModal] = useState(false);
  const gate = useApprovalGate();
  const { user } = useAuth();
  const canBorrow = BORROWER_ROLES.includes(user?.role);
  const [editListing, setEditListing] = useState(null); // adapted listing being edited
  const [mediaModalProduct, setMediaModalProduct] = useState(null);
  const [activeConvo, setActiveConvo] = useState(0);
  const portal = usePortalProfile();
  const [openOrder, setOpenOrder] = useState(null);
  const [orderFilter, setOrderFilter] = useState('all');
  const [listingFilter, setListingFilter] = useState('all');
  const [offerFilter, setOfferFilter] = useState('all');
  const [activeOffer, setActiveOffer] = useState(null);
  const [OFFERS, setOFFERS] = useState([]);
  const [offersState, setOffersState] = useState('loading');
  const [ORDERS, setORDERS] = useState([]);
  const [ordersState, setOrdersState] = useState('loading');
  const [invoices, setInvoices] = useState([]);
  const [invoicesLoaded, setInvoicesLoaded] = useState(false);
  const [myListings, setMyListings] = useState([]);
  const [listingsState, setListingsState] = useState('loading');
  const [testingIds, setTestingIds] = useState(null); // null until the Testing tab has loaded
  const deepLink = useDeepLink({
    validTabs: ['overview', 'listings', 'offers', 'orders', 'warehouse', 'testing', 'loans', 'auctions', 'messages'],
    setTab,
    lookup: {
      offer: { ready: offersState !== 'loading', ids: OFFERS.map(o => o.id) },
      order: { ready: ordersState !== 'loading', ids: ORDERS.map(o => o.id) },
      listing: { ready: listingsState !== 'loading', ids: myListings.map(p => p.id) },
      invoice: { ready: invoicesLoaded, ids: invoices.map(i => i.id) },
      testing: { ready: testingIds !== null, ids: testingIds || [] },
    },
  });

  const loadOffers = () => {
    setOffersState('loading');
    apiGetReceivedOffers()
      .then(data => { setOFFERS(adaptOffers(Array.isArray(data) ? data : [])); setOffersState('ready'); })
      .catch(() => {
        setOffersState('error');
      });
  };

  const loadOrders = () => {
    setOrdersState('loading');
    apiGetOrders('seller')
      .then(data => { setORDERS(adaptOrders(Array.isArray(data) ? data : [])); setOrdersState('ready'); })
      .catch(() => {
        setOrdersState('error');
      });
  };

  const loadInvoices = () => {
    apiGetIssuedInvoices().then(d => setInvoices(Array.isArray(d) ? d : [])).catch(() => setInvoices([])).finally(() => setInvoicesLoaded(true));
  };

  // An invoice notification opens the order that holds it.
  useEffect(() => {
    if (deepLink.params.type !== 'invoice') return;
    const inv = invoices.find(i => i.id === deepLink.params.id);
    if (inv) setOpenOrder(inv.orderId);
  }, [invoices, deepLink.params.type, deepLink.params.id]);

  const loadListings = () => {
    setListingsState('loading');
    apiGetMyProducts()
      .then(data => { setMyListings(adaptProducts(Array.isArray(data) ? data : [])); setListingsState('ready'); })
      .catch(() => setListingsState('error'));
  };

  useEffect(() => {
    loadOffers();
    loadOrders();
    loadInvoices();
    loadListings();
  }, []);

  // Conversations are derived from the real offers received (one per buyer);
  // there's no separate seller<->buyer chat backend yet.
  const CONVOS = Object.values(OFFERS.reduce((acc, o) => {
    const key = o.buyerId || o.buyer;
    (acc[key] = acc[key] || { name: o.buyer || 'Buyer', offers: [] }).offers.push(o);
    return acc;
  }, {})).map(c => ({
    ...c,
    preview: `${c.offers[0].product} — ${SC[c.offers[0].status]?.l || c.offers[0].status}`,
    unread: c.offers.some(o => o.status === 'pending'),
  }));
  const convo = CONVOS[Math.min(activeConvo, Math.max(CONVOS.length - 1, 0))];

  const activeListingCount = myListings.filter(p => p.status === 'ACTIVE').length;
  const pendingOfferCount = OFFERS.filter(o => o.status === 'pending').length;
  const activeOrderCount = ORDERS.filter(o => !['delivered', 'completed', 'cancelled', 'rejected'].includes(o.status)).length;
  const revenue = ORDERS.filter(o => ['delivered', 'completed'].includes(o.status))
    .reduce((sum, o) => sum + Number(o._raw?.totalAmount || 0), 0);

  const goTab = (t, filter) => {
    if (t === 'orders') setOrderFilter(filter || 'all');
    if (t === 'listings') setListingFilter(filter || 'all');
    if (t === 'offers') setOfferFilter(filter || 'all');
    setOpenOrder(null); setTab(t);
  };
  const payingIds = awaitingPaymentOrderIds(invoices);
  const awaitingPaymentCount = ORDERS.filter(o => matchesOrderFilter(o, 'payment', payingIds)).length;
  // [label, value, icon, onClick] — every count opens the list it is counting
  const statsCards = [
    ['Active listings', activeListingCount, 'package', () => goTab('listings', 'ACTIVE')],
    ['Pending offers', pendingOfferCount, 'message', () => goTab('offers', 'pending')],
    ['Active orders', activeOrderCount, 'checklist', () => goTab('orders', 'active')],
    ['Awaiting payment', awaitingPaymentCount, 'receipt', () => goTab('orders', 'payment')],
    ['Completed sales', `₨${revenue.toLocaleString()}`, 'wallet', () => goTab('orders', 'completed')],
    ['Average rating', portal.avgRating ?? '—', 'star'],
  ];
  const pendingListings = myListings.filter(p => p.status === 'PENDING_REVIEW').length;
  const awaitingAcceptance = ORDERS.filter(o => o.status === 'pending').length;
  const pendingActions = [
    awaitingAcceptance > 0 && { key: 'accept', icon: 'checklist', text: `${awaitingAcceptance} order${awaitingAcceptance > 1 ? 's' : ''} awaiting your acceptance`, cta: 'Review orders', go: () => goTab('orders', 'acceptance') },
    pendingOfferCount > 0 && { key: 'offers', icon: 'message', text: `${pendingOfferCount} offer${pendingOfferCount > 1 ? 's' : ''} awaiting your response`, cta: 'Review offers', go: () => goTab('offers', 'pending') },
    pendingListings > 0 && { key: 'review', icon: 'pending', text: `${pendingListings} listing${pendingListings > 1 ? 's are' : ' is'} awaiting admin review`, cta: 'View listings', go: () => goTab('listings', 'PENDING_REVIEW') },
  ].filter(Boolean);
  const nav = [
    { id: 'overview', label: 'Overview', icon: 'dashboard' },
    { id: 'listings', label: 'Listings', icon: 'package' },
    { id: 'offers', label: 'Offers', icon: 'message', badge: pendingOfferCount },
    { id: 'orders', label: 'Orders', icon: 'checklist', badge: awaitingAcceptance, badgeLabel: 'awaiting acceptance' },
    { id: 'auctions', label: 'Auctions', icon: 'chart' },
    { id: 'warehouse', label: 'Warehouse', icon: 'warehouse' },
    { id: 'testing', label: 'Testing', icon: 'lab' },
    ...(canBorrow ? [{ id: 'loans', label: 'Loans', icon: 'bank' }] : []),
    { id: 'messages', label: 'Messages', icon: 'mail' },
  ];

  return (
    <PortalLayout
      title="Seller Portal" description={portal.subtitle || 'Listings, offers and orders in one place'} icon="wheat"
      actions={<Btn onClick={gate(() => setNewListingModal(true), 'create a listing')}><Icon name="plus" size="md" /> New listing</Btn>}
      nav={nav} active={tab} onChange={setTab}
      banner={<DeepLinkNotice notice={deepLink.notice} onDismiss={deepLink.dismiss} />}
    >

      {/* OVERVIEW */}
      {tab === 'overview' && <SellerOverviewTab pendingActions={pendingActions} OFFERS={OFFERS} offersState={offersState} ORDERS={ORDERS} ordersState={ordersState} loadOffers={loadOffers} loadOrders={loadOrders} statsCards={statsCards} />}

      {/* LISTINGS */}
      {tab === 'listings' && <SellerListingsTab navigate={navigate} setNewListingModal={setNewListingModal} setEditListing={setEditListing} setMediaModalProduct={setMediaModalProduct} myListings={myListings} setMyListings={setMyListings} listingsState={listingsState} loadListings={loadListings} filter={listingFilter} setFilter={setListingFilter} />}

      {/* OFFERS */}
      {tab === 'offers' && <SellerOffersTab setDeclineModal={setDeclineModal} OFFERS={OFFERS} offersState={offersState} loadOffers={loadOffers} loadOrders={loadOrders} loadListings={loadListings} filter={offerFilter} setFilter={setOfferFilter} />}

      {/* ORDERS */}
      {tab === 'orders' && <SellerOrdersTab openOrder={openOrder} setOpenOrder={setOpenOrder} ORDERS={ORDERS} ordersState={ordersState} loadOrders={loadOrders} loadListings={loadListings} invoices={invoices} loadInvoices={loadInvoices} filter={orderFilter} setFilter={setOrderFilter} focusInvoiceId={deepLink.params.type === 'invoice' ? deepLink.params.id : undefined} />}

      {/* MESSAGES — derived from real offers */}
      {tab === 'messages' && <SellerMessagesTab setActiveConvo={setActiveConvo} activeOffer={activeOffer} setActiveOffer={setActiveOffer} CONVOS={CONVOS} convo={convo} />}

      {/* WAREHOUSE TAB */}
      {tab === 'warehouse' && <PortalWarehouseTab accent={T.green} />}

      {/* eLOAN */}
      {tab === 'loans' && canBorrow && <MyLoansTab focusId={deepLink.params.type === 'loan' ? deepLink.params.id : undefined} />}

      {tab === 'auctions' && <MyAuctionsTab link={deepLink.params} />}

      {/* TESTING (Milestone 3) */}
      {tab === 'testing' && <SellerTestingTab onLoaded={setTestingIds} />}

      {declineModal && <DeclineOfferModal offer={declineModal} onClose={() => setDeclineModal(null)} onDeclined={() => {
        setDeclineModal(null);
        loadOffers(); // the server closed the round; re-read instead of patching local state
      }} />}

      {newListingModal && (
        <NewListingModal
          onClose={() => setNewListingModal(false)}
          onCreated={(created) => {
            setMyListings(prev => [adaptProducts([created])[0], ...prev]);
            setNewListingModal(false);
          }}
        />
      )}

      {editListing && (
        <NewListingModal
          listing={editListing}
          onClose={() => setEditListing(null)}
          onSaved={(updated) => {
            const merged = adaptProducts([{ ...editListing._raw, ...updated }])[0];
            setMyListings(prev => prev.map(x => x.id === editListing.id ? merged : x));
            setEditListing(null);
            loadListings(); // a rejected listing flips back to Pending Review server-side
          }}
        />
      )}

      {mediaModalProduct && (
        <MediaManagerModal
          mode="product"
          entityId={mediaModalProduct._raw?.id || mediaModalProduct.id}
          title={`Photos & Documents — ${mediaModalProduct.name}`}
          onClose={() => setMediaModalProduct(null)}
          onPrimaryChange={(url) => {
            setMyListings(prev => prev.map(x =>
              x.id === mediaModalProduct.id ? { ...x, images: [url, ...(x.images || []).filter(u => u !== url)] } : x
            ));
          }}
        />
      )}
    </PortalLayout>
  );
}

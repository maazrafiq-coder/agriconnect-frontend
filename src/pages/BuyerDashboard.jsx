import TestRequestTimeline from '../components/testing/TestRequestTimeline';
import BuyerQuoteActions from '../components/testing/BuyerQuoteActions';
import BuyerResults from '../components/testing/BuyerResults';
import { useState, useEffect } from 'react';
import { apiGetOrders, apiGetMyTestingRequests, apiGetMyTransportRequests, apiGetTestingReportFile, apiCancelTestRequest, apiGetSavedProducts, apiGetSentOffers, apiAcceptCounter, apiWithdrawOffer, apiSaleGetMyInvoices } from '../lib/api';
import { adaptOrders, adaptProducts, adaptTestingRequests, adaptTransportRequests } from '../lib/adapters';
import TransportRequestCard from '../components/TransportRequestCard';
import { useNavigate } from 'react-router-dom';
import { STATUS_COLORS as SC } from '../components/ui/statusColors';
import { Card, Btn, StatCard, PortalLayout, StatusBadge, LoadingState, ErrorState, EmptyState, ActionRequired, DataTable } from '../components/ui';
import ProductCard from '../components/ProductCard';
import OfferThread from '../components/OfferThread';
import OrderActions from '../components/OrderActions';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import AcceptRoundDialog from '../components/offers/AcceptRoundDialog';
import ProposeRoundFlow from '../components/offers/ProposeRoundFlow';
import NegotiationTimeline from '../components/NegotiationTimeline';
import OrderTermsAndInvoices from '../components/invoices/OrderTermsAndInvoices';
import { currentRound, turnOf } from '../lib/offerRounds';
import { describeTerms, money } from '../lib/paymentTerms';
import PortalWarehouseTab from '../components/PortalWarehouseTab';
import usePortalProfile from '../lib/usePortalProfile';
import T from '../theme';
import { clickable } from '../lib/a11y';
import { useDeepLink } from '../lib/deeplink';
import DeepLinkNotice from '../components/DeepLinkNotice';

import Icon from '../components/ui/Icon';
export default function BuyerDashboard() {
  const navigate = useNavigate();
  const [tab, setTab] = useState('overview');
  const [ORDERS, setORDERS] = useState([]);
  const [ordersState, setOrdersState] = useState('loading'); // loading | ready | error
  const [TESTING, setTESTING] = useState([]);
  const [testingState, setTestingState] = useState('loading');
  const [TRANSPORT, setTRANSPORT] = useState([]);
  const [transportState, setTransportState] = useState('loading');
  const [reportError, setReportError] = useState('');
  const [savedProducts, setSavedProducts] = useState([]);
  const portal = usePortalProfile();
  const [openOrder, setOpenOrder] = useState(null);
  const [sentOffers, setSentOffers] = useState([]);
  const [activeOffer, setActiveOffer] = useState(null);
  const [offerBusy, setOfferBusy] = useState(null);
  const [offerConfirm, setOfferConfirm] = useState(null); // { kind: 'decline'|'withdraw', o }
  const [acceptingOffer, setAcceptingOffer] = useState(null);  // raw offer being accepted
  const [counteringOffer, setCounteringOffer] = useState(null); // raw offer being countered back
  const [historyOffer, setHistoryOffer] = useState(null);
  const [offerError, setOfferError] = useState('');
  const [offersLoaded, setOffersLoaded] = useState(false);
  const [invoices, setInvoices] = useState([]);
  const [invoicesLoaded, setInvoicesLoaded] = useState(false);

  const loadOffers = () =>
    apiGetSentOffers().then(d => setSentOffers(Array.isArray(d) ? d : [])).catch(() => setSentOffers([])).finally(() => setOffersLoaded(true));
  const loadInvoices = () =>
    apiSaleGetMyInvoices().then(d => setInvoices(Array.isArray(d) ? d : [])).catch(() => setInvoices([])).finally(() => setInvoicesLoaded(true));

  const withdrawOffer = (o, declining) => setOfferConfirm({ kind: declining ? 'decline' : 'withdraw', o });
  const doOfferAction = async ({ o }) => {
    setOfferBusy(o.id); setOfferError('');
    try {
      await apiWithdrawOffer(o.id);
      await loadOffers();
    } finally { setOfferBusy(null); }
  };

  const loadOrders = () => {
    setOrdersState('loading');
    apiGetOrders('buyer')
      .then(data => { setORDERS(adaptOrders(Array.isArray(data) ? data : [])); setOrdersState('ready'); })
      .catch(() => {
        setOrdersState('error');
      });
  };

  const loadTransport = () => {
    setTransportState('loading');
    apiGetMyTransportRequests('requester')
      .then(d => { setTRANSPORT(adaptTransportRequests(Array.isArray(d) ? d : [])); setTransportState('ready'); })
      .catch(() => setTransportState('error'));
  };

  // Lab report files are private: mint a fresh short-lived link on every click.
  const openReport = async (t) => {
    setReportError('');
    try {
      if (t.hasReportFile) {
        const { url } = await apiGetTestingReportFile(t.id);
        window.open(url, '_blank', 'noopener');
      } else if (t.reportUrl) {
        window.open(t.reportUrl, '_blank', 'noopener');
      }
    } catch (e) { setReportError(e?.message || 'Could not open the report.'); }
  };

  const loadTesting = () => {
    setTestingState('loading');
    apiGetMyTestingRequests('requester')
      .then(data => { setTESTING(adaptTestingRequests(Array.isArray(data) ? data : [])); setTestingState('ready'); })
      .catch(() => {
        setTestingState('error');
      });
  };

  useEffect(() => {
    loadOrders();
    loadTesting();
    loadTransport();

    loadOffers();
    loadInvoices();

    apiGetSavedProducts()
      .then(data => setSavedProducts(adaptProducts((data || []).map(s => s.product))))
      .catch(() => setSavedProducts([]));
  }, []);

  // Notification links: ?tab=offers&type=offer&id=… opens that tab and highlights the record.
  const deepLink = useDeepLink({
    validTabs: ['overview', 'saved', 'offers', 'orders', 'messages', 'testing', 'transport', 'warehouse'],
    setTab,
    lookup: {
      offer: { ready: offersLoaded, ids: sentOffers.map(o => o.id) },
      order: { ready: ordersState !== 'loading', ids: ORDERS.map(o => o.id) },
      invoice: { ready: invoicesLoaded, ids: invoices.map(i => i.id) },
      testing: { ready: testingState !== 'loading', ids: TESTING.map(t => t.id) },
      transport: { ready: transportState !== 'loading', ids: TRANSPORT.map(r => r.id) },
    },
  });

  // An invoice notification opens the order that holds it.
  useEffect(() => {
    if (deepLink.params.type !== 'invoice') return;
    const inv = invoices.find(i => i.id === deepLink.params.id);
    if (inv) setOpenOrder(inv.orderId);
  }, [invoices, deepLink.params.type, deepLink.params.id]);

  const activeOrderCount = ORDERS.filter(o => !['delivered', 'completed', 'cancelled', 'rejected'].includes(o.status)).length;
  const totalSpent = ORDERS.filter(o => o.status !== 'cancelled').reduce((sum, o) => sum + Number(o._raw?.totalAmount || 0), 0);
  const awaitingCounter = sentOffers.filter(o => turnOf(o) === 'BUYER');
  const unpaidInvoices = invoices.filter(i => i.status === 'ISSUED');
  const pendingActions = [
    ...awaitingCounter.map(o => ({ key: 'o' + o.id, icon: 'message', text: `${o.product?.seller?.profile?.fullName || 'The seller'} countered your offer on ${o.product?.name || 'a listing'}`, cta: 'Respond', go: () => setTab('offers') })),
    ...unpaidInvoices.map(i => ({ key: 'i' + i.id, icon: 'receipt', text: `Invoice${i.invoiceNumber ? ' ' + i.invoiceNumber : ''} is awaiting your payment`, cta: 'View orders', go: () => setTab('orders') })),
  ];
  const statsCards = [
    ['Active orders', activeOrderCount, 'checklist'],
    ['Saved products', savedProducts.length, 'heart'],
    ['Lab reports', TESTING.filter(t => t.report).length, 'lab'],
    ['Total ordered', `₨${totalSpent.toLocaleString()}`, 'wallet'],
  ];
  const nav = [
    { id: 'overview', label: 'Overview', icon: 'dashboard' },
    { id: 'saved', label: 'Saved', icon: 'heart' },
    { id: 'offers', label: 'Offers', icon: 'message', badge: awaitingCounter.length },
    { id: 'orders', label: 'Orders', icon: 'checklist' },
    { id: 'messages', label: 'Messages', icon: 'mail' },
    { id: 'testing', label: 'Testing', icon: 'lab' },
    { id: 'transport', label: 'Transport', icon: 'truck' },
    { id: 'warehouse', label: 'Warehouse', icon: 'warehouse' },
  ];

  return (
    <PortalLayout
      title="Buyer Portal" description={portal.subtitle || 'Offers, orders and services in one place'} icon="cart"
      actions={<Btn onClick={() => navigate('/marketplace')}><Icon name="search" size="md" /> Browse marketplace</Btn>}
      nav={nav} active={tab} onChange={setTab}
      banner={<DeepLinkNotice notice={deepLink.notice} onDismiss={deepLink.dismiss} />}
    >

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 14, marginBottom: 24 }}>
            {statsCards.map(([label, val, icon]) => <StatCard key={label} label={label} value={val} icon={icon} />)}
          </div>

          <ActionRequired items={pendingActions} />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 16 }}>
            <Card>
              <h2 style={{ margin: '0 0 14px', fontSize: 17, fontWeight: 600, color: T.green }}>Recent Orders</h2>
              {ordersState === 'loading' && <LoadingState label="Loading orders…" />}
              {ordersState === 'error' && <ErrorState message="Could not load your orders." onRetry={loadOrders} />}
              {ordersState === 'ready' && ORDERS.length === 0 && <EmptyState icon="checklist" title="No orders yet" />}
              {ordersState === 'ready' && ORDERS.slice(0, 5).map(o => (
                <div key={o.id} style={{ padding: '10px 0', borderBottom: `1px solid ${T.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{o.product}</div>
                    <div style={{ fontSize: 12, color: T.muted }}>{o.id} · {o.qty} · {o.value}</div>
                  </div>
                  <StatusBadge status={o.status} />
                </div>
              ))}
            </Card>

            <Card>
              <h2 style={{ margin: '0 0 14px', fontSize: 17, fontWeight: 600, color: T.green }}>Testing Reports</h2>
              {testingState === 'loading' && <LoadingState label="Loading testing requests…" />}
              {testingState === 'error' && <ErrorState message="Could not load testing requests." onRetry={loadTesting} />}
              {testingState === 'ready' && TESTING.length === 0 && <EmptyState icon="lab" title="No testing requests yet" />}
              {testingState === 'ready' && TESTING.slice(0, 5).map(t => (
                <div key={t.id} style={{ padding: '10px 0', borderBottom: `1px solid ${T.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{t.product}</div>
                    <div style={{ fontSize: 12, color: T.muted }}>{t.agency}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <StatusBadge status={t.status} />
                    {t.report && <span style={{ fontSize: 12 }}><Icon name="document" /></span>}
                  </div>
                </div>
              ))}
            </Card>
          </div>
        </div>
      )}

      {/* SAVED */}
      {tab === 'saved' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600, color: T.green }}>Saved Products</h2>
            <Btn variant="secondary" size="sm" onClick={() => navigate('/marketplace')}>Browse More</Btn>
          </div>
          {savedProducts.length === 0 ? (
            <EmptyState icon="heart" title="No saved products yet" subtitle="Products you save while browsing the marketplace will show up here." />
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(240px,1fr))', gap: 14 }}>
              {savedProducts.map(p => <ProductCard key={p.id} product={p} />)}
            </div>
          )}
        </div>
      )}

      {/* OFFERS — track negotiations; answer counter-offers */}
      {tab === 'offers' && (
        <Card>
          <h2 style={{ margin: '0 0 16px', fontSize: 17, fontWeight: 600, color: T.green }}>Offers You've Made</h2>
          {offerError && <div style={{ fontSize: 13, color: T.danger, background: '#FBEEEC', padding: '8px 12px', borderRadius: 7, marginBottom: 12 }}><Icon name="warning" /> {offerError}</div>}
          {sentOffers.length === 0 && <EmptyState icon="message" title="No offers yet" subtitle="Make an offer on a marketplace listing and track it here." />}
          {sentOffers.map(o => {
            const st = String(o.status).toLowerCase();
            const unit = o.product?.unit || '';
            const cur = currentRound(o);
            const turn = turnOf(o);
            return (
              <div key={o.id} data-focus-id={o.id} style={{ padding: '14px 0', borderBottom: `1px solid ${T.border}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{o.product?.name}</div>
                    <div style={{ fontSize: 13, color: T.muted, margin: '3px 0' }}>
                      {o.product?.seller?.profile?.fullName || 'Seller'} · asking {money(o.product?.askingPrice)} per {unit}
                    </div>
                    {cur ? (
                      <div style={{ fontSize: 13, marginTop: 4 }}>
                        <span style={{ fontWeight: 600, color: turn === 'BUYER' ? T.warnText : undefined }}>{cur.proposerRole === 'SELLER' ? "Seller's counter" : 'You proposed'}:</span>{' '}
                        {money(cur.price)} per {unit} × {cur.quantity} = <strong>{money(Number(cur.price) * cur.quantity)}</strong>
                        <div style={{ color: T.muted, fontSize: 12 }}>{describeTerms(cur.paymentTerms)}</div>
                        {cur.message && <div style={{ fontStyle: 'italic', marginTop: 3 }}>"{cur.message}"</div>}
                      </div>
                    ) : (
                      <div style={{ fontSize: 13, marginTop: 4 }}>{o.quantity} {unit} · You offered <strong style={{ color: T.goldText }}>{money(o.offeredPrice)}</strong></div>
                    )}
                    {st === 'rejected' && o.rejectionReason && <div style={{ fontSize: 12, color: T.danger, marginTop: 4 }}>Declined: {o.rejectionReason}</div>}
                    {['pending', 'countered'].includes(st) && o.expiresAt && (
                      <div style={{ fontSize: 12, color: T.muted, marginTop: 4 }}>Expires {new Date(o.expiresAt).toLocaleString()}</div>
                    )}
                    {(o.rounds || []).length > 0 && (
                      <button type="button" onClick={() => setHistoryOffer(historyOffer === o.id ? null : o.id)} style={{ background: 'none', border: 'none', padding: 0, marginTop: 6, color: T.info, fontSize: 12, cursor: 'pointer', fontFamily: 'inherit' }}>
                        {historyOffer === o.id ? 'Hide negotiation history' : `Negotiation history (${o.rounds.length} round${o.rounds.length > 1 ? 's' : ''})`}
                      </button>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 7, alignItems: 'center', flexWrap: 'wrap' }}>
                    <StatusBadge status={st} />
                    {turn === 'BUYER' && (
                      <>
                        <Btn variant="primary" size="sm" disabled={offerBusy === o.id} onClick={() => setAcceptingOffer(o)}>Accept counter</Btn>
                        <Btn variant="secondary" size="sm" disabled={offerBusy === o.id} onClick={() => setCounteringOffer(o)}>Counter back</Btn>
                        <Btn variant="ghost" size="sm" disabled={offerBusy === o.id} onClick={() => withdrawOffer(o, true)}>Decline</Btn>
                      </>
                    )}
                    {turn === 'SELLER' && (
                      <Btn variant="ghost" size="sm" disabled={offerBusy === o.id} onClick={() => withdrawOffer(o, false)}>Withdraw</Btn>
                    )}
                    {!['expired', 'withdrawn'].includes(st) && (
                      <Btn variant="ghost" size="sm" onClick={() => { setActiveOffer(o.id); setTab('messages'); }}>Message seller</Btn>
                    )}
                  </div>
                </div>
                {historyOffer === o.id && (
                  <div style={{ background: T.surface, borderRadius: 8, padding: 12, marginTop: 10 }}>
                    <NegotiationTimeline rounds={o.rounds} unit={unit} viewerRole="BUYER" />
                  </div>
                )}
              </div>
            );
          })}
        </Card>
      )}

      {/* ORDERS */}
      {tab === 'orders' && (
        <Card>
          <h2 style={{ margin: '0 0 16px', fontSize: 17, fontWeight: 600, color: T.green }}>All Orders</h2>
          {ordersState === 'loading' && <LoadingState label="Loading orders…" />}
          {ordersState === 'error' && <ErrorState message="Could not load your orders." onRetry={loadOrders} />}
          {ordersState === 'ready' && ORDERS.length === 0 && <EmptyState icon="checklist" title="No orders yet" subtitle="Orders you place in the marketplace will appear here." />}
          {ordersState === 'ready' && ORDERS.length > 0 && (
            <DataTable
              ariaLabel="Your orders"
              rows={ORDERS}
              rowProps={(o) => ({ 'data-focus-id': o.id })}
              expandedId={openOrder}
              renderExpanded={(o) => (
                <div style={{ fontSize: 13 }}>
                  {o.timeline?.length ? o.timeline.map((h, i) => (
                    <div key={i} style={{ padding: '3px 0' }}>
                      <strong>{(SC[h.status]?.l) || h.status}</strong> · {h.date}{h.note ? ` — ${h.note}` : ''}
                    </div>
                  )) : <span style={{ color: T.muted }}>No status history recorded yet.</span>}
                  <OrderTermsAndInvoices order={o} role="buyer" invoices={invoices.filter(i => i.orderId === o._raw?.id)} onChanged={() => { loadInvoices(); loadOrders(); }} focusInvoiceId={deepLink.focusId} />
                </div>
              )}
              columns={[
                { key: 'id', header: 'Order', nowrap: true, render: (o) => <span style={{ fontWeight: 600, color: T.green }}>{o.id}</span> },
                { key: 'product', header: 'Product', render: (o) => (
                  <span style={{ display: 'inline-block', minWidth: 170 }}><span style={{ fontWeight: 600 }}>{o.product}</span><div style={{ fontSize: 12, color: T.muted }}>Seller: {o.seller}</div>{o.eta && o.eta !== '—' && <div style={{ fontSize: 12, color: T.green, fontWeight: 600 }}>ETA: {o.eta}</div>}</span>
                ) },
                { key: 'qty', header: 'Quantity', nowrap: true, render: (o) => o.qty },
                { key: 'value', header: 'Total', nowrap: true, render: (o) => <strong>{o.value}</strong> },
                { key: 'date', header: 'Ordered', nowrap: true, render: (o) => o.date },
                { key: 'status', header: 'Status', render: (o) => <StatusBadge status={o.status} /> },
                { key: 'actions', header: 'Actions', noLabel: true, align: 'right', render: (o) => (
                  <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    <OrderActions order={o} role="buyer" onChanged={loadOrders} />
                    <Btn variant="ghost" size="sm" aria-expanded={openOrder === o.id} onClick={() => setOpenOrder(openOrder === o.id ? null : o.id)}>{openOrder === o.id ? 'Hide details' : 'Details'}</Btn>
                  </span>
                ) },
              ]}
            />
          )}
        </Card>
      )}

      {/* MESSAGES — chat with sellers about your offers */}
      {tab === 'messages' && (
        sentOffers.length === 0 ? (
          <Card><EmptyState icon="mail" title="No messages yet" subtitle="Make an offer on a listing and you can chat with the seller here." /></Card>
        ) : (() => {
          const cur = sentOffers.find(o => o.id === activeOffer) || sentOffers[0];
          return (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', border: `1px solid ${T.border}`, borderRadius: 12, overflow: 'hidden' }}>
              <div style={{ borderRight: `1px solid ${T.border}`, background: T.surface }}>
                <div style={{ padding: '13px 16px', borderBottom: `1px solid ${T.border}`, fontWeight: 600, fontSize: 13, color: T.green }}>Your offers</div>
                {sentOffers.map(o => (
                  <div key={o.id} {...clickable(() => setActiveOffer(o.id))} style={{ padding: '11px 16px', borderBottom: `1px solid ${T.border}`, cursor: 'pointer', background: cur.id === o.id ? '#EDF2F7' : 'transparent' }}>
                    <div style={{ fontWeight: cur.id === o.id ? 700 : 500, fontSize: 13 }}>{o.product?.seller?.profile?.fullName || 'Seller'}</div>
                    <div style={{ fontSize: 12, color: T.muted }}>{o.product?.name} · ₨{Number(o.offeredPrice).toLocaleString()} · {String(o.status).toLowerCase()}</div>
                  </div>
                ))}
              </div>
              <div style={{ gridColumn: 'span 2', display: 'flex', flexDirection: 'column' }}>
                <div style={{ padding: '13px 16px', borderBottom: `1px solid ${T.border}`, fontWeight: 600, fontSize: 13 }}>{cur.product?.seller?.profile?.fullName || 'Seller'} — {cur.product?.name}</div>
                <OfferThread key={cur.id} offerId={cur.id} closed={['EXPIRED', 'WITHDRAWN'].includes(cur.status)} />
              </div>
            </div>
          );
        })()
      )}

      {/* TESTING */}
      {tab === 'testing' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600, color: T.green }}>Testing Requests</h2>
            <Btn variant="teal" size="sm" onClick={() => navigate('/testing')}>+ Request Test</Btn>
          </div>
          {reportError && <div style={{ color: '#9B2C24', fontSize: 13, marginBottom: 10 }}><Icon name="warning" /> {reportError}</div>}
          {testingState === 'loading' && <LoadingState label="Loading testing requests…" />}
          {testingState === 'error' && <ErrorState message="Could not load testing requests." onRetry={loadTesting} />}
          {testingState === 'ready' && TESTING.length === 0 && <EmptyState icon="lab" title="No testing requests yet" subtitle="Request a lab test from a product page to see it here." />}
          {testingState === 'ready' && TESTING.map(t => (
            <div key={t.id} data-focus-id={t.id}><Card style={{ marginBottom: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13, color: T.green, marginBottom: 3 }}>{t.id}</div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{t.product}</div>
                  <div style={{ fontSize: 13, color: T.muted }}>{t.agency} · {t.date}</div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <StatusBadge status={t.status} />
                  {['awaiting_seller','requested','quoted','quote_rejected','quote_expired'].includes(t.status) && <Btn variant="secondary" size="sm" onClick={async () => { try { await apiCancelTestRequest(t.id); loadTesting(); } catch { setReportError('Could not cancel the request.'); } }}>Cancel</Btn>}
                  {(t.reportUrl || t.hasReportFile) && <Btn variant="secondary" size="sm" onClick={() => openReport(t)}><Icon name="document" /> View Report</Btn>}
                </div>
              </div>
              {t.metrics.length > 0 && <div style={{ fontSize: 13, marginTop: 6 }}><strong>Tests:</strong> {t.metrics.join(', ')}</div>}
              {t.awaitingSeller && <div style={{ fontSize: 13, color: T.warnText, marginTop: 4 }}>Waiting for the seller to confirm availability and sample arrangements.</div>}
              {t.sellerRejectReason && <div style={{ fontSize: 13, color: T.dangerText, marginTop: 4 }}>The seller declined: {t.sellerRejectReason}</div>}
              {t.sellerNote && <div style={{ fontSize: 13, color: T.muted, marginTop: 4 }}>Seller note: {t.sellerNote}</div>}
              <BuyerQuoteActions request={t} onChanged={loadTesting} />
              <BuyerResults request={t} onChanged={loadTesting} />
              <TestRequestTimeline requestId={t.id} />
            </Card></div>
          ))}
        </div>
      )}

      {/* TRANSPORT */}
      {tab === 'transport' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600, color: T.green }}>Transport Requests</h2>
            <Btn variant="cyan" size="sm" onClick={() => navigate('/transport')}>+ Request Transport</Btn>
          </div>
          {transportState === 'loading' && <LoadingState label="Loading transport requests…" />}
          {transportState === 'error' && <ErrorState message="Could not load transport requests." onRetry={loadTransport} />}
          {transportState === 'ready' && TRANSPORT.length === 0 && <EmptyState icon="truck" title="No transport requests yet" subtitle="Request a quote from a transporter and it will show up here." />}
          {transportState === 'ready' && TRANSPORT.map(r => <div key={r.id} data-focus-id={r.id}><TransportRequestCard r={r} onChanged={loadTransport} /></div>)}
        </div>
      )}

      {/* WAREHOUSE TAB */}
      {tab === 'warehouse' && <PortalWarehouseTab accent="#8A5A0B" />}

      {acceptingOffer && (
        <AcceptRoundDialog offer={acceptingOffer} role="BUYER" accept={apiAcceptCounter}
          onClose={() => { setAcceptingOffer(null); loadOffers(); loadOrders(); }}
          onDone={() => { setAcceptingOffer(null); loadOffers(); loadOrders(); setTab('orders'); }} />
      )}
      {counteringOffer && (
        <ProposeRoundFlow offer={counteringOffer} role="BUYER"
          onClose={() => { setCounteringOffer(null); loadOffers(); }} />
      )}
      {offerConfirm && (() => {
        const { kind } = offerConfirm;
        const copy = kind === 'decline'
          ? { title: 'Decline counter-offer', confirmLabel: 'Decline counter', danger: true, description: "Decline the seller's counter-offer? The offer will be closed - you can still make a new one." }
          : { title: 'Withdraw offer', confirmLabel: 'Withdraw offer', danger: true, description: 'Withdraw this offer? The seller will no longer be able to accept it.' };
        return <ConfirmDialog {...copy} onConfirm={() => doOfferAction(offerConfirm)} onClose={() => setOfferConfirm(null)} />;
      })()}
    </PortalLayout>
  );
}

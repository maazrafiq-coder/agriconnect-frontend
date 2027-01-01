// One auction, live. Everyone can watch; approved users take part.
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { apiCancelAuction, apiGetAuction, apiGetAuctionBids } from '../lib/api';
import { describeError } from '../lib/errors';
import { useAuth } from '../context/AuthContext';
import { useApprovalGate } from '../context/ApprovalGate';
import { SELLER_ROLES } from '../lib/roles';
import { amountOf, day, extensionLabel, isOver, moment, pkr, requirementLabel, toleranceLabel, typeLabel, useAuctionLive } from '../lib/auctions';
import { Alert, Btn, Card, ConfirmDialog, DataTable, EmptyState, ErrorState, LoadingState, PageHeader, PanelTitle } from '../components/ui';
import { AuctionStatus, CertificatePanel, Countdown, Events, Facts, Muted } from '../components/auctions/shared';
import BidPanel from '../components/auctions/BidPanel';
import OffersPanel from '../components/auctions/OffersPanel';
import RicePanel from '../components/rice/RicePanel';
import T from '../theme';

const CONNECTION = { connecting: 'Connecting…', live: 'Live updates on', polling: 'Updating every 5 seconds', offline: 'No connection. Trying again…' };

export default function AuctionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const gate = useApprovalGate();
  const [a, setA] = useState(null);
  const [error, setError] = useState('');
  const [allBids, setAllBids] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const load = useCallback(() => apiGetAuction(id).then((d) => { setA(d); setError(''); }).catch((e) => setError(describeError(e).message)), [id]);
  useEffect(() => { setA(null); setAllBids(null); load(); }, [load, user?.id]);
  const running = !!a && ['SCHEDULED', 'LIVE', 'CLOSED'].includes(a.status);
  const { live, connection, now } = useAuctionLive(id, a?.live, running);
  // The stream carries prices and times; a new stage (started, closed, awarded) brings more, so read the page again.
  useEffect(() => { if (a && live && live.id === a.id && live.status !== a.status) load(); }, [live?.status]); // eslint-disable-line react-hooks/exhaustive-deps
  const changed = (next) => { if (next?.id) setA(next); else load(); };

  if (error && !a) return <div style={{ maxWidth: 1100, margin: '0 auto', padding: 40 }}><ErrorState message={error} onRetry={load} /></div>;
  if (!a || !live) return <div style={{ maxWidth: 1100, margin: '0 auto', padding: 40 }}><LoadingState label="Loading auction…" /></div>;
  const buying = a.type === 'PROCUREMENT';
  const status = live.status;
  const best = live.bestPrice;
  const portal = SELLER_ROLES.includes(user?.role) ? '/seller' : '/buyer';
  const bids = allBids || live.recent || [];

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '28px 20px 56px' }}>
      <Btn size="sm" variant="ghost" onClick={() => navigate('/auctions')} style={{ marginBottom: 12 }}>All auctions</Btn>
      <PageHeader icon="chart" title={a.title} description={`${typeLabel(a.type)}${a.auctionNumber ? `, ${a.auctionNumber}` : ''}`} actions={<AuctionStatus value={status} type={a.type} />} />
      {status === 'CANCELLED' && <Alert tone="danger" title="This auction was cancelled" style={{ marginBottom: 16 }}>{a.cancelReason}</Alert>}
      {a.outcomeNote && <Alert tone="info" style={{ marginBottom: 16 }}>{a.outcomeNote}</Alert>}
      {a.own?.reviewNote && a.status === 'REJECTED' && <Alert tone="warn" title="AgriConnect asked for changes" style={{ marginBottom: 16 }}>{a.own.reviewNote}</Alert>}
      {a.me?.awards?.map((w) => <Alert key={w.id} tone={w.status === 'VOIDED' ? 'danger' : 'success'} title={w.status === 'VOIDED' ? `Award ${w.awardNumber} was cancelled` : a.me.isCreator ? `Award ${w.awardNumber}` : 'You won'} style={{ marginBottom: 12 }}>{amountOf(w.quantity, a.unit)} at {pkr(w.price)}, total {pkr(w.amount)}. <Btn size="sm" variant="ghost" onClick={() => navigate(`${portal}?tab=auctions&type=award&id=${w.id}`)}>Open award</Btn></Alert>)}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(330px,100%),1fr))', gap: 16, marginBottom: 16, alignItems: 'start' }}>
        <Card>
          <div aria-live="polite" aria-atomic="true">
            <div style={{ fontSize: 13, color: T.muted }}>{best != null ? (buying ? 'Lowest offer' : isOver(status) ? 'Highest bid' : 'Current highest bid') : buying ? 'Highest price accepted' : 'Opening price'}</div>
            <div style={{ fontSize: 32, fontWeight: 700, color: T.green, lineHeight: 1.2 }}>{pkr(best ?? a.openingPrice)}</div>
            <div style={{ fontSize: 13 }}>per {a.unit}{best != null ? `, bidder ${live.bestBidder}${live.bestBidder === a.me?.bidder ? ' (you)' : ''}` : ''}</div>
          </div>
          <div style={{ fontSize: 18, fontWeight: 600, margin: '14px 0' }}>
            {status === 'LIVE' && <Countdown to={live.closesAt} now={now} prefix="Closes in " />}{status === 'SCHEDULED' && <Countdown to={live.startsAt} now={now} prefix="Starts in " />}{status === 'CLOSED' && 'Bidding is closed'}{isOver(status) && `Closed ${moment(a.closedAt || live.closesAt)}`}
          </div>
          <Facts rows={[
            status === 'LIVE' && ['Next price', live.nextPrice == null ? 'Limit reached' : `${pkr(live.nextPrice)} or ${buying ? 'less' : 'more'}`], ['Step', pkr(a.increment)], [buying ? 'Quantity needed' : 'Quantity', amountOf(a.quantity, a.unit)],
            !buying && a.allowPartial && ['Not yet covered by bids', amountOf(live.uncoveredQuantity, a.unit)], ['Taking part', live.participants], [buying ? 'Offers' : 'Bids', live.bids], live.reserveMet != null && ['Reserve price', live.reserveMet ? 'Met' : 'Not met yet'], live.extensionCount > 0 && ['Extended', `${live.extensionCount} time${live.extensionCount > 1 ? 's' : ''}`],
          ].filter(Boolean)} />
          {running && <p role="status" style={{ fontSize: 12, color: connection === 'offline' ? T.dangerText : T.muted, margin: '14px 0 0' }}>{CONNECTION[connection]}. The AgriConnect clock decides when bidding ends.</p>}
        </Card>
        {!isOver(status) && a.status !== 'DRAFT' && <Card><PanelTitle>{buying ? 'Your offer' : 'Your bid'}</PanelTitle><BidPanel key={`${a.id}-${user?.id}`} auction={a} live={live} onChanged={changed} /></Card>}
        {a.me && isOver(status) && a.me.deposits.length > 0 && <Card><PanelTitle>Your deposit</PanelTitle><BidPanel auction={a} live={live} onChanged={changed} /></Card>}
      </div>

      {buying && a.me?.isCreator && ['CLOSED', 'AWARDED', 'PARTIALLY_AWARDED', 'UNSUCCESSFUL'].includes(a.status) && <OffersPanel auction={a} onChanged={changed} />}

      {!buying && live.leaders.length > 0 && a.allowPartial && (
        <Card style={{ marginBottom: 16 }}><PanelTitle>{isOver(status) ? 'Final ranking' : 'Winning if it closed now'}</PanelTitle><DataTable ariaLabel="Winning bids" rowKey={(l) => l.bidder} rows={live.leaders} columns={[{ key: 'bidder', header: 'Bidder', render: (l) => `Bidder ${l.bidder}${l.bidder === a.me?.bidder ? ' (you)' : ''}` }, { key: 'price', header: 'Price', render: (l) => pkr(l.price) }, { key: 'quantity', header: 'Quantity', render: (l) => amountOf(l.quantity, a.unit) }]} /></Card>
      )}

      <Card style={{ marginBottom: 16 }}>
        <PanelTitle>Goods and terms</PanelTitle>
        <Facts rows={[
          ['Crop', a.cropName], ['Variety', a.variety], ['Form', a.stageName], [buying ? 'Deliver to' : 'Stored at', a.warehouse ? `${a.warehouse.name}, ${a.warehouse.city}` : [a.locationCity, a.locationProvince].filter(Boolean).join(', ')], ['Deliver by', day(a.deliveryBy)], ['Transport arranged by', a.transportBy === 'BUYER' ? 'Buyer' : 'Seller'], ['Payment', a.paymentTermsText],
          ['Part quantities', a.allowPartial ? `Allowed${a.minBidQuantity ? `, at least ${amountOf(a.minBidQuantity, a.unit)}` : ''}` : 'No, one lot'], ['Opening price', pkr(a.openingPrice)], a.limitPrice != null && [buying ? 'Lowest price' : 'Highest price', pkr(a.limitPrice)], ['Starts', moment(a.startsAt)], ['Closes', moment(live.closesAt)], ['Extensions', extensionLabel(a)],
          ['Inspection after delivery', `Within ${a.inspectionDays} days`], a.participantDeposit > 0 && ['Deposit', pkr(a.participantDeposit)], a.own?.reservePrice != null && ['Your reserve price', pkr(a.own.reservePrice)],
        ].filter(Boolean)} />
        {[['Delivery terms', a.deliveryTerms], ['Other conditions', a.conditions]].filter(([, v]) => v).map(([k, v]) => <div key={k} style={{ marginTop: 14 }}><Muted>{k}</Muted><p style={{ margin: 0, fontSize: 14, whiteSpace: 'pre-wrap' }}>{v}</p></div>)}
        {a.me?.isCreator && ['DRAFT', 'SUBMITTED', 'REJECTED', 'SCHEDULED'].includes(a.status) && <div style={{ marginTop: 16 }}><Btn variant="ghost" onClick={gate(() => setCancelling(true), 'cancel an auction')}>Cancel auction</Btn></div>}
      </Card>

      <Card style={{ marginBottom: 16 }}>
        <PanelTitle>{buying ? 'Quality needed' : 'Certified quality'}</PanelTitle>
        {a.certificate && <CertificatePanel c={a.certificate} tolerances={a.tolerances} canOpen={!!user && gate.approved} />}
        {buying && <><p style={{ fontSize: 13, margin: '0 0 12px' }}>Every seller must offer goods with their own valid laboratory certificate.</p><DataTable ariaLabel="Quality needed" rowKey={(t) => t.metricId} rows={a.tolerances} columns={[{ key: 'name', header: 'Measurement' }, { key: 'need', header: 'Needed', render: (t) => { const r = a.requirements?.find((x) => x.metricId === t.metricId); return r ? requirementLabel(r) : 'No limit'; } }, { key: 'limit', header: 'Accepted difference after delivery', render: toleranceLabel }]} /></>}
      </Card>

      {!buying && <RicePanel kind="auction" id={a.id} style={{ marginBottom: 16 }} />}

      <Card style={{ marginBottom: 16 }}>
        <PanelTitle action={live.bids > (live.recent?.length || 0) && !allBids ? <Btn size="sm" variant="ghost" onClick={() => apiGetAuctionBids(id).then(setAllBids).catch((e) => setError(describeError(e).message))}>Show all</Btn> : allBids && running ? <Btn size="sm" variant="ghost" onClick={() => setAllBids(null)}>Show latest</Btn> : null}>{buying ? 'Offer history' : 'Bid history'}</PanelTitle>
        {bids.length === 0 ? <EmptyState icon="list" title={buying ? 'No offers yet' : 'No bids yet'} /> : (
          <DataTable ariaLabel="Bid history" rowKey={(b) => b.seq} rows={bids} columns={[
            { key: 'bidder', header: 'Bidder', render: (b) => `Bidder ${b.bidder}${b.bidder === a.me?.bidder ? ' (you)' : ''}` }, { key: 'price', header: 'Price', render: (b) => <span style={b.voided ? { textDecoration: 'line-through' } : undefined}>{pkr(b.price)}</span> }, { key: 'quantity', header: 'Quantity', render: (b) => amountOf(b.quantity, a.unit) },
            { key: 'at', header: 'Time', render: (b) => new Date(b.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' }) }, { key: 'state', header: 'Note', render: (b) => (b.voided ? `Removed${b.voidReason ? `: ${b.voidReason}` : ''}` : '—') },
          ]} />
        )}
      </Card>

      <Card style={{ marginBottom: 16 }}><PanelTitle>Auction record</PanelTitle><Events events={a.events} /></Card>
      {a.rules?.publishedRules && <Card><PanelTitle>Rules</PanelTitle><p style={{ whiteSpace: 'pre-wrap', fontSize: 13, lineHeight: 1.6, margin: 0 }}>{a.rules.publishedRules}</p></Card>}
      {cancelling && <ConfirmDialog title="Cancel auction" danger consequences={['The auction will not take place.', 'Your goods become free again and everyone who joined is told.']} reasonLabel="Reason" reasonRequired validate={(_, r) => (r.length < 5 ? 'Give a reason of at least 5 characters.' : null)} cancelLabel="Keep auction" confirmLabel="Cancel auction" onConfirm={async ({ reason }) => { await apiCancelAuction(a.id, reason); await load(); }} onClose={() => setCancelling(false)} />}
    </div>
  );
}

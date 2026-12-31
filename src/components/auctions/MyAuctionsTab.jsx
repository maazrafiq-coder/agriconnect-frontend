// Auctions in the buyer and seller portals: everything this person created, joined, won or disputes, and their certificates.
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiAuctionDashboard, apiAuctionFormOptions, apiGetAuction, apiMyCertificates } from '../../lib/api';
import { describeError } from '../../lib/errors';
import { notify } from '../../lib/notify';
import { useAuth } from '../../context/AuthContext';
import { useApprovalGate } from '../../context/ApprovalGate';
import { SELLER_ROLES } from '../../lib/roles';
import { AWARD_STATUS, CASE_STATUS, CERTIFICATE_STATUS, amountOf, day, moment, pkr, typeLabel } from '../../lib/auctions';
import { ActionRequired, Alert, Badge, Btn, Card, DataTable, EmptyState, ErrorState, LoadingState, PanelTitle, StatCard, StatusBadge, Tabs } from '../ui';
import { AuctionStatus, Muted, Status, Two, cards, openCertificate } from './shared';
import AuctionFormModal from './AuctionFormModal';
import LotTestModal from './LotTestModal';
import AwardModal from './AwardModal';
import QualityCaseModal from './QualityCaseModal';

export default function MyAuctionsTab({ link = {} }) {
  const { user } = useAuth();
  const gate = useApprovalGate();
  const navigate = useNavigate();
  const sells = SELLER_ROLES.includes(user?.role);
  const [state, setState] = useState({ loading: true });
  const [tab, setTab] = useState('created');
  const [form, setForm] = useState(null); // { options, type, auction, test, receiptId }
  const [award, setAward] = useState(null);
  const [kase, setKase] = useState(null);
  const approved = gate.approved;
  const load = useCallback(() => (approved === false ? Promise.resolve(setState({ waiting: true })) : Promise.all([apiAuctionDashboard(), sells ? apiMyCertificates() : { certificates: [], requests: [] }]).then(([d, c]) => setState({ d, c })).catch((e) => setState({ error: describeError(e).message }))), [sells, approved]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (link.type === 'award') setAward(link.id); if (link.type === 'qualitycase') setKase(link.id); }, [link.type, link.id]);

  if (state.waiting) return <Alert tone="info">Auctions open to you after AgriConnect approves your account.</Alert>;
  if (state.loading) return <LoadingState label="Loading your auctions…" />;
  if (state.error) return <ErrorState message={state.error} onRetry={load} />;
  const { totals: t = {}, created = [], participated = [], awards = [], cases = [], enabled } = state.d || {};
  const { certificates = [], requests = [] } = state.c || {};
  const start = async (what) => { try { const options = await apiAuctionFormOptions(); const auction = what.id ? await apiGetAuction(what.id) : undefined; setForm({ options, auction, ...what }); } catch (e) { notify(describeError(e).message); } };
  const done = () => { setForm(null); load(); };
  const go = (id) => navigate(`/auctions/${id}`);
  const active = (s) => ['CONFIRMED', 'PENDING', 'IN_TRANSIT', 'DELIVERED', 'DISPUTED'].includes(s);
  const todo = [
    ...created.filter((a) => a.status === 'CLOSED').map((a) => ({ key: a.id, icon: 'checklist', text: `Choose an offer for ${a.auctionNumber}`, cta: 'Compare offers', go: () => go(a.id) })),
    ...created.filter((a) => a.status === 'REJECTED').map((a) => ({ key: a.id, icon: 'edit', text: `${a.title} needs changes before approval`, cta: 'Correct', go: () => start({ id: a.id }) })),
    ...cases.filter((c) => c.status === 'DISCREPANCY' && c.side === 'SELLER').map((c) => ({ key: c.id, icon: 'warning', text: `Answer the quality finding in ${c.caseNumber}`, cta: 'Open case', go: () => setKase(c.id) })),
    ...[...created, ...participated].filter((a) => a.status === 'LIVE').map((a) => ({ key: `l${a.id}`, icon: 'chart', text: `${a.title} is live now`, cta: 'Open', go: () => go(a.id) })),
  ];
  const columns = [
    { key: 'title', header: 'Auction', render: (a) => <Two a={a.title} b={`${a.auctionNumber || 'Draft'}, ${typeLabel(a.type).toLowerCase()}`} /> }, { key: 'quantity', header: 'Quantity', render: (a) => amountOf(a.quantity, a.unit) }, { key: 'price', header: 'Best price', render: (a) => (a.bestPrice != null ? pkr(a.bestPrice) : <Muted>Opening {pkr(a.openingPrice)}</Muted>) },
    { key: 'closesAt', header: 'Closes', render: (a) => moment(a.closesAt) }, { key: 'status', header: 'Status', render: (a) => <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}><AuctionStatus value={a.status} type={a.type} />{a.result && <Badge label={a.result === 'WON' ? 'You won' : 'Not won'} type={a.result === 'WON' ? 'green' : 'gray'} />}</span> },
    { key: 'go', header: 'Actions', hideHeader: true, render: (a) => <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><Btn size="sm" variant="ghost" onClick={() => go(a.id)} aria-label={`Open ${a.title}`}>Open</Btn>{['DRAFT', 'REJECTED'].includes(a.status) && <Btn size="sm" onClick={() => start({ id: a.id })} aria-label={`Continue ${a.title}`}>Continue</Btn>}</span> },
  ];
  const tabs = [['created', `Created (${created.length})`], ['participated', `Taking part (${participated.length})`], ['awards', `Results (${awards.length})`], ['cases', `Quality cases (${cases.length})`], ...(sells ? [['certificates', `Certificates (${certificates.length})`]] : [])];

  return (
    <div>
      {!enabled && <Alert tone="info" style={{ marginBottom: 16 }}>Auctions are not open for new listings yet.{sells ? ' You can already have your goods tested.' : ''}</Alert>}
      <div style={cards}>
        <StatCard label="Live" value={t.live || 0} icon="chart" /><StatCard label="Upcoming" value={t.upcoming || 0} icon="calendar" /><StatCard label="Won / lost" value={`${t.won || 0} / ${t.lost || 0}`} icon="success" /><StatCard label="Orders to settle" value={t.pendingSettlement || 0} icon="wallet" /><StatCard label="Open quality cases" value={t.openCases || 0} icon="warning" tone={t.openCases > 0 ? 'danger' : undefined} />
      </div>
      <ActionRequired items={todo} />
      <Card>
        <PanelTitle action={<span style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <Btn size="sm" variant="ghost" onClick={() => navigate('/auctions')}>Browse auctions</Btn>
          {enabled && sells && <Btn size="sm" onClick={gate(() => start({ type: 'SELLER' }), 'create an auction')}>Sell by auction</Btn>}{enabled && <Btn size="sm" variant={sells ? 'ghost' : 'primary'} onClick={gate(() => start({ type: 'PROCUREMENT' }), 'create an auction')}>Request offers</Btn>}
        </span>}>My auctions</PanelTitle>
        <Tabs tabs={tabs} active={tab} onChange={setTab} />
        {tab === 'created' && (created.length ? <DataTable ariaLabel="Created auctions" rows={created} columns={columns} /> : <EmptyState icon="chart" title="You have not created an auction" />)}
        {tab === 'participated' && (participated.length ? <DataTable ariaLabel="Auctions I joined" rows={participated} columns={columns} /> : <EmptyState icon="chart" title="You have not joined an auction" />)}
        {tab === 'awards' && (awards.length ? <DataTable ariaLabel="Results" rows={awards} columns={[
          { key: 'n', header: 'Award', render: (w) => <Two a={w.awardNumber} b={w.title} /> }, { key: 'side', header: 'You', render: (w) => (w.side === 'BUYER' ? 'Buyer' : 'Seller') }, { key: 'q', header: 'Quantity', render: (w) => amountOf(w.quantity, w.unit) }, { key: 'a', header: 'Total', render: (w) => pkr(w.amount) },
          { key: 's', header: 'Status', render: (w) => (w.status === 'CONFIRMED' && w.order ? <span><StatusBadge status={w.order.status} />{active(w.order.status) && <span style={{ display: 'block' }}><Muted>to settle</Muted></span>}</span> : <Status map={AWARD_STATUS} value={w.status} />) }, { key: 'go', header: 'Actions', hideHeader: true, render: (w) => <Btn size="sm" variant="ghost" onClick={() => setAward(w.id)} aria-label={`Open award ${w.awardNumber}`}>Open</Btn> },
        ]} /> : <EmptyState icon="success" title="No results yet" />)}
        {tab === 'cases' && (cases.length ? <DataTable ariaLabel="Quality cases" rows={cases} columns={[
          { key: 'n', header: 'Case', render: (c) => <Two a={c.caseNumber} b={`${c.awardNumber}, ${c.title}`} /> }, { key: 'side', header: 'You', render: (c) => (c.side === 'BUYER' ? 'Buyer' : 'Seller') }, { key: 'at', header: 'Opened', render: (c) => day(c.createdAt) }, { key: 's', header: 'Status', render: (c) => <Status map={CASE_STATUS} value={c.status} /> }, { key: 'go', header: 'Actions', hideHeader: true, render: (c) => <Btn size="sm" variant="ghost" onClick={() => setKase(c.id)} aria-label={`Open case ${c.caseNumber}`}>Open</Btn> },
        ]} /> : <EmptyState icon="lab" title="No quality cases" />)}
        {tab === 'certificates' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 14, alignItems: 'center' }}><p style={{ fontSize: 13, margin: 0 }}>A certificate is valid only for the goods on its warehouse receipt.</p><Btn size="sm" onClick={gate(() => start({ test: true }), 'request a test')}>Request a test</Btn></div>
            {requests.filter((r) => r.status !== 'COMPLETED').map((r) => <div key={r.id} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', fontSize: 13, marginBottom: 10 }}><strong>{r.requestNumber}</strong> {r.lab}, receipt {r.receiptNumber} <StatusBadge status={r.status} /> <Btn size="sm" variant="ghost" onClick={() => navigate(`/buyer?tab=testing&type=testing&id=${r.id}`)}>Open test request</Btn></div>)}
            {certificates.length ? <DataTable ariaLabel="Certificates" rows={certificates} columns={[
              { key: 'n', header: 'Certificate', render: (c) => <Two a={c.certificateNumber} b={c.labName} /> }, { key: 'v', header: 'Goods', render: (c) => <Two a={`${c.variety}, ${c.certifiedTons} tons`} b={`Receipt ${c.receiptNumber}`} /> }, { key: 'd', header: 'Valid until', render: (c) => day(c.validUntil) }, { key: 's', header: 'Status', render: (c) => <span><Status map={CERTIFICATE_STATUS} value={c.status} />{c.problem && <span style={{ display: 'block' }}><Muted>{c.problem}</Muted></span>}</span> },
              { key: 'go', header: 'Actions', hideHeader: true, render: (c) => <Btn size="sm" variant="ghost" onClick={() => openCertificate(c.id)} aria-label={`Download certificate ${c.certificateNumber}`}>Download</Btn> },
            ]} /> : <EmptyState icon="document" title="No certificates yet" />}
          </>
        )}
      </Card>
      {form && !form.test && <AuctionFormModal options={form.options} auction={form.auction} type={form.type} onTest={(receiptId) => setForm({ options: form.options, test: true, receiptId })} onClose={done} />}
      {form?.test && <LotTestModal options={form.options} receiptId={form.receiptId} onClose={() => { done(); setTab('certificates'); }} />}
      {award && <AwardModal id={award} onCase={(id) => { setAward(null); setKase(id); }} onClose={() => { setAward(null); load(); }} />}
      {kase && <QualityCaseModal id={kase} onClose={() => { setKase(null); load(); }} />}
    </div>
  );
}

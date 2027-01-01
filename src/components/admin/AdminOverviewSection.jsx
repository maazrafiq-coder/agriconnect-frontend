import { Card, Btn, StatCard, PanelTitle, EmptyState, ActionRequired } from '../ui';
import T from '../../theme';
import { clickable } from '../../lib/a11y';

import Icon from '../ui/Icon';
// What AgriConnect itself must decide in the newer services. Bank and insurer decisions are theirs, so they are not listed.
const SERVICE_WORK = [
  ['institutions', 'institutions', 'shield', 'bank or insurance company is waiting for approval', 'banks or insurance companies are waiting for approval'],
  ['auctionsToReview', 'auctions', 'document', 'auction is waiting for review', 'auctions are waiting for review'],
  ['awardProblems', 'auctions', 'warning', 'auction award has a reported problem', 'auction awards have a reported problem'],
  ['qualityCases', 'auctions', 'microscope', 'auction quality case needs a decision', 'auction quality cases need a decision'],
  ['loanDisputes', 'eloan', 'warning', 'loan dispute is open', 'loan disputes are open'],
  ['stockProblems', 'eloan', 'warning', 'warehouse receipt has stock records that do not add up', 'warehouse receipts have stock records that do not add up'],
  ['complaints', 'insurance', 'message', 'insurance complaint is open', 'insurance complaints are open'],
  ['fees', 'insurance', 'wallet', 'processing fee payment is waiting for your check', 'processing fee payments are waiting for your check'],
];
const SERVICE_TOTALS = [
  ['activeLoans', 'Active loans', 'eloan'], ['defaultedLoans', 'Loans in default', 'eloan'], ['liveAuctions', 'Live auctions', 'auctions'], ['scheduledAuctions', 'Scheduled auctions', 'auctions'],
  ['activePolicies', 'Active policies', 'insurance'], ['openClaims', 'Open claims', 'insurance'], ['riceScans30Days', 'Rice scans, 30 days', 'rice'],
];

// ─── AdminOverviewSection ───
export function AdminOverviewSection({ services, setSection, setKycFilter, users, summary, orders, loading, setListingDetail, setDisputeModal, pendingKyc, pendingListings, disputedOrders, statCards }) {
  const tone = (label) => (label === 'Disputed Orders' && disputedOrders > 0 ? 'danger' : label === 'Pending KYC' && pendingKyc > 0 ? 'warn' : undefined);
  const row = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: `1px solid ${T.border}`, fontSize: 14 };
  const disputed = orders.filter(o => o.status === 'DISPUTED');
  const attention = [
    ...(pendingKyc > 0 ? [{ key: 'kyc', icon: 'shield', text: `${pendingKyc} account${pendingKyc > 1 ? 's' : ''} waiting for KYC review`, cta: 'Review', go: () => { setSection('users'); setKycFilter('SUBMITTED'); } }] : []),
    ...(pendingListings.length > 0 ? [{ key: 'listings', icon: 'document', text: `${pendingListings.length} listing${pendingListings.length > 1 ? 's' : ''} waiting for approval`, cta: 'Review next', go: () => setListingDetail({ type: pendingListings[0].type, id: pendingListings[0].id }) }] : []),
    ...(disputedOrders > 0 ? [{ key: 'disputes', icon: 'warning', text: `${disputedOrders} disputed order${disputedOrders > 1 ? 's need' : ' needs'} a decision`, cta: 'Resolve', go: () => disputed[0] && setDisputeModal(disputed[0]) }] : []),
    ...SERVICE_WORK.filter(([key]) => services?.waiting?.[key] > 0).map(([key, tab, icon, one, many]) => ({ key, icon, text: `${services.waiting[key]} ${services.waiting[key] === 1 ? one : many}`, cta: 'Open', go: () => setSection(tab) })),
  ];
  return (
    <div>
      <h2 style={{ fontSize: 20, fontWeight: 600, color: T.green, margin: '0 0 4px' }}>Platform overview</h2>
      <p style={{ fontSize: 14, color: T.muted, margin: '0 0 20px' }}>Key numbers and everything waiting on a decision.</p>

      <ActionRequired items={attention} emptyText="Nothing is waiting on an admin decision." />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(135px,1fr))', gap: 14, marginBottom: 24 }}>
        {statCards.map(([icon, label, val, , onClick]) => (
          <StatCard key={label} label={label} value={val} icon={icon} loading={loading} onClick={onClick} tone={tone(label)} />
        ))}
      </div>

      {services?.running && (
        <section aria-label="Services">
          <PanelTitle>Services</PanelTitle>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(135px,1fr))', gap: 14, marginBottom: 24 }}>
            {SERVICE_TOTALS.map(([key, label, tab]) => <StatCard key={key} label={label} value={services.running[key] ?? 0} onClick={() => setSection(tab)} />)}
          </div>
        </section>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 16 }}>
        <Card>
          <PanelTitle>Pending approvals</PanelTitle>
          {summary.pendingUsers.map(u => (
            <div key={u.id} style={row}>
              <span>{u.profile?.fullName || u.phoneNumber}<span style={{ color: T.muted }}> · KYC</span></span>
              <Btn variant="secondary" size="sm" onClick={() => { setSection('users'); setKycFilter('SUBMITTED'); }}>Review</Btn>
            </div>
          ))}
          {pendingListings.slice(0, 8).map(l => (
            <div key={`${l.type}-${l.id}`} style={row}>
              <span>
                <span {...clickable(() => setListingDetail({ type: l.type, id: l.id }))} style={{ cursor: 'pointer', color: T.green, textDecoration: 'underline', fontWeight: 600 }}>{l.name}</span>
                <span style={{ color: T.muted }}> · {l.label}</span>
              </span>
              <Btn variant="secondary" size="sm" onClick={() => setListingDetail({ type: l.type, id: l.id })}>Review</Btn>
            </div>
          ))}
          {pendingKyc === 0 && pendingListings.length === 0 && <EmptyState icon="success" title="Nothing awaiting approval" />}
        </Card>
        <Card>
          <PanelTitle>Disputed orders</PanelTitle>
          {disputed.slice(0, 5).map(o => (
            <div key={o.id} style={row}>
              <span><Icon name="warning" color={T.danger} /> {o.offer?.product?.name || o.id.slice(0, 8)}</span>
              <Btn variant="secondary" size="sm" onClick={() => setDisputeModal(o)}>Resolve</Btn>
            </div>
          ))}
          {disputedOrders === 0 && <EmptyState icon="success" title="No disputes right now" />}
        </Card>
      </div>
    </div>
  );
}

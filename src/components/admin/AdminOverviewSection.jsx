import { Card, Btn, StatCard, PanelTitle, EmptyState } from '../ui';
import T from '../../theme';
import { clickable } from '../../lib/a11y';

import Icon from '../ui/Icon';
// ─── AdminOverviewSection ───
export function AdminOverviewSection({ setSection, setKycFilter, users, summary, orders, loading, setListingDetail, setDisputeModal, pendingKyc, pendingListings, disputedOrders, statCards }) {
  const tone = (label) => (label === 'Disputed Orders' && disputedOrders > 0 ? 'danger' : label === 'Pending KYC' && pendingKyc > 0 ? 'warn' : undefined);
  const row = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: `1px solid ${T.border}`, fontSize: 14 };
  const disputed = orders.filter(o => o.status === 'DISPUTED');
  return (
    <div>
      <h2 style={{ fontSize: 20, fontWeight: 600, color: T.green, margin: '0 0 4px' }}>Platform overview</h2>
      <p style={{ fontSize: 14, color: T.muted, margin: '0 0 20px' }}>Key numbers and everything waiting on a decision.</p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(135px,1fr))', gap: 14, marginBottom: 24 }}>
        {statCards.map(([icon, label, val, , onClick]) => (
          <StatCard key={label} label={label} value={val} icon={icon} loading={loading} onClick={onClick} tone={tone(label)} />
        ))}
      </div>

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

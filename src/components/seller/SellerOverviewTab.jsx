import Icon from '../ui/Icon';
import { Card, Btn, StatCard, PanelTitle, LoadingState, ErrorState, EmptyState, StatusBadge } from '../ui';
import T from '../../theme';

// ─── SellerOverviewTab ───
export function SellerOverviewTab({ pendingActions = [], OFFERS, offersState, ORDERS, ordersState, loadOffers, loadOrders, statsCards }) {
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 14, marginBottom: 24 }}>
        {statsCards.map(([label, val, icon]) => <StatCard key={label} label={label} value={val} icon={icon} />)}
      </div>
      <Card style={{ marginBottom: 20 }}>
        <PanelTitle>Needs your attention</PanelTitle>
        {pendingActions.length === 0
          ? <div style={{ fontSize: 14, color: T.muted }}><Icon name="success" size="md" color={T.teal} /> Nothing is waiting on you right now.</div>
          : pendingActions.map(a => (
            <div key={a.key} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: `1px solid ${T.border}` }}>
              <Icon name={a.icon} size="md" color={T.warnText} />
              <span style={{ flex: 1, fontSize: 14 }}>{a.text}</span>
              <Btn size="sm" variant="secondary" onClick={a.go}>{a.cta}</Btn>
            </div>
          ))}
      </Card>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 16 }}>
        <Card>
          <h2 style={{ margin: '0 0 14px', fontSize: 17, fontWeight: 600, color: T.green }}>Recent Offers</h2>
          {offersState === 'loading' && <LoadingState label="Loading offers…" />}
          {offersState === 'error' && <ErrorState message="Could not load offers." onRetry={loadOffers} />}
          {offersState === 'ready' && OFFERS.length === 0 && <EmptyState icon="message" title="No offers yet" />}
          {offersState === 'ready' && OFFERS.slice(0, 5).map(o => (
            <div key={o.id} style={{ padding: '10px 0', borderBottom: `1px solid ${T.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{o.buyer}</div>
                <div style={{ fontSize: 12, color: T.muted }}>{o.product} · {o.qty} · ₨{o.offered}/{o.productUnit || 'unit'}</div>
              </div>
              <StatusBadge status={o.status} />
            </div>
          ))}
        </Card>
        <Card>
          <h2 style={{ margin: '0 0 14px', fontSize: 17, fontWeight: 600, color: T.green }}>Recent Orders</h2>
          {ordersState === 'loading' && <LoadingState label="Loading orders…" />}
          {ordersState === 'error' && <ErrorState message="Could not load orders." onRetry={loadOrders} />}
          {ordersState === 'ready' && ORDERS.length === 0 && <EmptyState icon="checklist" title="No orders yet" />}
          {ordersState === 'ready' && ORDERS.slice(0, 5).map(o => (
            <div key={o.id} style={{ padding: '10px 0', borderBottom: `1px solid ${T.border}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{o.product}</div>
                  <div style={{ fontSize: 12, color: T.muted }}>{o.qty} · {o.value}</div>
                </div>
                <StatusBadge status={o.status} />
              </div>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}

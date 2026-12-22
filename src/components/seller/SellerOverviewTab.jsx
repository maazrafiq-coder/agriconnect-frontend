import { Card, StatCard, LoadingState, ErrorState, EmptyState, StatusBadge, ActionRequired } from '../ui';
import T from '../../theme';

// ─── SellerOverviewTab ───
export function SellerOverviewTab({ pendingActions = [], OFFERS, offersState, ORDERS, ordersState, loadOffers, loadOrders, statsCards }) {
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 14, marginBottom: 24 }}>
        {statsCards.map(([label, val, icon, go]) => <StatCard key={label} label={label} value={val} icon={icon} onClick={go} />)}
      </div>
      <ActionRequired items={pendingActions} />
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

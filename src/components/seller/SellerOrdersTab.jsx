import { Card, Btn, LoadingState, ErrorState, EmptyState, StatusBadge, DataTable } from '../ui';
import OrderTermsAndInvoices from '../invoices/OrderTermsAndInvoices';
import OrderActions from '../OrderActions';
import { STATUS_COLORS as SC } from '../ui/statusColors';
import T from '../../theme';

// ─── SellerOrdersTab ───
export function SellerOrdersTab({ openOrder, setOpenOrder, ORDERS, ordersState, loadOrders, loadListings, invoices = [], loadInvoices }) {
  return (
    <Card>
      <h2 style={{ margin: '0 0 16px', fontSize: 17, fontWeight: 600, color: T.green }}>All Orders</h2>
      {ordersState === 'loading' && <LoadingState label="Loading orders…" />}
      {ordersState === 'error' && <ErrorState message="Could not load orders." onRetry={loadOrders} />}
      {ordersState === 'ready' && ORDERS.length === 0 && <EmptyState icon="checklist" title="No orders yet" />}
      {ordersState === 'ready' && ORDERS.length > 0 && (
        <DataTable
          ariaLabel="Orders from buyers"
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
              <OrderTermsAndInvoices order={o} role="seller" invoices={invoices.filter(i => i.orderId === o._raw?.id)} onChanged={() => { loadInvoices?.(); loadOrders(); }} />
            </div>
          )}
          columns={[
            { key: 'id', header: 'Order', nowrap: true, render: (o) => <span style={{ fontWeight: 600, color: T.green }}>{o.id}</span> },
            { key: 'buyer', header: 'Buyer', render: (o) => <span style={{ fontWeight: 600 }}>{o.buyer}</span> },
            { key: 'product', header: 'Product', render: (o) => o.product },
            { key: 'qty', header: 'Quantity', nowrap: true, render: (o) => o.qty },
            { key: 'value', header: 'Total', nowrap: true, render: (o) => <strong>{o.value}</strong> },
            { key: 'date', header: 'Ordered', nowrap: true, render: (o) => o.date },
            { key: 'status', header: 'Status', render: (o) => <StatusBadge status={o.status} /> },
            { key: 'actions', header: 'Actions', noLabel: true, align: 'right', render: (o) => (
              <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                <OrderActions order={o} role="seller" onChanged={() => { loadOrders(); loadListings(); }} />
                <Btn variant="ghost" size="sm" aria-expanded={openOrder === o.id} onClick={() => setOpenOrder(openOrder === o.id ? null : o.id)}>{openOrder === o.id ? 'Hide details' : 'View Details'}</Btn>
              </span>
            ) },
          ]}
        />
      )}
    </Card>
  );
}

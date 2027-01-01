// The order list for both the buyer and the seller portal.
//
//   Order | Product | Quantity | Total | Delivery | Status | Actions
//
// - a compact reference instead of the full id; the full id stays in the tooltip / details
// - every action that applies to the order's status and the user's role sits in the Actions column
//   as an equal-width vertical stack, so buttons can never overlap
// - "View details" opens the labelled sections in OrderDetail
// - filter chips (also driven by the dashboard cards) with counts that match the list
import { Card, Btn, LoadingState, ErrorState, EmptyState, StatusBadge, DataTable } from '../ui';
import OrderActions from '../OrderActions';
import InvoiceActions from '../invoices/InvoiceActions';
import OrderDetail from './OrderDetail';
import { ORDER_FILTERS, filterOrders, orderStatusLabel } from '../../lib/orderFilters';
import T from '../../theme';

const cap = (s) => (s ? String(s).replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()) : '');

export default function OrdersTable({
  role, orders, ordersState, loadOrders, onOrderChanged, invoices = [], loadInvoices,
  openOrder, setOpenOrder, filter = 'all', setFilter, focusInvoiceId, emptySubtitle,
}) {
  const seller = role === 'seller';
  const shown = filterOrders(orders, filter, invoices);
  const refresh = () => { loadInvoices?.(); loadOrders?.(); onOrderChanged?.(); };

  const columns = [
    { key: 'ref', header: 'Order', nowrap: true, render: (o) => (
      <span>
        <span className="ac-order-ref" title={`Order ${o.id}`}>{o.ref}</span>
        <div style={{ fontSize: 12, color: T.muted }}>{o.date}</div>
      </span>
    ) },
    { key: 'product', header: 'Product', render: (o) => (
      <span style={{ display: 'inline-block', minWidth: 130 }}>
        <span style={{ fontWeight: 600 }}>{o.product}</span>
        <div style={{ fontSize: 12, color: T.muted }}>{seller ? 'Buyer' : 'Seller'}: {seller ? o.buyer : o.seller}</div>
      </span>
    ) },
    { key: 'qty', header: 'Quantity', render: (o) => (
      <span>
        <span style={{ fontWeight: 600 }}>{o.qtyNum != null ? Number(o.qtyNum).toLocaleString() : '—'}{o.unit ? ` ${o.unit}` : ''}</span>
        {o.unitPriceLabel && <div style={{ fontSize: 12, color: T.muted }}>@ {o.unitPriceLabel}</div>}
      </span>
    ) },
    { key: 'value', header: 'Total', nowrap: true, render: (o) => (
      <span>
        <strong>{o.value}</strong>
        {o.award?.reduction > 0 && <div style={{ fontSize: 12, color: T.muted }}>Agreed reduction: ₨{o.award.reduction.toLocaleString()}</div>}
      </span>
    ) },
    { key: 'delivery', header: 'Delivery', render: (o) => <span style={{ fontSize: 12, color: o.delivery?.kind === 'none' ? T.muted : T.text }}>{o.delivery?.label || 'Not scheduled'}</span> },
    { key: 'status', header: 'Status', render: (o) => (
      <span>
        <StatusBadge status={o.status} label={orderStatusLabel(o.status)} />
        {o.payStatus && <div style={{ fontSize: 12, color: T.muted, marginTop: 3 }}>Payment: {cap(o.payStatus)}</div>}
      </span>
    ) },
    { key: 'actions', header: 'Actions', noLabel: true, render: (o) => {
      const isOpen = openOrder === o.id;
      return (
        <div className="ac-actions-stack">
          <InvoiceActions order={o} role={role} invoices={invoices.filter(i => i.orderId === o._raw?.id)} onChanged={refresh} />
          <OrderActions order={o} role={role} layout="stack" onChanged={refresh} />
          <Btn variant="outline" size="sm" aria-expanded={isOpen} onClick={() => setOpenOrder(isOpen ? null : o.id)}>{isOpen ? 'Hide details' : 'View details'}</Btn>
        </div>
      );
    } },
  ];

  return (
    <Card>
      <h2 style={{ margin: '0 0 12px', fontSize: 17, fontWeight: 600, color: T.green }}>{seller ? 'Orders from buyers' : 'Your orders'}</h2>
      {ordersState === 'loading' && <LoadingState label="Loading orders…" />}
      {ordersState === 'error' && <ErrorState message={seller ? 'Could not load orders.' : 'Could not load your orders.'} onRetry={loadOrders} />}
      {ordersState === 'ready' && orders.length === 0 && <EmptyState icon="checklist" title="No orders yet" subtitle={emptySubtitle} />}
      {ordersState === 'ready' && orders.length > 0 && (
        <>
          {setFilter && (
            <div className="ac-chips" role="group" aria-label="Filter orders">
              {ORDER_FILTERS.filter(([id]) => id !== 'acceptance' || filter === 'acceptance' || filterOrders(orders, id, invoices).length > 0).map(([id, label]) => (
                <button key={id} type="button" className="ac-chip" aria-pressed={filter === id} onClick={() => setFilter(id)}>
                  {label} ({filterOrders(orders, id, invoices).length})
                </button>
              ))}
            </div>
          )}
          {shown.length === 0 ? (
            <EmptyState icon="checklist" title="No orders match this filter" subtitle="Choose All to see every order." />
          ) : (
            <DataTable
              ariaLabel={seller ? 'Orders from buyers' : 'Your orders'}
              rows={shown}
              rowProps={(o) => ({ 'data-focus-id': o.id })}
              expandedId={openOrder}
              renderExpanded={(o) => (
                <OrderDetail order={o} role={role} invoices={invoices.filter(i => i.orderId === o._raw?.id)} focusInvoiceId={focusInvoiceId} />
              )}
              columns={columns}
            />
          )}
        </>
      )}
    </Card>
  );
}

import OrdersTable from '../orders/OrdersTable';

// ─── SellerOrdersTab ───
// Thin wrapper kept for the seller portal; the list itself is shared with the buyer portal.
export function SellerOrdersTab({ openOrder, setOpenOrder, ORDERS, ordersState, loadOrders, loadListings, invoices = [], loadInvoices, filter, setFilter, focusInvoiceId }) {
  return (
    <OrdersTable
      role="seller" orders={ORDERS} ordersState={ordersState} loadOrders={loadOrders} onOrderChanged={loadListings}
      invoices={invoices} loadInvoices={loadInvoices} openOrder={openOrder} setOpenOrder={setOpenOrder}
      filter={filter} setFilter={setFilter} focusInvoiceId={focusInvoiceId}
    />
  );
}

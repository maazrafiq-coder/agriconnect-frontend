// Order list filters, shared by the buyer and seller portals and by the dashboard cards that
// link to them. Pure functions so the card count and the list it opens always agree.
export const CLOSED = ['delivered', 'completed', 'cancelled', 'rejected'];
const OPEN_INVOICE = ['ISSUED', 'PAYMENT_SUBMITTED'];

export const ORDER_FILTERS = [
  ['all', 'All'],
  ['active', 'Active'],
  ['acceptance', 'Awaiting acceptance'],
  ['payment', 'Awaiting payment'],
  ['completed', 'Completed'],
  ['cancelled', 'Cancelled / disputed'],
];

// ids of orders that have an invoice still waiting for payment or for the seller's confirmation
export function awaitingPaymentOrderIds(invoices = []) {
  return new Set(invoices.filter(i => OPEN_INVOICE.includes(i.status)).map(i => i.orderId));
}

export function matchesOrderFilter(order, filter, awaiting) {
  switch (filter) {
    case 'active': return !CLOSED.includes(order.status);
    case 'acceptance': return order.status === 'pending';
    case 'payment': return awaiting.has(order._raw?.id || order.id);
    case 'completed': return ['delivered', 'completed'].includes(order.status);
    case 'cancelled': return ['cancelled', 'rejected', 'disputed'].includes(order.status);
    default: return true;
  }
}

export function filterOrders(orders = [], filter = 'all', invoices = []) {
  if (!filter || filter === 'all') return orders;
  const awaiting = awaitingPaymentOrderIds(invoices);
  return orders.filter(o => matchesOrderFilter(o, filter, awaiting));
}

export function countOrders(orders, filter, invoices) {
  return filterOrders(orders, filter, invoices).length;
}

// Wording for people; the stored status is still "pending" (the order waits for the seller to accept it).
export const orderStatusLabel = (status) => (status === 'pending' ? 'Awaiting seller acceptance' : undefined);

// Milestone 4 - warehouse and transport requested from an order.
// Pure helpers (no React, no network): what may be requested, and what the request forms are
// pre-filled with. Every prefilled value stays editable; the server re-validates everything.

// Mirrors LOGISTICS_ORDER_STATUSES on the server: only an accepted, still-open order.
export const LOGISTICS_STATUSES = ['confirmed', 'in_transit'];

export const orderIsOpenForLogistics = (order) => LOGISTICS_STATUSES.includes(order?.status);

// The order's single live warehouse booking and its transport request (both optional).
export const orderBooking = (order) => (order?._raw?.storageBookings || [])[0] || null;
export const orderTransport = (order) => order?._raw?.transportRequest || null;

// Which request buttons to offer right now (never when one already exists, so no duplicates).
export function logisticsActionKeys(order) {
  if (!orderIsOpenForLogistics(order)) return [];
  const keys = [];
  if (!orderBooking(order)) keys.push('warehouse');
  if (!orderTransport(order)) keys.push('transport');
  return keys;
}

// Order quantity in tons, or '' when it cannot be known for certain. Only the two units that need no
// configured factor are converted here; anything else is left blank for the user to enter.
export function orderQuantityTons(order) {
  const q = Number(order?.qtyNum);
  if (!Number.isFinite(q) || q <= 0) return '';
  const unit = String(order?.unit || '').trim().toLowerCase();
  if (/^(tons?|tonnes?|mt)$/.test(unit)) return String(Math.round(q * 1000) / 1000);
  if (/^kgs?$/.test(unit)) return String(Math.round(q) / 1000);
  return '';
}

// The warehouse commodity that matches this order's product, or '' (the user picks).
export function matchCommodity(commodities = [], order) {
  const product = String(order?.product || '').toLowerCase();
  const category = String(order?._raw?.offer?.product?.category || '').toLowerCase();
  const list = commodities.map(c => [c, String(c).toLowerCase()]);
  const hit = list.find(([, l]) => l === category) || list.find(([, l]) => l && product && (product.includes(l) || l.includes(product)));
  return hit ? hit[0] : '';
}

export const todayIso = () => new Date().toISOString().slice(0, 10);

// Warehouse booking form, pre-filled from the order and the chosen warehouse.
export function bookingPrefill(order, warehouse) {
  return {
    commodity: matchCommodity(warehouse?.commodities, order),
    variety: order?.product || '',
    qty: orderQuantityTons(order),
    duration: warehouse?.minDuration ? String(warehouse.minDuration) : '',
    entryDate: todayIso(),
    notes: order?.ref ? `For order ${order.ref}` : '',
  };
}

// "Lahore, Allied Cold Store - 12 Canal Road": city first, because the transport form takes the city from
// the first comma-separated part.
export const warehouseLocation = (w) => (w ? [w.city, [w.name, w.address].filter(Boolean).join(' - ')].filter(Boolean).join(', ') : '');

// Transport request form, pre-filled from the order. `deliverTo` is 'buyer' or 'warehouse'.
export function transportPrefill(order, { warehouse = null, deliverTo = 'buyer' } = {}) {
  const toWarehouse = deliverTo === 'warehouse' && warehouse;
  return {
    pickup: order?.sellerCity || '',
    delivery: toWarehouse ? warehouseLocation(warehouse) : (order?.buyerCity || ''),
    commodity: order?.product || '',
    weight: orderQuantityTons(order),
    cargo: order?.ref ? `Order ${order.ref}` : '',
  };
}

// Plain-language status of a linked warehouse booking.
export const BOOKING_STATUS_LABEL = {
  REQUESTED: 'Awaiting warehouse response', ACCEPTED: 'Accepted - deliver the goods', ACTIVE: 'Goods stored',
  COMPLETED: 'Completed', REJECTED: 'Declined', CANCELLED: 'Cancelled',
};
export const bookingStatusLabel = (s) => BOOKING_STATUS_LABEL[s] || String(s || '').replace(/_/g, ' ').toLowerCase();

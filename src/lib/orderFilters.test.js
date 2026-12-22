import { describe, it, expect } from 'vitest';
import { adaptOrder, orderReference } from './adapters';
import { filterOrders, awaitingPaymentOrderIds, ORDER_FILTERS } from './orderFilters';

const raw = (id, status, extra = {}) => ({
  id, status: status.toUpperCase(), totalAmount: 100000, quantity: 500, paymentStatus: 'PENDING',
  createdAt: '2026-12-01T09:30:00.000Z', offer: { product: { name: 'Basmati', unit: 'KG' } },
  seller: { profile: { fullName: 'Seller Co', city: 'Gujranwala' } }, buyer: { profile: { fullName: 'Buyer Co', city: 'Lahore' } }, ...extra,
});

describe('adaptOrder', () => {
  it('exposes a compact reference, quantity, unit, unit price and total without losing old keys', () => {
    const o = adaptOrder(raw('abcdef12-3456-7890-aaaa-bbbbbbbbbbbb', 'CONFIRMED'));
    expect(o.id).toBe('abcdef12-3456-7890-aaaa-bbbbbbbbbbbb');
    expect(o.ref).toBe('#ABCDEF12');
    expect(o.qtyNum).toBe(500);
    expect(o.unitPrice).toBe(200);
    expect(o.value).toBe('₨100,000');
    expect(o.product).toBe('Basmati');
    expect(o.status).toBe('confirmed');
    expect(o._raw.id).toBe(o.id);
  });
  it('prefers a real order number once the backend provides one', () => {
    expect(orderReference({ id: 'x1y2z3', orderNumber: 'ORD-2026-000123' })).toBe('ORD-2026-000123');
  });
  it('delivery comes only from real transport data', () => {
    expect(adaptOrder(raw('a', 'CONFIRMED')).delivery.label).toBe('Not scheduled');
    expect(adaptOrder(raw('a', 'CONFIRMED', { transportRequest: { estimatedArrival: '2026-12-20T00:00:00Z' } })).delivery.label).toMatch(/^ETA /);
    expect(adaptOrder(raw('a', 'CONFIRMED', { transportRequest: { deliveredAt: '2026-12-21T00:00:00Z' } })).delivery.kind).toBe('delivered');
  });
  it('keeps status history with date and time', () => {
    const o = adaptOrder(raw('a', 'CONFIRMED', { statusHistory: [{ status: 'CONFIRMED', note: 'ok', createdAt: '2026-12-01T09:30:00.000Z' }] }));
    expect(o.timeline[0]).toMatchObject({ status: 'confirmed', note: 'ok', date: '2026-12-01' });
    expect(o.timeline[0].dateTime).toBeTruthy();
  });
});

describe('order filters', () => {
  const orders = [adaptOrder(raw('o1', 'CONFIRMED')), adaptOrder(raw('o2', 'DELIVERED')), adaptOrder(raw('o3', 'CANCELLED')), adaptOrder(raw('o4', 'DISPUTED'))];
  const invoices = [{ orderId: 'o1', status: 'ISSUED' }, { orderId: 'o2', status: 'PAID' }];
  it('filters by active, awaiting payment, completed and cancelled/disputed', () => {
    expect(filterOrders(orders, 'all', invoices)).toHaveLength(4);
    expect(filterOrders(orders, 'active', invoices).map(o => o.id)).toEqual(['o1', 'o4']);
    expect(filterOrders(orders, 'payment', invoices).map(o => o.id)).toEqual(['o1']);
    expect(filterOrders(orders, 'completed', invoices).map(o => o.id)).toEqual(['o2']);
    expect(filterOrders(orders, 'cancelled', invoices).map(o => o.id)).toEqual(['o3', 'o4']);
  });
  it('counts invoices waiting for payment or confirmation only', () => {
    expect([...awaitingPaymentOrderIds([{ orderId: 'a', status: 'PAYMENT_SUBMITTED' }, { orderId: 'b', status: 'VOID' }])]).toEqual(['a']);
    expect(ORDER_FILTERS.map(f => f[0])).toContain('payment');
  });
});

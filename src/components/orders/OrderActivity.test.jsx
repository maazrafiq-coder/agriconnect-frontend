import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({ apiGetOrderActivity: vi.fn() }));
vi.mock('../../lib/api', () => api);
import OrderActivity from './OrderActivity';
import OrderDetail from './OrderDetail';
import { adaptOrder } from '../../lib/adapters';
import { activityStamp, filterActivity, activityAreas } from '../../lib/orderActivity';

const ev = (id, at, area, title, outcome = 'COMPLETED', extra = {}) => ({ id, at, area, title, outcome, ...extra });
const EVENTS = [
  ev('1', '2026-12-19T09:00:00.000Z', 'order', 'Order created'),
  ev('2', '2026-12-19T09:05:00.000Z', 'payment', 'Buyer submitted payment', 'PENDING', { actor: 'Buyer', detail: 'SINV-1 · reference TXN-9' }),
  ev('3', '2026-12-19T09:10:00.000Z', 'payment', 'Seller reported payment not received', 'REJECTED', { actor: 'Seller', detail: 'Not in account' }),
  ev('4', '2026-12-19T10:00:00.000Z', 'warehouse', 'Warehouse requested', 'PENDING'),
];
beforeEach(() => vi.clearAllMocks());

describe('order activity trail', () => {
  it('lists entries in the order given, each with its own date and time and a text state', async () => {
    api.apiGetOrderActivity.mockResolvedValue({ orderId: 'o1', events: EVENTS });
    render(<OrderActivity orderId="o1" />);
    const rows = await screen.findAllByTestId('activity-entry');
    expect(rows.map(r => within(r).getByText(/Order created|Buyer submitted|Seller reported|Warehouse requested/).textContent)).toEqual([
      'Order created', 'Buyer submitted payment', 'Seller reported payment not received', 'Warehouse requested',
    ]);
    expect(api.apiGetOrderActivity).toHaveBeenCalledWith('o1');
    rows.forEach((r, i) => {
      const t = r.querySelector('time');
      expect(t).toHaveAttribute('dateTime', EVENTS[i].at);
      expect(t.textContent).toMatch(/2026/);
      expect(t.textContent).toMatch(/\d{2}:\d{2}/);
    });
    // state is words, not just colour
    expect(within(rows[0]).getByText('Completed')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Pending')).toBeInTheDocument();
    expect(within(rows[2]).getByText('Rejected')).toBeInTheDocument();
    expect(rows[1]).toHaveTextContent('Payment · Buyer — SINV-1 · reference TXN-9');
  });

  it('filters by area', async () => {
    api.apiGetOrderActivity.mockResolvedValue({ events: EVENTS });
    render(<OrderActivity orderId="o1" />);
    await screen.findAllByTestId('activity-entry');
    await userEvent.click(screen.getByRole('button', { name: 'Payment' }));
    expect(screen.getAllByTestId('activity-entry')).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: 'All' }));
    expect(screen.getAllByTestId('activity-entry')).toHaveLength(4);
  });

  it('says so when nothing is recorded, without inventing entries', async () => {
    api.apiGetOrderActivity.mockResolvedValue({ events: [] });
    render(<OrderActivity orderId="o1" />);
    expect(await screen.findByText(/No activity has been recorded/)).toBeInTheDocument();
    expect(screen.queryByTestId('activity-entry')).toBeNull();
  });

  it('shows a failure with a retry that works', async () => {
    api.apiGetOrderActivity.mockRejectedValueOnce(new Error('Server error')).mockResolvedValueOnce({ events: EVENTS });
    render(<OrderActivity orderId="o1" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Server error');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getAllByTestId('activity-entry')).toHaveLength(4));
  });

  it('appears in the order details, alongside the existing status history', async () => {
    api.apiGetOrderActivity.mockResolvedValue({ events: EVENTS });
    const order = adaptOrder({ id: 'o1', orderNumber: 'ORD-2026-000001', status: 'CONFIRMED', totalAmount: 1000, quantity: 10, createdAt: '2026-12-19T09:00:00.000Z', offer: { product: { name: 'Rice', unit: 'kg' } } });
    render(<OrderDetail order={order} role="buyer" invoices={[]} />);
    expect(screen.getByLabelText('Activity trail')).toBeInTheDocument();
    expect(await screen.findAllByTestId('activity-entry')).toHaveLength(4);
    expect(screen.getByLabelText('Status history')).toBeInTheDocument();
  });
});

describe('helpers', () => {
  it('formats a stamp and filters', () => {
    expect(activityStamp('2026-12-19T09:05:00.000Z')).toMatch(/Dec 2026/);
    expect(activityStamp('nonsense')).toBe('');
    expect(activityAreas(EVENTS)).toEqual(['order', 'payment', 'warehouse']);
    expect(filterActivity(EVENTS, 'warehouse')).toHaveLength(1);
    expect(filterActivity(EVENTS, 'all')).toHaveLength(4);
  });
});

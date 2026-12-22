import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { stubApi } from '../../test/stubApi';

vi.mock('../../lib/api', async (orig) => stubApi(await orig()));
import OrdersTable from './OrdersTable';
import { adaptOrder } from '../../lib/adapters';

const raw = (id, status, extra = {}) => ({
  id, status, totalAmount: 100000, quantity: 500, paymentStatus: 'PENDING', createdAt: '2026-12-01T09:30:00.000Z',
  paymentTermsSnapshot: { type: 'FULL_ADVANCE' },
  offer: { product: { name: 'Basmati', unit: 'KG' } },
  seller: { profile: { fullName: 'Seller Co', city: 'Gujranwala' } }, buyer: { profile: { fullName: 'Buyer Co', city: 'Lahore' } },
  statusHistory: [{ status, note: '', createdAt: '2026-12-01T09:30:00.000Z' }], ...extra,
});
const ID = '11111111-2222-3333-4444-555555555555';

function Harness({ role = 'seller', orders, invoices = [] }) {
  const [open, setOpen] = useState(null);
  const [filter, setFilter] = useState('all');
  return <OrdersTable role={role} orders={orders} ordersState="ready" loadOrders={() => {}} invoices={invoices} openOrder={open} setOpenOrder={setOpen} filter={filter} setFilter={setFilter} />;
}

describe('OrdersTable', () => {
  const orders = [adaptOrder(raw(ID, 'CONFIRMED')), adaptOrder(raw('99999999-0000-0000-0000-000000000000', 'DELIVERED'))];

  it('shows a compact reference, quantity with unit, unit price, total and delivery - not the full id', () => {
    render(<Harness orders={orders} />);
    const row = screen.getByText('#11111111').closest('tr');
    expect(screen.queryByText(ID)).toBeNull();
    expect(within(row).getByText(/500 kg/i)).toBeInTheDocument();
    expect(within(row).getByText(/₨200 \/ kg/i)).toBeInTheDocument();
    expect(within(row).getByText('₨100,000')).toBeInTheDocument();
    expect(within(row).getByText('Not scheduled')).toBeInTheDocument();
  });

  it('puts every action in the Actions column and details open on demand', async () => {
    const user = userEvent.setup();
    render(<Harness orders={orders} />);
    const row = screen.getByText('#11111111').closest('tr');
    expect(within(row).getByRole('button', { name: 'Issue invoice' })).toBeInTheDocument();
    expect(within(row).getByRole('button', { name: 'View details' })).toBeInTheDocument();
    await user.click(within(row).getByRole('button', { name: 'View details' }));
    const detail = await screen.findByTestId('order-detail');
    expect(within(detail).getByText('Order summary')).toBeInTheDocument();
    expect(within(detail).getByText('Status history')).toBeInTheDocument();
    // details are read-only: no action buttons inside them
    expect(within(detail).queryByRole('button', { name: 'Issue invoice' })).toBeNull();
    expect(within(row).getByRole('button', { name: 'Hide details' })).toBeInTheDocument();
  });

  it('does not repeat "Full advance" in the order details', async () => {
    const user = userEvent.setup();
    render(<Harness orders={orders} />);
    await user.click(within(screen.getByText('#11111111').closest('tr')).getByRole('button', { name: 'View details' }));
    const detail = await screen.findByTestId('order-detail');
    expect(within(detail).getAllByText(/full advance/i)).toHaveLength(1);
  });

  it('buyers get no seller-only invoice actions', () => {
    render(<Harness role="buyer" orders={orders} />);
    expect(screen.queryByRole('button', { name: 'Issue invoice' })).toBeNull();
  });

  it('filter chips show counts and narrow the list', async () => {
    const user = userEvent.setup();
    render(<Harness orders={orders} invoices={[{ id: 'i1', orderId: ID, status: 'ISSUED' }]} />);
    expect(screen.getByRole('button', { name: 'All (2)' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: /Awaiting payment \(1\)/ }));
    expect(screen.getByText('#11111111')).toBeInTheDocument();
    expect(screen.queryByText('#99999999')).toBeNull();
    await user.click(screen.getByRole('button', { name: /Completed \(1\)/ }));
    expect(screen.getByText('#99999999')).toBeInTheDocument();
  });
});

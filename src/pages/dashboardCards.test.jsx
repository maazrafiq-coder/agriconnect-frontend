import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const auth = vi.hoisted(() => ({ user: { id: 'u1', role: 'buyer', name: 'Buyer' }, logout: vi.fn(), openLogin: vi.fn(), openRegister: vi.fn() }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));

const order = (id, status) => ({
  id, status, totalAmount: 50000, quantity: 100, paymentStatus: 'PENDING', createdAt: '2026-12-01T09:30:00.000Z',
  offer: { product: { name: id === 'o1' ? 'Basmati' : 'Irri-6', unit: 'KG' } },
  seller: { profile: { fullName: 'Seller Co' } }, buyer: { profile: { fullName: 'Buyer Co' } },
});
vi.mock('../lib/api', async (orig) => (await import('../test/stubApi')).stubApi(await orig(), {
  apiGetOrders: vi.fn(() => Promise.resolve([order('o1', 'CONFIRMED'), order('o2', 'DELIVERED')])),
  apiSaleGetMyInvoices: vi.fn(() => Promise.resolve([{ id: 'i1', orderId: 'o1', status: 'ISSUED' }])),
  apiGetUnreadNotificationCount: vi.fn(() => Promise.resolve({ count: 0 })),
}));
import BuyerDashboard from './BuyerDashboard';

describe('Buyer dashboard cards', () => {
  it('"Payments pending" opens the orders list already filtered to orders awaiting payment', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><BuyerDashboard /></MemoryRouter>);
    const card = (await screen.findByText('Payments pending')).closest('[role="button"], button, div[tabindex]');
    expect(card).toBeTruthy();
    await user.click(card);
    expect(await screen.findByRole('button', { name: /Awaiting payment \(1\)/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Basmati')).toBeInTheDocument();
    expect(screen.queryByText('Irri-6')).toBeNull();
  });
  it('"Active orders" opens the orders list filtered to active orders', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><BuyerDashboard /></MemoryRouter>);
    await user.click((await screen.findByText('Active orders')).closest('[role="button"], button, div[tabindex]'));
    expect(await screen.findByRole('button', { name: /Active \(1\)/ })).toHaveAttribute('aria-pressed', 'true');
  });
});

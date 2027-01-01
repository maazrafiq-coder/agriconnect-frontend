import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { stubApi } from '../test/stubApi';

const auth = vi.hoisted(() => ({ user: { id: 'w1', role: 'warehouse', name: 'Operator' }, logout: vi.fn(), openLogin: vi.fn(), openRegister: vi.fn() }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));

const dashboard = {
  warehouse: { id: 'wh1', name: 'Multan Store', city: 'Multan', province: 'Punjab', isVerified: true },
  warehouses: [{ id: 'wh1', name: 'Multan Store' }],
  stats: { totalBookings: 2, activeReceipts: 1, usedCapacityTons: 10, availableCapacityTons: 90, totalRevenue: 0 },
  recentBookings: [
    { id: 'b1', bookingReference: 'WHB-2026-000001', status: 'ACTIVE', commodity: 'Rice', quantityTons: 10, totalCost: 50000, entryDate: '2026-10-01', depositor: { profile: { fullName: 'Ali Traders' } }, invoice: null },
    { id: 'b2', bookingReference: 'WHB-2026-000002', status: 'ACTIVE', commodity: 'Wheat', quantityTons: 5, entryDate: '2026-10-02', depositor: { profile: { fullName: 'Bilal' } }, invoice: { id: 'i2', invoiceNumber: 'INV-2', status: 'PAID' }, receipt: { lien: { id: 'lien1', status: 'ACTIVE', bankName: 'HBL', loanAmount: 100000 } } },
  ],
};

vi.mock('../lib/api', async (orig) => stubApi(await orig(), {
  apiGetWarehouseDashboard: vi.fn(() => Promise.resolve(dashboard)),
  apiGenerateInvoice: vi.fn(() => Promise.resolve({ invoiceNumber: 'INV-2026-000001' })),
  apiReleaseLien: vi.fn(() => Promise.resolve({})),
}));
import * as api from '../lib/api';
import WarehouseOperatorDashboard from './WarehouseOperatorDashboard';

const mount = () => render(<MemoryRouter><WarehouseOperatorDashboard /></MemoryRouter>);
beforeEach(() => { api.apiGenerateInvoice.mockClear(); api.apiReleaseLien.mockClear(); });

describe('Warehouse operator: review-and-confirm flows', () => {
  it('shows the shared Action required panel', async () => {
    mount();
    expect(await screen.findByRole('region', { name: 'Action required' })).toBeInTheDocument();
  });

  it('generate invoice asks for confirmation first, then shows the invoice number', async () => {
    const user = userEvent.setup();
    mount();
    await user.click(await screen.findByRole('button', { name: /Generate & Send Invoice/ }));
    expect(api.apiGenerateInvoice).not.toHaveBeenCalled();           // one click no longer sends
    expect(screen.getByText('Ali Traders')).toBeInTheDocument();     // review shows the booking details
    await user.click(screen.getByRole('button', { name: 'Generate invoice' }));
    expect(api.apiGenerateInvoice).toHaveBeenCalledWith('b1');
    expect(await screen.findByText('Invoice generated')).toBeInTheDocument();
    expect(screen.getByText(/INV-2026-000001/)).toBeInTheDocument();
  });

  it('bank clearance requires a reference, then is sent to AgriConnect for checking and does not claim the goods are free', async () => {
    const user = userEvent.setup();
    mount();
    await user.click(await screen.findByRole('button', { name: 'Report bank clearance' }));
    await user.click(screen.getByRole('button', { name: 'Send for checking' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/release letter or reference/i);
    expect(api.apiReleaseLien).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText(/release letter/i), 'HBL-REL-9');
    await user.click(screen.getByRole('button', { name: 'Send for checking' }));
    await waitFor(() => expect(api.apiReleaseLien).toHaveBeenCalledWith('lien1', 'HBL-REL-9'));
    expect(await screen.findByText('Sent for checking')).toBeInTheDocument();
    expect(screen.getByText(/stay on hold until AgriConnect/)).toBeInTheDocument();
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({ apiSellerGetTestRequests: vi.fn(), apiSellerAcceptTest: vi.fn(), apiSellerRejectTest: vi.fn() }));
vi.mock('../../lib/api', () => api);
import { SellerTestingTab } from './SellerTestingTab';

const req = { id: 'r1', requestNumber: 'TST-2026-000007', status: 'AWAITING_SELLER', product: { name: 'Basmati', variety: 'Super Kernel' },
  metrics: [{ name: 'Moisture' }, { name: 'Broken Grains' }], buyer: { name: 'Ali Buyer', city: 'Karachi' }, laboratory: { name: 'Lab One' },
  proposed: { location: 'Godown 4', date: '2099-01-01T10:00:00Z' }, confirmed: null, rejectReason: null, buyerNotes: null };

describe('SellerTestingTab', () => {
  beforeEach(() => { vi.clearAllMocks(); api.apiSellerGetTestRequests.mockResolvedValue([req]); api.apiSellerAcceptTest.mockResolvedValue({}); api.apiSellerRejectTest.mockResolvedValue({}); });

  it('shows the request and never any price', async () => {
    render(<SellerTestingTab />);
    expect(await screen.findByText('TST-2026-000007')).toBeInTheDocument();
    expect(screen.getByText(/Moisture, Broken Grains/)).toBeInTheDocument();
    expect(screen.queryByText(/₨|fee|price/i)).toBeNull();
  });

  it('cannot confirm until availability is ticked, then sends the arrangements', async () => {
    const u = userEvent.setup();
    render(<SellerTestingTab />);
    await u.click(await screen.findByRole('button', { name: 'Confirm availability' }));
    const dlg = await screen.findByRole('dialog');
    const go = within(dlg).getByRole('button', { name: /Confirm and send to laboratory/ });
    expect(go).toBeDisabled();
    await u.click(within(dlg).getByRole('checkbox', { name: /product is available/ }));
    const loc = within(dlg).getByLabelText('Sample collection location');
    await u.clear(loc); await u.type(loc, 'Godown 2');
    await u.click(go);
    await waitFor(() => expect(api.apiSellerAcceptTest).toHaveBeenCalledWith('r1', expect.objectContaining({ availabilityConfirmed: true, location: 'Godown 2' })));
  });

  it('decline requires a reason', async () => {
    const u = userEvent.setup();
    render(<SellerTestingTab />);
    await u.click(await screen.findByRole('button', { name: 'Decline' }));
    const dlg = await screen.findByRole('dialog');
    const btn = within(dlg).getByRole('button', { name: 'Decline request' });
    expect(btn).toBeDisabled();
    await u.type(within(dlg).getByLabelText(/Reason/), 'Sold out');
    await u.click(btn);
    await waitFor(() => expect(api.apiSellerRejectTest).toHaveBeenCalledWith('r1', 'Sold out'));
  });
});

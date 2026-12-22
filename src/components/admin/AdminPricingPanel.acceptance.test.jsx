import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({
  apiAdminGetSettings: vi.fn(), apiAdminSetPlatformFee: vi.fn(), apiAdminSetOrderAcceptance: vi.fn(),
  apiAdminSetCommodityPrice: vi.fn(), apiAdminDeleteCommodityPrice: vi.fn(),
}));
vi.mock('../../lib/api', () => api);
import AdminPricingPanel from './AdminPricingPanel';

beforeEach(() => { vi.clearAllMocks(); });

describe('admin switch for seller acceptance', () => {
  it('is OFF by default and turning it on asks for confirmation first', async () => {
    const user = userEvent.setup();
    api.apiAdminGetSettings.mockResolvedValueOnce({ platformFeePct: 1.5, commodityPrices: [], orderAcceptanceRequired: false })
      .mockResolvedValue({ platformFeePct: 1.5, commodityPrices: [], orderAcceptanceRequired: true });
    api.apiAdminSetOrderAcceptance.mockResolvedValue({ orderAcceptanceRequired: true });
    render(<AdminPricingPanel />);
    expect(await screen.findByText(/OFF: a new order is confirmed as soon as an offer is accepted/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Turn on' }));
    expect(api.apiAdminSetOrderAcceptance).not.toHaveBeenCalled(); // nothing changes until confirmed
    await user.click(screen.getAllByRole('button', { name: 'Turn on' }).pop());
    await waitFor(() => expect(api.apiAdminSetOrderAcceptance).toHaveBeenCalledWith(true));
    expect(await screen.findByText(/ON: every new order waits for the seller/)).toBeInTheDocument();
  });
});

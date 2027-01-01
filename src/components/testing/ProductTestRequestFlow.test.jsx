import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({ apiGetTestOptions: vi.fn(), apiRequestProductTest: vi.fn() }));
vi.mock('../../lib/api', () => api);
import ProductTestRequestFlow from './ProductTestRequestFlow';

const options = (labs = true) => ({
  product: { id: 'p1', name: 'Basmati', stage: 'MILLED_WHITE' },
  crops: [{ id: 'c1', name: 'Rice', slug: 'rice', stages: [{ id: 's1', name: 'Milled white' }] }],
  labs: labs ? [{ agencyId: 'lab1', name: 'Lab One', city: 'Lahore', province: 'Punjab', isVerified: true, metrics: [{ id: 'm1', name: 'Moisture', unit: '%' }, { id: 'm2', name: 'Broken Grains', unit: '%' }] }] : [],
});

describe('ProductTestRequestFlow', () => {
  beforeEach(() => { vi.clearAllMocks(); api.apiGetTestOptions.mockImplementation(async (_p, crop) => options(!!crop)); api.apiRequestProductTest.mockResolvedValue({ id: 'r1', requestNumber: 'TST-2026-000001' }); });

  it('shows no price anywhere and sends the selections to the seller first', async () => {
    const u = userEvent.setup();
    render(<ProductTestRequestFlow product={{ id: 'p1', name: 'Basmati' }} onClose={() => {}} />);
    expect(await screen.findByLabelText('Crop')).toHaveValue('c1'); // single crop is preselected
    await u.click(await screen.findByLabelText(/Lab One/));
    expect(screen.queryByText(/₨/)).toBeNull();
    const send = screen.getByRole('button', { name: 'Send to seller' });
    expect(send).toBeDisabled();
    await u.click(screen.getByLabelText(/Moisture/));
    await u.type(screen.getByLabelText(/Proposed sample collection location/), 'Godown 4, Gujranwala');
    await u.type(screen.getByLabelText(/Preferred date and time/), '2099-01-01T10:00');
    expect(send).toBeDisabled(); // the sample arrangement must be chosen
    await u.click(screen.getByLabelText(/I will arrange it/)); await u.click(screen.getByLabelText(/Self pick-up/));
    await u.click(send);
    await waitFor(() => expect(api.apiRequestProductTest).toHaveBeenCalledWith(
      expect.objectContaining({ productId: 'p1', cropId: 'c1', agencyId: 'lab1', metricIds: ['m1'], sampleLocation: 'Godown 4, Gujranwala', sampleArrangedBy: 'REQUESTER', sampleMethod: 'SELF' }), expect.any(String)));
    expect(await screen.findByText(/sent to the seller/)).toBeInTheDocument();
    expect(screen.getByText('TST-2026-000001')).toBeInTheDocument();
  });

  it('shows an error and keeps the form when sending fails', async () => {
    const u = userEvent.setup();
    api.apiRequestProductTest.mockRejectedValue(new Error('Choose a sample collection date in the future'));
    render(<ProductTestRequestFlow product={{ id: 'p1', name: 'Basmati' }} onClose={() => {}} />);
    await u.click(await screen.findByLabelText(/Lab One/));
    await u.click(screen.getByLabelText(/Moisture/));
    await u.type(screen.getByLabelText(/Proposed sample collection location/), 'Godown');
    await u.type(screen.getByLabelText(/Preferred date and time/), '2099-01-01T10:00');
    await u.click(screen.getByLabelText(/I will arrange it/)); await u.click(screen.getByLabelText(/Self pick-up/));
    await u.click(screen.getByRole('button', { name: 'Send to seller' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('in the future');
  });

  it('explains when no crops are configured instead of showing an empty, unexplained dropdown', async () => {
    api.apiGetTestOptions.mockResolvedValue({ product: { id: 'p1', name: 'Basmati' }, crops: [], labs: [] });
    render(<ProductTestRequestFlow product={{ id: 'p1', name: 'Basmati' }} onClose={() => {}} />);
    expect(await screen.findByText(/No crops are set up for testing yet/)).toBeInTheDocument();
  });
});

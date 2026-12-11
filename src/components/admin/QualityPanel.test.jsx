import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({
  apiAdminGetCrops: vi.fn(), apiAdminCreateCrop: vi.fn(), apiAdminUpdateCrop: vi.fn(), apiAdminCreateStage: vi.fn(), apiAdminUpdateStage: vi.fn(),
  apiAdminSetCropMetrics: vi.fn(), apiAdminGetMetrics: vi.fn(), apiAdminCreateMetric: vi.fn(), apiAdminUpdateMetric: vi.fn(), apiAdminReviewMetric: vi.fn(), apiAdminMergeMetric: vi.fn(), apiAdminSeedQuality: vi.fn(),
}));
vi.mock('../../lib/api', () => api);
import { QualityPanel } from './QualityPanel';

const pending = { id: 'm1', name: 'Gel Temp', valueType: 'QUANTITATIVE', unit: 'C', status: 'PENDING_REVIEW', submittedByName: 'Lab One', description: 'Cooking quality' };

describe('QualityPanel', () => {
  beforeEach(() => { vi.clearAllMocks(); api.apiAdminGetMetrics.mockResolvedValue([pending]); api.apiAdminGetCrops.mockResolvedValue([]); api.apiAdminReviewMetric.mockResolvedValue({}); });

  it('lists proposed metrics with the submitting lab', async () => {
    render(<QualityPanel />);
    expect(await screen.findByText('Gel Temp')).toBeInTheDocument();
    expect(screen.getByText(/from Lab One/)).toBeInTheDocument();
  });

  it('approves with the standardised name and unit the admin typed', async () => {
    const u = userEvent.setup();
    render(<QualityPanel />);
    await u.click(await screen.findByRole('button', { name: 'Review' }));
    const dlg = await screen.findByRole('dialog');
    const name = within(dlg).getByLabelText('Standardised name');
    await u.clear(name); await u.type(name, 'Gelatinisation Temperature');
    const unit = within(dlg).getByLabelText('Measurement unit');
    await u.clear(unit); await u.type(unit, '°C');
    await u.click(within(dlg).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(api.apiAdminReviewMetric).toHaveBeenCalledWith('m1', 'approve', expect.objectContaining({ name: 'Gelatinisation Temperature', unit: '°C' })));
  });

  it('cannot reject or request changes without a note', async () => {
    const u = userEvent.setup();
    render(<QualityPanel />);
    await u.click(await screen.findByRole('button', { name: 'Review' }));
    const dlg = await screen.findByRole('dialog');
    expect(within(dlg).getByRole('button', { name: 'Reject' })).toBeDisabled();
    await u.type(within(dlg).getByLabelText(/Note to laboratory/), 'Duplicate of Gelatinization');
    await u.click(within(dlg).getByRole('button', { name: 'Reject' }));
    await waitFor(() => expect(api.apiAdminReviewMetric).toHaveBeenCalledWith('m1', 'reject', { note: 'Duplicate of Gelatinization' }));
  });

  it('approves with extra crops chosen by the admin (M6B)', async () => {
    const u = userEvent.setup();
    api.apiAdminGetCrops.mockResolvedValue([{ id: 'c1', name: 'Rice' }, { id: 'c2', name: 'Wheat' }]);
    render(<QualityPanel />);
    await u.click(await screen.findByRole('button', { name: 'Review' }));
    const dlg = await screen.findByRole('dialog');
    await u.click(await within(dlg).findByLabelText('Wheat'));
    await u.click(within(dlg).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(api.apiAdminReviewMetric).toHaveBeenCalledWith('m1', 'approve', expect.objectContaining({ cropIds: ['c2'] })));
  });

  it('merges a duplicate into an existing approved metric of the same type (M6B)', async () => {
    const u = userEvent.setup();
    api.apiAdminGetMetrics.mockImplementation(async (st) => (st === 'APPROVED'
      ? [{ id: 'a1', name: 'Gelatinisation Temperature', unit: 'C', valueType: 'QUANTITATIVE' }, { id: 'a2', name: 'Aroma', valueType: 'QUALITATIVE' }]
      : [pending]));
    api.apiAdminMergeMetric.mockResolvedValue({});
    render(<QualityPanel />);
    await u.click(await screen.findByRole('button', { name: 'Review' }));
    const dlg = await screen.findByRole('dialog');
    const sel = await within(dlg).findByLabelText(/Merge into/);
    expect(within(sel).queryByText('Aroma')).toBeNull();
    await u.selectOptions(sel, 'a1');
    await u.click(within(dlg).getByRole('button', { name: 'Merge' }));
    await waitFor(() => expect(api.apiAdminMergeMetric).toHaveBeenCalledWith('m1', 'a1', ''));
  });
});

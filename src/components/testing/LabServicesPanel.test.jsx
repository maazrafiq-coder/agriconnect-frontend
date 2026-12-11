import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({
  apiGetQualityCrops: vi.fn(), apiLabGetServices: vi.fn(), apiLabGetCatalogue: vi.fn(), apiLabSaveService: vi.fn(),
  apiLabUpdateService: vi.fn(), apiLabRemoveService: vi.fn(), apiLabGetMetrics: vi.fn(), apiLabSubmitMetric: vi.fn(), apiLabAmendMetric: vi.fn(),
}));
vi.mock('../../lib/api', () => api);
import LabServicesPanel from './LabServicesPanel';

describe('LabServicesPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.apiGetQualityCrops.mockResolvedValue([{ id: 'c1', name: 'Rice', slug: 'rice', stages: [] }]);
    api.apiLabGetServices.mockResolvedValue([]);
    api.apiLabGetMetrics.mockResolvedValue([{ id: 'p1', name: 'Odd Metric', unit: null, status: 'CHANGES_REQUESTED', reviewNote: 'Add a unit' }]);
    api.apiLabGetCatalogue.mockResolvedValue({
      crop: { id: 'c1', name: 'Rice', slug: 'rice' }, stages: [{ id: 's1', name: 'Milled white' }],
      metrics: [{ id: 'm1', name: 'Moisture', unit: '%', valueType: 'QUANTITATIVE', status: 'APPROVED' }],
    });
    api.apiLabSaveService.mockResolvedValue({});
  });

  it('shows the admin feedback on a proposed metric', async () => {
    render(<LabServicesPanel />);
    expect(await screen.findByText(/Administrator: Add a unit/)).toBeInTheDocument();
  });

  it('offers a metric for a chosen crop and stage with method and price', async () => {
    const u = userEvent.setup();
    render(<LabServicesPanel />);
    await u.selectOptions(await screen.findByLabelText('Crop'), 'rice');
    await u.selectOptions(await screen.findByLabelText('Product stage / type'), 's1');
    await u.type(await screen.findByLabelText('Method for Moisture'), 'ISO 712');
    await u.type(screen.getByLabelText('Price for Moisture'), '1500');
    await u.click(screen.getByRole('button', { name: 'Offer' }));
    await waitFor(() => expect(api.apiLabSaveService).toHaveBeenCalledWith({ cropId: 'c1', stageId: 's1', metricId: 'm1', method: 'ISO 712', indicativePrice: 1500 }));
  });
});

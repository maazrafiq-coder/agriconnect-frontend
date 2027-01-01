import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({ apiLabSaveResults: vi.fn(), apiShareTestResults: vi.fn(), apiSellerGetTestRequests: vi.fn(), apiSellerAcceptTest: vi.fn(), apiSellerRejectTest: vi.fn(), apiGetTestingReportFile: vi.fn() }));
vi.mock('../../lib/api', () => api);
import LabResultsModal from './LabResultsModal';
import BuyerResults from './BuyerResults';
import { SellerTestingTab } from '../seller/SellerTestingTab';

const metrics = [{ id: 'm1', name: 'Moisture', unit: '%' }, { id: 'm2', name: 'Colour' }];

describe('LabResultsModal', () => {
  beforeEach(() => { vi.clearAllMocks(); api.apiLabSaveResults.mockResolvedValue({}); });
  it('saves only the filled results and reports progress', async () => {
    const u = userEvent.setup(); const saved = vi.fn();
    render(<LabResultsModal request={{ id: 'r1', requestedMetrics: metrics, results: [] }} onClose={() => {}} onSaved={saved} />);
    expect(screen.getByRole('button', { name: /Save results \(0\/2\)/ })).toBeDisabled();
    await u.type(screen.getByLabelText('Result for Moisture'), '12.5');
    await u.click(screen.getByRole('button', { name: /Save results \(1\/2\)/ }));
    expect(api.apiLabSaveResults).toHaveBeenCalledWith('r1', [{ metricId: 'm1', value: '12.5', remark: undefined }]);
    expect(saved).toHaveBeenCalled();
  });
});

describe('BuyerResults', () => {
  beforeEach(() => { vi.clearAllMocks(); api.apiShareTestResults.mockResolvedValue({}); });
  it('shows results when completed and lets the buyer opt in to sharing', async () => {
    const u = userEvent.setup(); const changed = vi.fn();
    render(<BuyerResults request={{ id: 'r1', hasSeller: true, status: 'completed', shareResultsWithSeller: false, results: [{ metricId: 'm1', name: 'Moisture', unit: '%', value: '12.5' }] }} onChanged={changed} />);
    expect(screen.getByText('12.5 %')).toBeInTheDocument();
    await u.click(screen.getByRole('checkbox', { name: /Share the results with the seller/ }));
    expect(api.apiShareTestResults).toHaveBeenCalledWith('r1', true);
    expect(changed).toHaveBeenCalled();
  });
  it('offers no sharing on a closed request', () => {
    render(<BuyerResults request={{ id: 'r1', hasSeller: true, status: 'cancelled', results: [] }} />);
    expect(screen.queryByRole('checkbox')).toBeNull();
  });
});

describe('SellerTestingTab results', () => {
  const base = { id: 'r1', requestNumber: 'TST-1', status: 'COMPLETED', product: { name: 'Basmati' }, metrics: [{ name: 'Moisture' }], buyer: { name: 'Ali' }, laboratory: { name: 'Lab' }, proposed: { location: 'G4', date: '2099-01-01T00:00:00Z' }, confirmed: null, rejectReason: null, buyerNotes: null };
  it('shows shared results, or says they were not shared', async () => {
    api.apiSellerGetTestRequests.mockResolvedValue([{ ...base, results: { hasReportFile: true, metrics: [{ name: 'Moisture', unit: '%', value: '12.5', remark: null }] } }]);
    const { unmount } = render(<SellerTestingTab />);
    expect(await screen.findByText('12.5 %')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View lab report' })).toBeInTheDocument();
    unmount();
    api.apiSellerGetTestRequests.mockResolvedValue([{ ...base, results: null }]);
    render(<SellerTestingTab />);
    expect(await screen.findByText(/has not shared the results/)).toBeInTheDocument();
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({ apiUpdateTestingStatus: vi.fn(), apiBookTesting: vi.fn() }));
vi.mock('../../lib/api', () => api);
import LabStatusNoteModal from './LabStatusNoteModal';
import LabBookingFlow from './LabBookingFlow';

beforeEach(() => vi.clearAllMocks());

describe('LabStatusNoteModal', () => {
  it('sends the next status with the optional note', async () => {
    const u = userEvent.setup(); const done = vi.fn();
    api.apiUpdateTestingStatus.mockResolvedValue({});
    render(<LabStatusNoteModal request={{ id: 'r1', requestNumber: 'TST-1' }} nextStatus="SAMPLE_COLLECTED" label="Mark Sample Collected" onClose={() => {}} onDone={done} />);
    await u.type(screen.getByLabelText(/Note for the record/), 'Sampled 2 kg');
    await u.click(screen.getByRole('button', { name: 'Mark Sample Collected' }));
    expect(api.apiUpdateTestingStatus).toHaveBeenCalledWith('r1', 'SAMPLE_COLLECTED', 'Sampled 2 kg');
    expect(done).toHaveBeenCalled();
  });
  it('works without a note and shows server errors', async () => {
    const u = userEvent.setup();
    api.apiUpdateTestingStatus.mockRejectedValue(new Error('Not allowed'));
    render(<LabStatusNoteModal request={{ id: 'r1' }} nextStatus="IN_PROGRESS" label="Mark In Progress" onClose={() => {}} onDone={() => {}} />);
    await u.click(screen.getByRole('button', { name: 'Mark In Progress' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Not allowed');
  });
});

describe('LabBookingFlow (direct request, Milestone 5)', () => {
  const agency = { id: 'a1', userId: 'au1', name: 'Lab', city: 'Lahore', price: 1000, turnaround: '3 days', services: ['Moisture'] };
  it('shows no fee estimate: the laboratory quotes the price', async () => {
    const u = userEvent.setup();
    render(<LabBookingFlow agency={agency} onClose={() => {}} />);
    expect(screen.queryByText(/Estimated fee/)).toBeNull();
    expect(screen.getByText(/will send you a quotation/)).toBeInTheDocument();
    await u.click(screen.getByLabelText(/I will arrange it/)); await u.click(screen.getByLabelText(/Self pick-up/));
    await u.click(screen.getByRole('button', { name: /Review/ }));
    expect(screen.getByText(/Quoted by the laboratory/)).toBeInTheDocument();
  });
});

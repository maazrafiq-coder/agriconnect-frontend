import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({ apiGetTransporters: vi.fn(), apiBookTesting: vi.fn() }));
vi.mock('../../lib/api', () => api);
import LabBookingFlow from './LabBookingFlow';
import SampleArrangement from './SampleArrangement';

const agency = { id: 'a1', userId: 'au1', name: 'Demo Lab', city: 'Lahore', price: 1000, turnaround: '48 hr', services: ['Moisture'], sampleAddress: '12 Industrial Estate, Lahore' };
const open = () => { render(<LabBookingFlow agency={agency} onClose={() => {}} />); return userEvent.setup(); };
const send = async (u) => { await u.click(screen.getByRole('button', { name: 'Review' })); await u.click(screen.getByRole('button', { name: 'Send Test Request' })); return api.apiBookTesting.mock.calls[0][0]; };

beforeEach(() => { vi.clearAllMocks(); api.apiBookTesting.mockResolvedValue({ requestNumber: 'TST-1' }); api.apiGetTransporters.mockResolvedValue([{ userId: 't1', companyName: 'Fast Movers', isVerified: true }]); });

describe('Sample arrangement choices', () => {
  it('must be answered before the request can be reviewed', async () => {
    const u = open();
    await u.click(screen.getByRole('button', { name: 'Review' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/who will arrange the sample/);
    await u.click(screen.getByLabelText(/I will arrange it/));
    await u.click(screen.getByRole('button', { name: 'Review' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/how the sample will travel/);
  });
  it('laboratory arranges: the requester is not asked how it travels, only where to collect it', async () => {
    const u = open();
    await u.click(screen.getByLabelText(/I will arrange it/)); await u.click(screen.getByLabelText(/Self pick-up/)); // then changes their mind
    await u.click(screen.getByLabelText(/Laboratory arranges collection/));
    expect(screen.queryByText(/How will the sample travel/)).toBeNull(); expect(screen.queryByLabelText(/Self pick-up/)).toBeNull();
    await u.click(screen.getByRole('button', { name: 'Review' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/collected from/);
    await u.type(screen.getByLabelText(/COLLECT THE SAMPLE FROM/), 'Godown 4');
    expect(await send(u)).toMatchObject({ sampleArrangedBy: 'LAB', sampleMethod: undefined, sampleLocation: 'Godown 4', sampleTransporterId: undefined });
    expect(api.apiGetTransporters).not.toHaveBeenCalled();
  });
  it('requester + self drop-off shows the lab address and needs no collection address', async () => {
    const u = open();
    await u.click(screen.getByLabelText(/I will arrange it/)); await u.click(screen.getByLabelText(/Self pick-up/));
    expect(screen.getByText(/Deliver to: 12 Industrial Estate/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/COLLECT THE SAMPLE FROM/)).toBeNull();
    expect(await send(u)).toMatchObject({ sampleArrangedBy: 'REQUESTER', sampleMethod: 'SELF', sampleLocation: undefined });
  });
  it('requester + transport can name a transporter, and changing the answer drops them', async () => {
    const u = open();
    await u.click(screen.getByLabelText(/I will arrange it/)); await u.click(screen.getByLabelText(/Request a transport service/));
    await screen.findByRole('option', { name: /Fast Movers/ });
    await u.selectOptions(screen.getByLabelText(/Preferred transporter/), 't1');
    expect(screen.getByText(/Nothing is booked now/)).toBeInTheDocument();
    await u.click(screen.getByLabelText(/Self pick-up/)); await u.click(screen.getByLabelText(/Request a transport service/));
    expect(screen.getByLabelText(/Preferred transporter/)).toHaveValue('');
    await u.selectOptions(screen.getByLabelText(/Preferred transporter/), 't1');
    await u.type(screen.getByLabelText(/COLLECT THE SAMPLE FROM/), 'Godown 4');
    expect(await send(u)).toMatchObject({ sampleArrangedBy: 'REQUESTER', sampleMethod: 'TRANSPORT', sampleTransporterId: 't1' });
  });
  it('still works when transporters cannot be loaded', async () => {
    api.apiGetTransporters.mockRejectedValue(new Error('down')); const u = open();
    await u.click(screen.getByLabelText(/I will arrange it/)); await u.click(screen.getByLabelText(/Request a transport service/));
    expect(await screen.findByText(/could not be loaded/)).toBeInTheDocument();
  });
});

describe('SampleArrangement summary', () => {
  it('names the responsible party, and says so when an old request has none', () => {
    const { rerender } = render(<SampleArrangement by="REQUESTER" method="TRANSPORT" transporter="Fast Movers" pickup="Godown 4" />);
    expect(screen.getByText(/requester arranges a transport service/)).toBeInTheDocument();
    expect(screen.getByText(/Fast Movers \(not booked\)/)).toBeInTheDocument();
    rerender(<SampleArrangement own by="REQUESTER" method="SELF" />);
    expect(screen.getByText(/You collect the sample/)).toBeInTheDocument();
    rerender(<SampleArrangement by="LAB" method={null} />);
    expect(screen.getByText('The laboratory arranges collection')).toBeInTheDocument();
    rerender(<SampleArrangement by={null} method={null} />);
    expect(screen.getByText('Arrangement not recorded')).toBeInTheDocument();
  });
});

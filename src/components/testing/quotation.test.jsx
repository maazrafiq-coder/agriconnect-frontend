import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({
  apiLabQuoteDraft: vi.fn(), apiLabSendQuote: vi.fn(), apiLabDeclineTest: vi.fn(), apiApproveTestQuote: vi.fn(), apiRejectTestQuote: vi.fn(),
}));
vi.mock('../../lib/api', () => api);
import LabQuoteModal from './LabQuoteModal';
import BuyerQuoteActions from './BuyerQuoteActions';

const draft = { requestId: 'r1', defaultValidDays: 7, maxValidDays: 90, lines: [
  { metricId: 'm1', name: 'Moisture', unit: '%', price: 1500 }, { metricId: 'm2', name: 'Broken Grains', unit: '%', price: null }] };
const quote = { id: 'q1', version: 1, status: 'SENT', total: 2400, subtotal: 2400, otherCharges: 0, validUntil: '2099-01-01T00:00:00Z', turnaroundDays: 5, note: null,
  lines: [{ metricId: 'm1', name: 'Moisture', price: 1500 }, { metricId: 'm2', name: 'Broken Grains', price: 900 }] };

describe('LabQuoteModal', () => {
  beforeEach(() => { vi.clearAllMocks(); api.apiLabQuoteDraft.mockResolvedValue(draft); api.apiLabSendQuote.mockResolvedValue({}); });
  it('pre-fills indicative prices, needs every test priced, totals live and sends', async () => {
    const u = userEvent.setup(); const onSent = vi.fn();
    render(<LabQuoteModal request={{ id: 'r1', requestNumber: 'TST-1' }} onClose={() => {}} onSent={onSent} />);
    const send = await screen.findByRole('button', { name: /Send quotation to buyer/ });
    expect(screen.getByLabelText('Price for Moisture')).toHaveValue(1500);
    expect(send).toBeDisabled();
    await u.type(screen.getByLabelText('Price for Broken Grains'), '900');
    expect(screen.getByTestId('quote-total')).toHaveTextContent('2,400');
    await u.click(send);
    expect(api.apiLabSendQuote).toHaveBeenCalledWith('r1', expect.objectContaining({ validDays: 7, lines: [{ metricId: 'm1', price: 1500 }, { metricId: 'm2', price: 900 }] }));
    expect(onSent).toHaveBeenCalled();
  });
});

describe('BuyerQuoteActions', () => {
  beforeEach(() => { vi.clearAllMocks(); api.apiApproveTestQuote.mockResolvedValue({}); api.apiRejectTestQuote.mockResolvedValue({}); });
  it('shows the breakdown and approves', async () => {
    const u = userEvent.setup(); const changed = vi.fn();
    render(<BuyerQuoteActions request={{ id: 'r1', status: 'quoted', quotes: [quote] }} onChanged={changed} />);
    expect(screen.getByText('Broken Grains')).toBeInTheDocument();
    await u.click(screen.getByRole('button', { name: /Approve ₨2,400/ }));
    expect(api.apiApproveTestQuote).toHaveBeenCalledWith('r1');
    expect(changed).toHaveBeenCalled();
  });
  it('declining needs a reason', async () => {
    const u = userEvent.setup();
    render(<BuyerQuoteActions request={{ id: 'r1', status: 'quoted', quotes: [quote] }} />);
    await u.click(screen.getByRole('button', { name: 'Decline quotation' }));
    const dlg = await screen.findByRole('dialog');
    const go = within(dlg).getByRole('button', { name: 'Decline quotation' });
    expect(go).toBeDisabled();
    await u.type(within(dlg).getByRole('textbox'), 'Too expensive');
    await u.click(go);
    expect(api.apiRejectTestQuote).toHaveBeenCalledWith('r1', 'Too expensive');
  });
  it('has no approve button once expired, and explains', () => {
    render(<BuyerQuoteActions request={{ id: 'r1', status: 'quote_expired', quotes: [{ ...quote, status: 'EXPIRED' }] }} />);
    expect(screen.queryByRole('button', { name: /Approve/ })).toBeNull();
    expect(screen.getByText(/expired/i)).toBeInTheDocument();
  });
});

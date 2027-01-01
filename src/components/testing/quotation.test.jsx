import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({
  apiLabQuoteDraft: vi.fn(), apiLabSendQuote: vi.fn(), apiLabDeclineTest: vi.fn(), apiApproveTestQuote: vi.fn(), apiRejectTestQuote: vi.fn(),
}));
vi.mock('../../lib/api', () => api);
import LabQuoteModal from './LabQuoteModal';
import BuyerQuoteActions from './BuyerQuoteActions';
import QuoteHistory from './QuoteHistory';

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
    expect(api.apiApproveTestQuote).toHaveBeenCalledWith('r1', 'q1');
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
    expect(api.apiRejectTestQuote).toHaveBeenCalledWith('r1', 'q1', 'Too expensive');
  });
  it('has no approve button once expired, and explains', () => {
    render(<BuyerQuoteActions request={{ id: 'r1', status: 'quote_expired', quotes: [{ ...quote, status: 'EXPIRED' }] }} />);
    expect(screen.queryByRole('button', { name: /Approve/ })).toBeNull();
    expect(screen.getByText(/expired/i)).toBeInTheDocument();
  });
});

describe('Quotation history', () => {
  const v1 = { ...quote, id: 'q1', version: 1, status: 'REJECTED', total: 2900, otherCharges: 500, otherChargesLabel: 'Travel', createdAt: '2026-12-01T09:00:00Z', responseNote: 'Too expensive' };
  const v2 = { ...quote, id: 'q2', version: 2, createdAt: '2026-12-02T09:00:00Z', revisionReason: 'Discount agreed' };
  beforeEach(() => { vi.clearAllMocks(); api.apiApproveTestQuote.mockResolvedValue({}); api.apiLabQuoteDraft.mockResolvedValue(draft); api.apiLabSendQuote.mockResolvedValue({}); });

  it('buyer sees the latest version marked active and can open the earlier one with its charges', async () => {
    const u = userEvent.setup();
    render(<BuyerQuoteActions request={{ id: 'r1', status: 'quoted', quotes: [v1, v2] }} />);
    expect(screen.getByText('Quotation v2')).toBeInTheDocument();
    expect(screen.getByText('Active - awaiting the buyer')).toBeInTheDocument();
    expect(screen.getByText('Discount agreed')).toBeInTheDocument();
    expect(screen.queryByText('Quotation v1')).toBeNull();
    await u.click(screen.getByRole('button', { name: 'Show earlier quotations (1)' }));
    expect(screen.getByText('Quotation v1')).toBeInTheDocument();
    expect(screen.getByText('Declined by the buyer')).toBeInTheDocument();
    expect(screen.getByText('Travel')).toBeInTheDocument();
    expect(screen.getByText('₨2,900')).toBeInTheDocument();
    expect(screen.getAllByText(/^Active/)).toHaveLength(1);
  });
  it('approves the version on screen, and offers the newer one if the lab revised meanwhile', async () => {
    const u = userEvent.setup(); const changed = vi.fn();
    api.apiApproveTestQuote.mockRejectedValue(Object.assign(new Error('The laboratory sent a newer quotation (v3).'), { status: 409 }));
    render(<BuyerQuoteActions request={{ id: 'r1', status: 'quoted', quotes: [v1, v2] }} onChanged={changed} />);
    await u.click(screen.getByRole('button', { name: /Approve/ }));
    expect(api.apiApproveTestQuote).toHaveBeenCalledWith('r1', 'q2');
    expect(await screen.findByRole('alert')).toHaveTextContent('newer quotation');
    expect(changed).not.toHaveBeenCalled();
    await u.click(screen.getByRole('button', { name: 'Show the latest quotation' }));
    expect(changed).toHaveBeenCalled();
  });
  it('shows no history link for a single quotation, and none at all when there are no quotations', () => {
    const { container, rerender } = render(<QuoteHistory quotes={[v1]} skipLatest />);
    expect(container).toBeEmptyDOMElement();
    rerender(<QuoteHistory quotes={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
  it('the lab lists every version (amounts may arrive as strings)', async () => {
    const u = userEvent.setup();
    render(<QuoteHistory quotes={[v2, { ...v1, otherCharges: '0', total: '2400' }]} />);
    await u.click(screen.getByRole('button', { name: 'Show quotations (2)' }));
    expect(screen.getAllByText(/^Quotation v/).map(e => e.textContent)).toEqual(['Quotation v2', 'Quotation v1']);
    expect(screen.queryByText('Travel')).toBeNull();
  });
  it('asks the lab for a reason only when revising', async () => {
    const u = userEvent.setup();
    const { unmount } = render(<LabQuoteModal request={{ id: 'r1' }} onClose={() => {}} onSent={() => {}} />);
    await screen.findByLabelText('Price for Moisture');
    expect(screen.queryByLabelText(/Reason for this revision/)).toBeNull();
    unmount();
    render(<LabQuoteModal request={{ id: 'r1', quotes: [v1] }} onClose={() => {}} onSent={() => {}} />);
    await u.type(await screen.findByLabelText('Price for Broken Grains'), '700');
    await u.type(screen.getByLabelText(/Reason for this revision/), 'Discount agreed');
    await u.click(screen.getByRole('button', { name: /Send quotation/ }));
    expect(api.apiLabSendQuote).toHaveBeenCalledWith('r1', expect.objectContaining({ revisionReason: 'Discount agreed' }));
  });
});

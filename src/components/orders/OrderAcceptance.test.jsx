import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({
  apiAcceptOrder: vi.fn(), apiDeclineOrder: vi.fn(), apiUpdateOrderStatus: vi.fn(),
  apiGetInvoicePreview: vi.fn(), apiIssueInvoice: vi.fn(),
  apiSubmitInvoicePayment: vi.fn(), apiSaleConfirmInvoicePayment: vi.fn(), apiRejectInvoicePayment: vi.fn(), apiVoidInvoice: vi.fn(), apiReplaceInvoice: vi.fn(),
}));
vi.mock('../../lib/api', () => api);
import OrderActions from '../OrderActions';
import InvoiceActions from '../invoices/InvoiceActions';
import { adaptOrder } from '../../lib/adapters';
import { filterOrders, orderStatusLabel } from '../../lib/orderFilters';

const raw = (status, extra = {}) => ({
  id: 'order-1', orderNumber: 'ORD-2026-000007', status, totalAmount: 50000, quantity: 500, paymentStatus: 'UNPAID', createdAt: '2026-12-19T09:00:00.000Z',
  offer: { product: { name: 'Basmati', unit: 'kg' } },
  seller: { profile: { fullName: 'Seller Co' } }, buyer: { profile: { fullName: 'Buyer Co' } }, ...extra,
});
beforeEach(() => vi.clearAllMocks());

describe('order awaiting seller acceptance', () => {
  const pending = adaptOrder(raw('PENDING'));

  it('shows the order number and a plain-language status', () => {
    expect(pending.ref).toBe('ORD-2026-000007');
    expect(orderStatusLabel(pending.status)).toBe('Awaiting seller acceptance');
    expect(orderStatusLabel('confirmed')).toBeUndefined();
  });

  it('the seller sees Accept and Decline; accept asks first and then calls the accept endpoint', async () => {
    const user = userEvent.setup();
    const onChanged = vi.fn();
    api.apiAcceptOrder.mockResolvedValue({});
    render(<OrderActions order={pending} role="seller" layout="stack" onChanged={onChanged} />);
    expect(screen.getByRole('button', { name: 'Decline order' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Accept order' }));
    await user.click((await screen.findAllByRole('button', { name: 'Accept order' })).pop()); // the dialog's confirm button
    await waitFor(() => expect(api.apiAcceptOrder).toHaveBeenCalledWith('order-1'));
    expect(api.apiUpdateOrderStatus).not.toHaveBeenCalled();
  });

  it('declining needs a written reason and sends it to the decline endpoint', async () => {
    const user = userEvent.setup();
    api.apiDeclineOrder.mockResolvedValue({});
    render(<OrderActions order={pending} role="seller" layout="stack" />);
    await user.click(screen.getByRole('button', { name: 'Decline order' }));
    await user.type(await screen.findByRole('textbox'), 'Stock sold elsewhere');
    await user.click(screen.getAllByRole('button', { name: 'Decline order' }).pop());
    await waitFor(() => expect(api.apiDeclineOrder).toHaveBeenCalledWith('order-1', 'Stock sold elsewhere'));
  });

  it('the buyer can only withdraw (cancel with a reason); no accept, no invoice actions', async () => {
    const user = userEvent.setup();
    api.apiUpdateOrderStatus.mockResolvedValue({});
    render(<><OrderActions order={pending} role="buyer" layout="stack" /><InvoiceActions order={pending} role="buyer" invoices={[]} /></>);
    expect(screen.queryByRole('button', { name: /Accept order|Decline order/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Withdraw order' }));
    await user.type(await screen.findByRole('textbox'), 'Changed my mind');
    await user.click(screen.getAllByRole('button', { name: 'Withdraw order' }).pop());
    await waitFor(() => expect(api.apiUpdateOrderStatus).toHaveBeenCalledWith('order-1', 'CANCELLED', 'Changed my mind'));
  });

  it('a pending order cannot be invoiced yet, and a confirmed one shows no accept buttons', () => {
    render(<InvoiceActions order={pending} role="seller" invoices={[]} />);
    expect(screen.queryByRole('button', { name: 'Issue invoice' })).toBeNull();
    const confirmed = adaptOrder(raw('CONFIRMED'));
    render(<OrderActions order={confirmed} role="seller" layout="stack" />);
    expect(screen.queryByRole('button', { name: 'Accept order' })).toBeNull();
  });

  it('has its own list filter that matches only pending orders', () => {
    const orders = [pending, adaptOrder({ ...raw('CONFIRMED'), id: 'o2' })];
    expect(filterOrders(orders, 'acceptance', []).map(o => o.id)).toEqual(['order-1']);
  });
});

describe('invoice preview before issuing', () => {
  const confirmed = adaptOrder(raw('CONFIRMED'));
  const preview = {
    orderId: 'order-1', orderNumber: 'ORD-2026-000007', version: 1, buyerName: 'Buyer Co', itemDescription: 'Basmati - 500 kg @ ₨100', quantity: 500, unit: 'kg', unitPrice: 100,
    orderAmount: 50000, termsSummary: 'Full advance', schedule: [{ label: 'Full advance', amount: 50000, dueRule: 'On issue', dueDate: null }],
    sellerSettlement: { platformFeePct: 1.5, platformFee: 750, sellerNet: 49250 }, previewToken: 'tok123',
  };

  it('opens a preview first; nothing is issued until the seller ticks the box and confirms', async () => {
    const user = userEvent.setup();
    api.apiGetInvoicePreview.mockResolvedValue(preview);
    api.apiIssueInvoice.mockResolvedValue({ invoiceNumber: 'SINV-2026-000001', orderAmount: 50000 });
    render(<InvoiceActions order={confirmed} role="seller" invoices={[]} />);
    await user.click(screen.getByRole('button', { name: 'Issue invoice' }));
    const dlg = await screen.findByRole('dialog');
    expect(api.apiGetInvoicePreview).toHaveBeenCalledWith('order-1');
    expect(within(dlg).getByText('Basmati - 500 kg @ ₨100')).toBeInTheDocument();
    expect(within(dlg).getByText('₨50,000')).toBeInTheDocument();
    expect(within(dlg).getByText('₨49,250')).toBeInTheDocument(); // seller settlement, seller only
    const confirm = within(dlg).getByRole('button', { name: 'Confirm and issue invoice' });
    expect(confirm).toBeDisabled();
    expect(api.apiIssueInvoice).not.toHaveBeenCalled();
    await user.click(within(dlg).getByRole('checkbox'));
    await user.click(confirm);
    await waitFor(() => expect(api.apiIssueInvoice).toHaveBeenCalledWith('order-1', { previewToken: 'tok123' }));
    expect(api.apiIssueInvoice).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('SINV-2026-000001')).toBeInTheDocument();
  });

  it('cancelling the preview issues nothing', async () => {
    const user = userEvent.setup();
    api.apiGetInvoicePreview.mockResolvedValue(preview);
    render(<InvoiceActions order={confirmed} role="seller" invoices={[]} />);
    await user.click(screen.getByRole('button', { name: 'Issue invoice' }));
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(api.apiIssueInvoice).not.toHaveBeenCalled();
  });

  it('shows the server error when the preview cannot be made', async () => {
    const user = userEvent.setup();
    api.apiGetInvoicePreview.mockRejectedValue(new Error('This order already has an active invoice (SINV-1).'));
    render(<InvoiceActions order={confirmed} role="seller" invoices={[]} />);
    await user.click(screen.getByRole('button', { name: 'Issue invoice' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('already has an active invoice');
  });
});

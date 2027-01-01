import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => Object.fromEntries([
  'apiLabInvoicesForRequest', 'apiGetLabInvoice', 'apiIssueLabInvoice', 'apiSubmitLabInvoicePayment', 'apiConfirmLabInvoicePayment', 'apiRejectLabInvoicePayment', 'apiVoidLabInvoice', 'apiReplaceLabInvoice',
  'apiSubmitWarehousePayment', 'apiGetInvoice', 'apiGetGrn', 'apiGetGateOutPass', 'apiSetSampleMethod', 'apiUpdateProfile',
  'apiUploadPaymentProof', 'apiGetPaymentProofs', 'apiGetPaymentProofUrl', 'apiRemovePaymentProof',
].map(k => [k, vi.fn()])));
vi.mock('../../lib/api', () => api);
import LabInvoicePanel from './LabInvoicePanel';
import LabSampleMethod, { needsSampleMethod } from '../testing/LabSampleMethod';
import LocationPicker from '../ui/LocationPicker';
import { BookingsTab } from '../warehouse/BookingsTab';
import { OperatorOverviewTab } from '../warehouse-operator/OperatorOverviewTab';
import { EditProfileTab } from '../account/EditProfileTab';
import { parseLocation } from '../../lib/location';

const receipt = () => new File([new Uint8Array(20)], 'receipt.png', { type: 'image/png' });
const inv = (o = {}) => ({ id: 'li1', invoiceNumber: 'LINV-2026-000001', status: 'ISSUED', version: 1, amount: '1750', ...o });
const lab = (p) => <LabInvoicePanel id="t1" requestNumber="TST-1" status="assigned" fee={1750} {...p} />;
beforeEach(() => { vi.resetAllMocks(); api.apiGetPaymentProofs.mockResolvedValue([]); api.apiLabInvoicesForRequest.mockResolvedValue([]); });

describe('laboratory invoice', () => {
  it('can be issued as soon as the quotation is approved, with an optional due date', async () => {
    api.apiIssueLabInvoice.mockResolvedValue(inv()); const u = userEvent.setup();
    render(lab({ role: 'PROVIDER', invoices: [] }));
    await u.click(screen.getByRole('button', { name: 'Issue invoice' }));
    await u.type(screen.getByLabelText(/due date/i), '2099-01-31');
    await u.click(screen.getAllByRole('button', { name: 'Issue invoice' }).pop());
    await waitFor(() => expect(api.apiIssueLabInvoice).toHaveBeenCalledWith('t1', { dueDate: '2099-01-31' }));
  });
  it('is hidden before approval', () => {
    const { container } = render(lab({ role: 'PROVIDER', status: 'quoted', invoices: [] }));
    expect(container).toBeEmptyDOMElement();
  });
  it('the requester submits a payment with a receipt', async () => {
    const u = userEvent.setup();
    render(lab({ role: 'REQUESTER', invoices: [inv()] }));
    await u.click(screen.getByRole('button', { name: /submit payment/ }));
    await u.type(screen.getByLabelText(/Payment reference/), 'BANK-77');
    await u.upload(screen.getByLabelText(/Payment receipt/), receipt());
    await u.click(screen.getByRole('button', { name: 'Submit payment' }));
    expect(await screen.findByText(/can see your receipt/)).toBeInTheDocument();
    expect(api.apiSubmitLabInvoicePayment).toHaveBeenCalledWith('li1', { reference: 'BANK-77', note: undefined });
    expect(api.apiUploadPaymentProof).toHaveBeenCalledWith('lab', 'li1', [expect.any(File)]);
  });
  it('the payment stands when only the receipt fails', async () => {
    api.apiUploadPaymentProof.mockRejectedValue(new Error('down')); const u = userEvent.setup();
    render(lab({ role: 'REQUESTER', invoices: [inv()] }));
    await u.click(screen.getByRole('button', { name: /submit payment/ }));
    await u.type(screen.getByLabelText(/Payment reference/), 'BANK-77');
    await u.upload(screen.getByLabelText(/Payment receipt/), receipt());
    await u.click(screen.getByRole('button', { name: 'Submit payment' }));
    expect(await screen.findByText(/receipt could not be attached/)).toBeInTheDocument();
  });
  it('the laboratory opens the receipt before confirming', async () => {
    api.apiGetPaymentProofs.mockResolvedValue([{ id: 'p1', fileName: 'receipt.png', sizeBytes: 20 }]);
    api.apiGetPaymentProofUrl.mockResolvedValue({ url: 'https://signed/x' }); const open = vi.spyOn(window, 'open').mockReturnValue(null);
    render(lab({ role: 'PROVIDER', invoices: [inv({ status: 'PAYMENT_SUBMITTED', paymentReference: 'BANK-77' })] }));
    await userEvent.setup().click(await screen.findByRole('button', { name: 'View receipt.png' }));
    await waitFor(() => expect(open).toHaveBeenCalledWith('https://signed/x', '_blank', expect.any(String)));
    expect(screen.getByRole('button', { name: 'Confirm payment received' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Attach proof' })).toBeNull();
  });
});

describe('warehouse payment', () => {
  const booking = (invoice) => ({ id: 'b1', status: 'accepted', reference: 'WB-1', commodity: 'Rice', qty: 5, totalCost: 100, invoice: { id: 'wi1', invoiceNumber: 'INV-1', status: 'UNPAID', totalAmount: '100', ...invoice } });
  const tab = (invoice, reload = vi.fn()) => <BookingsTab MY_BOOKINGS={[booking(invoice)]} bookingsState="ready" loadBookings={reload} />;
  it('the depositor submits a payment with a receipt', async () => {
    const u = userEvent.setup(); const reload = vi.fn(); render(tab({}, reload));
    await u.click(screen.getByRole('button', { name: /submit payment/ }));
    await u.type(screen.getByLabelText(/Payment reference/), 'BANK-5'); await u.upload(screen.getByLabelText(/Payment receipt/), receipt());
    await u.click(screen.getByRole('button', { name: 'Submit payment' }));
    await waitFor(() => expect(api.apiUploadPaymentProof).toHaveBeenCalledWith('warehouse', 'wi1', [expect.any(File)]));
    expect(api.apiSubmitWarehousePayment).toHaveBeenCalledWith('wi1', { reference: 'BANK-5', note: undefined });
  });
  it('shows a submitted payment, and the reason when it was sent back', () => {
    const { rerender } = render(tab({ paymentSubmittedAt: '2026-12-31' }));
    expect(screen.getByText('Payment submitted')).toBeInTheDocument(); expect(screen.queryByRole('button', { name: /submit payment/ })).toBeNull();
    rerender(tab({ paymentRejectedNote: 'Nothing arrived' }));
    expect(screen.getByText(/Nothing arrived/)).toBeInTheDocument();
  });
  it('the operator sees the reference and can send it back', async () => {
    const back = vi.fn(); const b = { ...booking({ paymentSubmittedAt: '2026-12-31', paymentReference: 'BANK-5' }), quantityTons: 5 };
    render(<OperatorOverviewTab recentBookings={[b]} handleRejectPayment={back} handleConfirmPayment={vi.fn()} />);
    expect(screen.getByText('BANK-5')).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Not received' }));
    expect(back).toHaveBeenCalledWith(b);
  });
});

describe('laboratory collection choice', () => {
  const r = { id: 't1', status: 'REQUESTED', sampleArrangedBy: 'LAB', sampleMethod: null };
  it('is offered only when the laboratory arranges the sample', async () => {
    expect(needsSampleMethod(r)).toBe(true); expect(needsSampleMethod({ ...r, sampleArrangedBy: 'REQUESTER' })).toBe(false);
    const { unmount } = render(<LabSampleMethod request={{ ...r, sampleArrangedBy: 'REQUESTER' }} />); expect(screen.queryByRole('button')).toBeNull(); unmount();
    const changed = vi.fn(); render(<LabSampleMethod request={r} onChanged={changed} />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Request a transport service' }));
    expect(api.apiSetSampleMethod).toHaveBeenCalledWith('t1', 'TRANSPORT'); await waitFor(() => expect(changed).toHaveBeenCalled());
  });
});

describe('map location', () => {
  it.each([
    ['31.5204, 74.3587', '31.5204,74.3587'],
    ['https://www.google.com/maps/@31.5204,74.3587,15z', '31.5204,74.3587'],
    ['https://www.google.com/maps/place/X/@31.1,74.1,17z/data=!3m1!4b1!4m6!8m2!3d31.52041!4d74.35871', '31.52041,74.35871'],
    ['https://www.google.com/maps?q=31.5204%2C74.3587', '31.5204,74.3587'],
    ['https://maps.app.goo.gl/abc123', null], ['Lahore', null], ['95.1, 74.2', null],
  ])('%s', (text, out) => expect(parseLocation(text)).toBe(out));
  it('accepts a link, explains a short link, and shows the chosen place', async () => {
    const change = vi.fn(); const u = userEvent.setup();
    const { rerender } = render(<LocationPicker id="m" value="" onChange={change} />);
    await u.click(screen.getByLabelText(/Map location/)); await u.paste('https://maps.app.goo.gl/abc');
    expect(screen.getByRole('alert')).toHaveTextContent(/Short links/); expect(change).not.toHaveBeenCalled();
    await u.clear(screen.getByLabelText(/Map location/)); await u.paste('31.5204, 74.3587');
    expect(change).toHaveBeenCalledWith('31.5204,74.3587');
    rerender(<LocationPicker id="m" value="31.5204,74.3587" onChange={change} />);
    expect(screen.getByTitle(/Selected location/)).toHaveAttribute('src', expect.stringContaining('31.5204'));
    await u.click(screen.getByRole('button', { name: 'Remove location' })); expect(change).toHaveBeenLastCalledWith('');
  });
  it('removing a saved location from the profile is sent to the server', async () => {
    api.apiUpdateProfile.mockResolvedValue({}); const u = userEvent.setup();
    render(<EditProfileTab profile={{ role: 'BUYER', profile: { fullName: 'Test Buyer', addressGps: '31.5,74.3' } }} onSaved={() => {}} />);
    await u.click(screen.getByRole('button', { name: 'Remove location' })); await u.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() => expect(api.apiUpdateProfile).toHaveBeenCalledWith(expect.objectContaining({ addressGps: '' })));
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({
  apiGetInvoicePreview: vi.fn(), apiIssueInvoice: vi.fn(),
  apiSubmitInvoicePayment: vi.fn(), apiSaleConfirmInvoicePayment: vi.fn(), apiRejectInvoicePayment: vi.fn(), apiVoidInvoice: vi.fn(), apiReplaceInvoice: vi.fn(),
  apiUploadInvoiceEvidence: vi.fn(), apiGetInvoiceEvidence: vi.fn(), apiGetInvoiceEvidenceUrl: vi.fn(), apiRemoveInvoiceEvidence: vi.fn(),
  apiSaleGetInvoice: vi.fn(),
}));
vi.mock('../../lib/api', () => api);
import InvoiceActions from './InvoiceActions';
import InvoiceEvidence from './InvoiceEvidence';
import OrderTermsAndInvoices from './OrderTermsAndInvoices';
import { evidenceFilesError } from '../../lib/paymentEvidence';

const inv = (status, extra = {}) => ({
  id: 'inv-1', invoiceNumber: 'INV-2026-000001', status, orderAmount: 50000, version: 1, itemDescription: 'Basmati', paymentReference: 'TXN-123',
  paymentTermsSnapshot: null, schedule: [], ...extra,
});
const file = (name = 'proof.png', type = 'image/png', size = 2048) => new File([new Uint8Array(size)], name, { type });
beforeEach(() => { vi.clearAllMocks(); api.apiGetInvoiceEvidence.mockResolvedValue([]); });

describe('evidenceFilesError', () => {
  it('accepts JPG/PNG/PDF within limits', () => {
    expect(evidenceFilesError([file(), file('a.pdf', 'application/pdf')])).toBeNull();
    expect(evidenceFilesError([])).toBeNull();
  });
  it('rejects other types, big files, and too many', () => {
    expect(evidenceFilesError([file('a.exe', 'application/x-msdownload')])).toMatch(/not a JPG, PNG or PDF/);
    expect(evidenceFilesError([file('big.png', 'image/png', 10 * 1024 * 1024 + 1)])).toMatch(/larger than 10 MB/);
    expect(evidenceFilesError(Array.from({ length: 6 }, () => file()))).toMatch(/at most 5/);
    expect(evidenceFilesError([file()], 10)).toMatch(/at most 10/);
  });
});

describe('submit payment with proof', () => {
  const order = { id: 'order-1', status: 'confirmed' };
  const open = async () => {
    render(<InvoiceActions order={order} role="buyer" invoices={[inv('ISSUED')]} onChanged={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: /submit payment/i }));
    await userEvent.type(screen.getByLabelText(/payment reference/i), 'TXN-123');
  };

  it('submits the payment, then uploads the files', async () => {
    api.apiSubmitInvoicePayment.mockResolvedValue({});
    api.apiUploadInvoiceEvidence.mockResolvedValue([]);
    await open();
    await userEvent.upload(screen.getByLabelText(/proof of payment/i), file());
    await userEvent.click(screen.getByRole('button', { name: /^submit payment$/i }));
    await waitFor(() => expect(api.apiUploadInvoiceEvidence).toHaveBeenCalledWith('inv-1', [expect.any(File)]));
    expect(api.apiSubmitInvoicePayment.mock.invocationCallOrder[0]).toBeLessThan(api.apiUploadInvoiceEvidence.mock.invocationCallOrder[0]);
    expect(await screen.findByText(/can see your proof of payment/i)).toBeInTheDocument();
  });

  it('keeps the payment even if the upload fails, and says so', async () => {
    api.apiSubmitInvoicePayment.mockResolvedValue({});
    api.apiUploadInvoiceEvidence.mockRejectedValue(new Error('boom'));
    await open();
    await userEvent.upload(screen.getByLabelText(/proof of payment/i), file());
    await userEvent.click(screen.getByRole('button', { name: /^submit payment$/i }));
    expect(await screen.findByText(/proof could not be attached/i)).toBeInTheDocument();
    expect(api.apiSubmitInvoicePayment).toHaveBeenCalledTimes(1);
  });

  it('works without a file and does not call upload', async () => {
    api.apiSubmitInvoicePayment.mockResolvedValue({});
    await open();
    await userEvent.click(screen.getByRole('button', { name: /^submit payment$/i }));
    await screen.findByText(/asked to confirm/i);
    expect(api.apiUploadInvoiceEvidence).not.toHaveBeenCalled();
  });
});

describe('InvoiceEvidence panel', () => {
  const ev = { id: 'e1', fileName: 'receipt.pdf', mimeType: 'application/pdf', sizeBytes: 4096, uploadedAt: '2026-12-19T10:00:00Z' };

  it('seller sees nothing before the buyer submits', () => {
    const { container } = render(<InvoiceEvidence invoice={inv('ISSUED')} role="seller" />);
    expect(container).toBeEmptyDOMElement();
    expect(api.apiGetInvoiceEvidence).not.toHaveBeenCalled();
  });

  it('seller can view proof once submitted, via a fresh signed link, but cannot attach or remove', async () => {
    api.apiGetInvoiceEvidence.mockResolvedValue([ev]);
    api.apiGetInvoiceEvidenceUrl.mockResolvedValue({ url: 'https://files.example/signed' });
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    render(<InvoiceEvidence invoice={inv('PAYMENT_SUBMITTED')} role="seller" />);
    await userEvent.click(await screen.findByRole('button', { name: /view receipt\.pdf/i }));
    expect(api.apiGetInvoiceEvidenceUrl).toHaveBeenCalledWith('inv-1', 'e1');
    expect(open).toHaveBeenCalledWith('https://files.example/signed', '_blank', 'noopener,noreferrer');
    expect(screen.queryByRole('button', { name: /attach proof/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /remove/i })).toBeNull();
  });

  it('buyer can attach while open and remove only before submission', async () => {
    api.apiGetInvoiceEvidence.mockResolvedValue([ev]);
    const { rerender } = render(<InvoiceEvidence invoice={inv('ISSUED')} role="buyer" />);
    expect(await screen.findByRole('button', { name: /remove receipt\.pdf/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /attach proof/i })).toBeInTheDocument();
    rerender(<InvoiceEvidence invoice={inv('PAYMENT_SUBMITTED')} role="buyer" />);
    await waitFor(() => expect(screen.queryByRole('button', { name: /remove/i })).toBeNull());
    expect(screen.getByRole('button', { name: /attach proof/i })).toBeInTheDocument();
    rerender(<InvoiceEvidence invoice={inv('PAYMENT_CONFIRMED')} role="buyer" />);
    await waitFor(() => expect(screen.queryByRole('button', { name: /attach proof/i })).toBeNull());
  });

  it('attaching rejects a bad file on the client without calling the API', async () => {
    render(<InvoiceEvidence invoice={inv('ISSUED')} role="buyer" />);
    await screen.findByText(/no proof attached/i);
    await userEvent.upload(screen.getByTestId('evidence-input'), file('x.exe', 'application/x-msdownload'), { applyAccept: false });
    expect(await screen.findByRole('alert')).toHaveTextContent(/not a JPG, PNG or PDF/);
    expect(api.apiUploadInvoiceEvidence).not.toHaveBeenCalled();
  });
});

describe('payment timeline keeps submission and receipt separate', () => {
  const show = (invoice, role) => render(<OrderTermsAndInvoices order={{ id: 'o1', status: 'confirmed' }} role={role} invoices={[invoice]} showActions={false} />);

  it('buyer sees "Seller confirmed receipt" only after confirmation', async () => {
    show(inv('PAYMENT_SUBMITTED', { paymentSubmittedAt: '2026-12-19T10:00:00Z' }), 'buyer');
    expect(screen.getByTestId('payment-timeline')).toHaveTextContent(/Buyer submitted payment on/);
    expect(screen.getByTestId('payment-timeline')).toHaveTextContent(/Waiting for the seller to confirm receipt/);
    expect(screen.queryByText(/Seller confirmed receipt on/)).toBeNull();
  });
  it('shows both lines once paid', async () => {
    show(inv('PAYMENT_CONFIRMED', { paymentSubmittedAt: '2026-12-19T10:00:00Z', paymentConfirmedAt: '2026-12-20T08:30:00Z' }), 'buyer');
    expect(screen.getByTestId('payment-timeline')).toHaveTextContent(/Buyer submitted payment on/);
    expect(screen.getByText(/Seller confirmed receipt on/)).toBeInTheDocument();
  });
});

// Client-side mirror of the proof-of-payment limits (the server re-checks everything, including real file type).
export const EVIDENCE_MAX_FILES = 5;
export const EVIDENCE_MAX_BYTES = 10 * 1024 * 1024;
export const EVIDENCE_ACCEPT = 'image/jpeg,image/png,application/pdf,.jpg,.jpeg,.png,.pdf';
const OK_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];

// Returns an error message, or null when the chosen files can be sent.
export function evidenceFilesError(files, alreadyAttached = 0) {
  const list = Array.from(files || []);
  if (list.length === 0) return null;
  if (list.length > EVIDENCE_MAX_FILES) return `Attach at most ${EVIDENCE_MAX_FILES} files at a time.`;
  if (alreadyAttached + list.length > 10) return 'An invoice can hold at most 10 files.';
  const bad = list.find(f => !OK_TYPES.includes(f.type));
  if (bad) return `"${bad.name}" is not a JPG, PNG or PDF.`;
  const big = list.find(f => f.size > EVIDENCE_MAX_BYTES);
  if (big) return `"${big.name}" is larger than 10 MB.`;
  return null;
}

export const fileSizeLabel = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
export const stamp = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');

// Warehouse invoices are only UNPAID or PAID; a payment the depositor reported is a timestamp.
export const warehousePaymentState = (inv) => (inv.status === 'PAID' ? 'PAYMENT_CONFIRMED' : inv.paymentSubmittedAt ? 'PAYMENT_SUBMITTED' : 'ISSUED');

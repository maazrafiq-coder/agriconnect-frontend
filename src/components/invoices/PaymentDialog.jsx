// "I've paid": reference, note and payment receipts for transport, laboratory and warehouse invoices.
import ConfirmDialog from '../ui/ConfirmDialog';
import T from '../../theme';
import { apiUploadPaymentProof } from '../../lib/api';
import { EVIDENCE_ACCEPT, evidenceFilesError } from '../../lib/paymentEvidence';
import { money } from '../../lib/paymentTerms';

const input = { width: '100%', padding: '9px 12px', border: `1px solid ${T.border}`, borderRadius: 8, fontSize: 13, fontFamily: 'inherit', boxSizing: 'border-box', marginBottom: 8 };
const label = { fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 };

// kind: transport | lab | warehouse; payee: "transporter" etc.; onSubmit({ reference, note }) records the payment
export default function PaymentDialog({ kind, payee, invoiceId, invoiceNumber, amount, onSubmit, onClose }) {
  return (
    <ConfirmDialog
      title="Submit your payment" confirmLabel="Submit payment" confirmingLabel="Submitting…"
      description={`You are telling the ${payee} you paid ${money(amount)} for ${invoiceNumber}. They will check and confirm.`}
      initialState={{ reference: '', note: '', files: [] }}
      renderFields={(state, set) => (
        <>
          <label htmlFor="spay-ref" style={label}>Payment reference *</label>
          <input id="spay-ref" maxLength={200} value={state.reference} onChange={e => set({ reference: e.target.value })} placeholder="Bank transfer / cheque / receipt number" style={input} />
          <label htmlFor="spay-note" style={label}>Note (optional)</label>
          <input id="spay-note" maxLength={500} value={state.note} onChange={e => set({ note: e.target.value })} style={input} />
          <label htmlFor="spay-proof" style={label}>Payment receipt (optional)</label>
          <input id="spay-proof" type="file" multiple accept={EVIDENCE_ACCEPT} onChange={e => set({ files: Array.from(e.target.files || []) })} style={{ fontSize: 13, maxWidth: '100%' }} />
          <div style={{ fontSize: 12, color: T.muted, marginTop: 4 }}>Screenshot, receipt or PDF: JPG, PNG or PDF, up to 5 files of 10 MB. The {payee} can view it.</div>
        </>
      )}
      validate={(state) => (state.reference.trim().length < 3 ? 'Enter the payment reference (at least 3 characters).' : evidenceFilesError(state.files, 0))}
      onConfirm={async ({ state }) => {
        // Submit first so the payment is on record whatever happens to the upload.
        await onSubmit({ reference: state.reference.trim(), note: state.note.trim() || undefined });
        if (!state.files.length) return {};
        try { await apiUploadPaymentProof(kind, invoiceId, state.files); return { attached: true }; }
        catch { return { uploadFailed: true }; }
      }}
      success={(r) => ({
        title: 'Payment submitted',
        message: r?.uploadFailed ? 'Your payment was submitted, but the receipt could not be attached. You can attach it from the invoice.'
          : `The ${payee} has been asked to confirm they received it${r?.attached ? ', and can see your receipt' : ''}.`,
      })}
      onClose={onClose}
    />
  );
}

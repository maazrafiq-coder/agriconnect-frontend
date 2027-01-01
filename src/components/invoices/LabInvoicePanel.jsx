// The laboratory's invoice for one test. Same panel and rules as a transport invoice; the amount is the approved quotation.
import { InvoicePanel } from '../transport/TransportInvoicePanel';
import {
  apiGetLabInvoice, apiLabInvoicesForRequest, apiIssueLabInvoice, apiSubmitLabInvoicePayment,
  apiConfirmLabInvoicePayment, apiRejectLabInvoicePayment, apiVoidLabInvoice, apiReplaceLabInvoice,
} from '../../lib/api';

const LAB = {
  kind: 'lab', payee: 'laboratory', noDueDate: 'Payable on receipt', choosesDueDate: true,
  issuable: ['ASSIGNED', 'SAMPLE_COLLECTED', 'IN_PROGRESS', 'COMPLETED'],
  issueRows: (r) => [{ label: 'Test request', value: r.requestRef }],
  list: (id) => apiLabInvoicesForRequest(id), get: (id) => apiGetLabInvoice(id), issue: (id, body) => apiIssueLabInvoice(id, body),
  submit: (id, body) => apiSubmitLabInvoicePayment(id, body), confirm: (id) => apiConfirmLabInvoicePayment(id),
  reject: (id, reason) => apiRejectLabInvoicePayment(id, reason), void: (id, reason) => apiVoidLabInvoice(id, reason), replace: (id, reason) => apiReplaceLabInvoice(id, reason),
};

// role: 'PROVIDER' (laboratory) | 'REQUESTER'. Hidden until there is something to show.
export default function LabInvoicePanel({ id, requestNumber, status, fee, invoices, role, onChanged }) {
  const st = String(status).toUpperCase();
  if (!invoices?.length && !(LAB.issuable.includes(st) && fee > 0)) return null;
  return (
    <div style={{ marginTop: 10, fontWeight: 400, fontSize: 13 }}>
      <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: 0.4, marginBottom: 4 }}>INVOICE</div>
      <InvoicePanel svc={LAB} role={role} initial={invoices || []} request={{ id, status: st, requestRef: requestNumber, agreedPrice: fee }} onChanged={onChanged} />
    </div>
  );
}

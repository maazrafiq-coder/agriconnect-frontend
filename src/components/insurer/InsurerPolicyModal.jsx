import { useCallback, useEffect, useState } from 'react';
import { apiInsurerAddDocument, apiInsurerIssuePolicy, apiInsurerPolicy, apiInsurerPolicyAction } from '../../lib/api';
import { describeError } from '../../lib/errors';
import { PENDING, day, pkr, todayInput } from '../../lib/insurance';
import { Alert, Btn, ConfirmDialog, ErrorState, LoadingState, Modal } from '../ui';
import T from '../../theme';
import { Cost, CoverText, Docs, DocumentDialog, Facts, FileInput, Grid, Heading, History, Input, NoteDialog, Person, PolicyPayments, PolicyStatus, Records, SubjectFacts, fileProblem, openInsuranceDocument } from '../insurance/shared';

const later = (a, b) => (a > b ? a : b);
export default function InsurerPolicyModal({ id, decider, canSell, onClose }) {
  const [s, setS] = useState({});
  const [dialog, setDialog] = useState(null);
  const load = useCallback(() => apiInsurerPolicy(id).then((p) => setS({ p })).catch((e) => setS({ error: describeError(e).message })), [id]);
  useEffect(() => { load(); }, [load]);
  const { p } = s;
  if (!p) return <Modal title="Policy" onClose={onClose} width={880}>{s.error ? <ErrorState message={s.error} onRetry={load} /> : <LoadingState />}</Modal>;
  const close = () => { setDialog(null); load(); };
  const act = (action, data) => apiInsurerPolicyAction(p.id, action, data);
  const review = ['APPLIED', 'UNDERWRITING'].includes(p.status), pending = PENDING.includes(p.status), live = pending || p.status === 'ACTIVE';
  const payment = p.payments.find((x) => x.status === 'REPORTED' && x.kind !== 'REFUND');
  const paid = !!p.paymentVerifiedAt, noPolicy = p.status === 'AWAITING_POLICY';
  const verified = p.payments.find((x) => x.status === 'VERIFIED' && x.kind !== 'REFUND');
  const start = later(p.coverFrom.slice(0, 10), verified?.paidOn?.slice(0, 10) || '');
  return (
    <Modal title={p.policyNumber ? `Policy ${p.policyNumber}` : `Application ${p.applicationNumber}`} onClose={onClose} width={900}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 14, fontSize: 13 }}><PolicyStatus value={p.status} /><span style={{ color: T.muted }}>{p.terms.productName}</span></div>
      {p.cancelRequestedAt && live && <Alert tone="warn" title="The customer asked to cancel" style={{ marginBottom: 14 }}>{p.cancelRequestNote}</Alert>}
      {p.infoRequest && <Alert tone="info" title="Waiting for the customer to answer" style={{ marginBottom: 14 }}>{p.infoRequest}</Alert>}
      {p.status === 'PAYMENT_DUE' && <Alert tone="info" style={{ marginBottom: 14 }}>Waiting for {pkr(p.total)} by {day(p.paymentDueBy)}.</Alert>}
      {payment && <Alert tone="warn" title={`Did ${pkr(payment.amount)} arrive?`} style={{ marginBottom: 14 }}>Reference {payment.reference}, paid on {day(payment.paidOn)}. Check your own bank account, not only the proof.{decider ? <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}><Btn size="sm" onClick={() => setDialog('received')}>Yes, received</Btn><Btn size="sm" variant="ghost" onClick={() => setDialog('missing')}>Not received</Btn></div> : ' An approver or manager must confirm it.'}</Alert>}
      {['REJECTED', 'CANCELLED'].includes(p.status) && <Alert tone="danger" style={{ marginBottom: 14 }}>{p.statusNote}</Alert>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        {review && decider && canSell && <Btn onClick={() => setDialog('accept')}>Accept application</Btn>}{review && canSell && !p.infoRequest && <Btn variant="ghost" onClick={() => setDialog('ask')}>Ask a question</Btn>}{review && decider && <Btn variant="ghost" onClick={() => setDialog('reject')}>Refuse</Btn>}
        {noPolicy && decider && canSell && <Btn onClick={() => setDialog('issue')}>Issue policy</Btn>}
        {p.policyDocumentId && <Btn variant="ghost" onClick={() => openInsuranceDocument(p.policyDocumentId)}>Download policy</Btn>}
        {live && !review && !payment && decider && <Btn variant="ghost" onClick={() => setDialog('cancel')}>Cancel {p.issuedAt ? 'policy' : 'application'}</Btn>}
      </div>
      {(review || noPolicy) && !decider && <Alert tone="info" style={{ marginBottom: 14 }}>An approver or manager at your company takes the next step.</Alert>}
      <Facts rows={[['Application', p.applicationNumber], ['Request', p.requestNumber], ['Cover', `${day(p.coverFrom)} to ${day(p.coverTo)}`], ['Linked loan', p.loan && p.loan.bank], ['Claims', p.claimCount]]} />
      <Heading>Customer</Heading><Person p={p.applicant} /><Heading>Insured goods</Heading><SubjectFacts x={p} />
      <Heading>Cost</Heading><Cost x={{ ...p, deductible: p.terms.deductible }} structure={p.terms.structure} /><CoverText t={p.terms} />
      <Heading>Payments</Heading><PolicyPayments payments={p.payments} />
      <Heading>Documents</Heading><Docs documents={p.documents} />{live && <Btn size="sm" variant="ghost" style={{ marginTop: 8 }} onClick={() => setDialog('doc')}>Add a document</Btn>}
      <Records r={p.records} /><Heading>Progress</Heading><History events={p.events} />

      {dialog === 'ask' && <NoteDialog title="Ask the customer" label="Your question" confirmLabel="Send question" onConfirm={({ reason }) => act('request-info', { note: reason })} onClose={close} />}
      {dialog === 'reject' && <NoteDialog title="Refuse application" danger label="Reason (the customer sees it)" confirmLabel="Refuse" onConfirm={({ reason }) => act('reject', { note: reason })} onClose={close} />}
      {dialog === 'accept' && <ConfirmDialog title="Accept application" rows={[{ label: 'Customer pays', value: pkr(p.total) }]} consequences={['The customer sees your payment instructions.', 'They are not insured until you issue the policy.']} initialState={{ due: later(p.coverFrom.slice(0, 10), todayInput()) }} renderFields={(x, set) => <Input id="pa-due" label="Pay by" type="date" min={todayInput()} max={p.coverTo.slice(0, 10)} value={x.due} onChange={(v) => set({ due: v })} />} validate={(x) => (!x.due || x.due < todayInput() ? 'Choose today or a later date.' : null)} confirmLabel="Accept" onConfirm={({ state: x }) => act('accept', { paymentDueBy: x.due })} onClose={close} />}
      {dialog === 'received' && <ConfirmDialog title="Confirm payment" rows={[{ label: 'Amount', value: pkr(payment.amount) }, { label: 'Reference', value: payment.reference }]} consequences={['You confirm the money is in your company account.', 'Next, issue the policy.']} confirmLabel="Money received" onConfirm={() => act(`payments/${payment.id}`, { outcome: 'RECEIVED' })} onClose={close} />}
      {dialog === 'missing' && <NoteDialog min={5} title="Payment not received" label="What is wrong? (the customer sees it)" confirmLabel="Tell the customer" onConfirm={({ reason }) => act(`payments/${payment.id}`, { outcome: 'NOT_RECEIVED', note: reason })} onClose={close} />}
      {dialog === 'issue' && <ConfirmDialog title="Issue policy" width={560} description="Upload the policy your company issued. Cover starts from the date you enter." initialState={{ no: '', from: start, to: p.coverTo.slice(0, 10), file: null }}
        renderFields={(x, set) => <><Input id="pi-no" label="Policy number" value={x.no} onChange={(v) => set({ no: v })} maxLength={80} /><Grid><Input id="pi-from" label="Cover starts" type="date" min={start} value={x.from} onChange={(v) => set({ from: v })} /><Input id="pi-to" label="Last day of cover" type="date" min={p.coverTo.slice(0, 10)} value={x.to} onChange={(v) => set({ to: v })} /></Grid><FileInput id="pi-file" label="Policy document" file={x.file} onChange={(v) => set({ file: v })} /></>}
        validate={(x) => (x.no.trim().length < 3 ? 'Enter the policy number.' : !x.from || !x.to || x.to < x.from ? 'Check the cover dates.' : !x.file ? 'Choose the policy document.' : fileProblem(x.file))} confirmLabel="Issue policy" confirmingLabel="Issuing…" onConfirm={({ state: x }) => apiInsurerIssuePolicy(p.id, { policyNumber: x.no.trim(), coverFrom: x.from, coverTo: x.to }, x.file)} onClose={close} />}
      {dialog === 'cancel' && <ConfirmDialog title={p.issuedAt ? 'Cancel policy' : 'Cancel application'} danger cancelLabel="Go back" consequences={[p.issuedAt ? 'Cover ends today.' : 'The application closes.', paid ? 'Return any money first, then record it here.' : 'No payment was confirmed.']} reasonLabel="Reason (the customer sees it)" reasonRequired initialState={{ amount: noPolicy ? String(p.total) : '', ref: '', on: todayInput() }}
        renderFields={(x, set) => paid && <><Input id="pc-am" label={noPolicy ? 'Refund (₨): the full amount' : 'Refund (₨, optional)'} type="number" min="0" step="0.01" value={x.amount} onChange={(v) => set({ amount: v })} />{Number(x.amount) > 0 && <Grid><Input id="pc-ref" label="Refund reference" value={x.ref} onChange={(v) => set({ ref: v })} maxLength={80} /><Input id="pc-on" label="Date sent" type="date" max={todayInput()} value={x.on} onChange={(v) => set({ on: v })} /></Grid>}</>}
        validate={(x, reason) => (reason.length < 5 ? 'Give a reason of at least 5 characters.' : noPolicy && Number(x.amount) !== p.total ? `Return the full ${pkr(p.total)}.` : Number(x.amount) > p.total ? `The refund can be up to ${pkr(p.total)}.` : Number(x.amount) > 0 && (x.ref.trim().length < 3 || !x.on) ? 'Enter the refund reference and date.' : null)}
        confirmLabel={p.issuedAt ? 'Cancel policy' : 'Cancel application'} onConfirm={({ reason, state: x }) => act('cancel', { note: reason, ...(Number(x.amount) > 0 && { refundAmount: Number(x.amount), refundReference: x.ref.trim(), refundedOn: x.on }) })} onClose={close} />}
      {dialog === 'doc' && <DocumentDialog onSave={(label, file) => apiInsurerAddDocument(p.id, label, file)} onClose={close} />}
    </Modal>
  );
}

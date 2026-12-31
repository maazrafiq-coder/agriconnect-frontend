// One application and, once issued, its policy: everything the applicant can see and do.
import { useCallback, useEffect, useState } from 'react';
import { apiAddPolicyDocument, apiGetPolicy, apiInsuranceSubjects, apiPolicyAction, apiReportPremium } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import useRequestId from '../../lib/useRequestId';
import { describeError } from '../../lib/errors';
import { CATEGORY, PENDING, RISK, day, pkr, structureName, todayInput } from '../../lib/insurance';
import { Alert, Btn, ConfirmDialog, DataTable, ErrorState, LoadingState, Modal, RequestFlowModal } from '../ui';
import T from '../../theme';
import { Area, ClaimStatus, Complaint, Cost, CoverText, Docs, DocumentDialog, Facts, FeeStatus, FileInput, Heading, History, Input, NoteDialog, PolicyPayments, PolicyStatus, Select, SubjectFacts, fileProblem, openInsuranceDocument } from './shared';
import ClaimForm from './ClaimForm';

function PayDialog({ p, onClose, onDone }) {
  const { openLogin } = useAuth();
  const [f, setF] = useState({ paidOn: todayInput(), reference: '' });
  const [file, setFile] = useState(null);
  const key = useRequestId(JSON.stringify([p.id, f, file?.name, file?.size]));
  return (
    <RequestFlowModal title="Report your payment" stepLabels={['Details', 'Review', 'Sent']} onClose={onClose} onDone={onDone} onLogin={openLogin}
      form={<>
        <Alert tone="info" title={`Pay ${pkr(p.total)} to ${p.insurer.name}`} style={{ marginBottom: 14 }}><span style={{ whiteSpace: 'pre-wrap' }}>{p.paymentInstructions}</span></Alert>
        <Input id="pp-date" label="Date you paid" type="date" max={todayInput()} value={f.paidOn} onChange={(v) => setF({ ...f, paidOn: v })} /><Input id="pp-ref" label="Bank reference" value={f.reference} onChange={(v) => setF({ ...f, reference: v })} maxLength={80} /><FileInput id="pp-file" label="Proof of payment (optional)" file={file} onChange={setFile} />
      </>}
      validate={() => (!f.paidOn || f.paidOn > todayInput() ? 'Enter the day you paid.' : f.reference.trim().length < 3 ? 'Enter the bank reference.' : fileProblem(file))}
      reviewNotice="Send this only after you have paid. AgriConnect does not collect the money: the insurer checks its own account."
      summaryRows={[{ label: 'Paid to', value: p.insurer.name }, { label: 'Amount', value: pkr(p.total) }, { label: 'Date', value: day(f.paidOn) }, { label: 'Reference', value: f.reference }, { label: 'Proof', value: file?.name || 'None' }]}
      confirmLabel="Send to the insurer" onSubmit={() => apiReportPremium(p.id, { amount: p.total, paidOn: f.paidOn, reference: f.reference.trim() }, file, key())}
      success={() => ({ title: 'Payment reported', reference: p.applicationNumber, message: 'The insurer now checks that the money arrived. You are not insured yet.', status: 'Insurer checking payment' })} />
  );
}

export default function PolicyModal({ id, onClose, onOpenClaim }) {
  const [state, setState] = useState({});
  const [dialog, setDialog] = useState(null);
  const [loans, setLoans] = useState([]);
  const load = useCallback(() => apiGetPolicy(id).then((p) => setState({ p })).catch((e) => setState({ error: describeError(e).message })), [id]);
  useEffect(() => { load(); }, [load]);
  const { p } = state;
  const receipt = p?.category === 'WAREHOUSE' && !p.loan ? p.subject?.receiptNumber : null;
  useEffect(() => { if (receipt) apiInsuranceSubjects('WAREHOUSE').then((r) => setLoans((Array.isArray(r) ? r : []).find((x) => x.receiptNumber === receipt)?.loans || [])).catch(() => {}); }, [receipt]);
  if (!p) return <Modal title="Insurance" onClose={onClose} width={900}>{state.error ? <ErrorState message={state.error} onRetry={load} /> : <LoadingState />}</Modal>;
  const close = () => { setDialog(null); load(); };
  const issued = !!p.issuedAt, active = p.status === 'ACTIVE', pending = PENDING.includes(p.status), early = ['APPLIED', 'UNDERWRITING', 'PAYMENT_DUE'].includes(p.status);
  const canCancel = (pending || active) && !p.cancelRequestedAt;
  return (
    <Modal title={issued ? `Policy ${p.policyNumber}` : `Application ${p.applicationNumber}`} onClose={onClose} width={920}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 14, fontSize: 13 }}><PolicyStatus value={p.status} /><span style={{ color: T.muted }}>{p.insurer.name}: {p.terms.productName}</span></div>
      {pending && <Alert tone="info" style={{ marginBottom: 14 }}>You are not insured yet. Cover starts only when the insurer issues the policy.</Alert>}
      {active && !p.coverStarted && <Alert tone="info" style={{ marginBottom: 14 }}>Your cover starts on {day(p.coverFrom)}.</Alert>}
      {p.infoRequest && <Alert tone="warn" title="The insurer asked" style={{ marginBottom: 14 }}><p style={{ margin: '0 0 8px', whiteSpace: 'pre-wrap' }}>{p.infoRequest}</p><Btn size="sm" onClick={() => setDialog('reply')}>Reply</Btn></Alert>}
      {p.status === 'PAYMENT_DUE' && <Alert tone="warn" title={`Pay ${pkr(p.total)} to ${p.insurer.name} by ${day(p.paymentDueBy)}`} style={{ marginBottom: 14 }}>{p.statusNote && <p style={{ margin: '0 0 8px' }}><strong>Your last payment was not confirmed:</strong> {p.statusNote}</p>}<p style={{ margin: '0 0 8px', whiteSpace: 'pre-wrap' }}>{p.paymentInstructions}</p><Btn size="sm" onClick={() => setDialog('pay')}>I have paid</Btn></Alert>}
      {['REJECTED', 'CANCELLED'].includes(p.status) && <Alert tone="danger" title={p.status === 'REJECTED' ? 'The insurer refused this application' : 'Cancelled'} style={{ marginBottom: 14 }}>{p.statusNote}{p.cancelEffectiveOn && ` Cover ended on ${day(p.cancelEffectiveOn)}. You can still claim for something that happened before then.`}</Alert>}
      {p.cancelRequestedAt && (pending || active) && <Alert tone="info" style={{ marginBottom: 14 }}>You asked the insurer to cancel. {active ? 'You stay insured until it does.' : ''}</Alert>}
      {p.platformFeeStatus === 'DUE' && <Alert tone="info" title={`AgriConnect processing fee: ${pkr(p.platformFee)}`} style={{ marginBottom: 14 }}>{p.platformFeeNote && <p style={{ margin: '0 0 8px' }}>{p.platformFeeNote}</p>}<p style={{ margin: '0 0 8px', whiteSpace: 'pre-wrap' }}>{p.platformFeeInstructions}</p><p style={{ margin: '0 0 8px' }}>This fee does not affect your cover or claims.</p><Btn size="sm" onClick={() => setDialog('fee')}>I have paid the fee</Btn></Alert>}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        {p.policyDocumentId && <Btn onClick={() => openInsuranceDocument(p.policyDocumentId)}>Download policy</Btn>}
        {issued && <Btn variant="secondary" onClick={() => setDialog('claim')}>Make a claim</Btn>}
        {loans.length > 0 && (pending || active) && <Btn variant="ghost" onClick={() => setDialog('loan')}>Link to a loan</Btn>}
        <Btn variant="ghost" onClick={() => setDialog('complain')}>Complain to AgriConnect</Btn>
        {canCancel && <Btn variant="ghost" onClick={() => setDialog('cancel')}>{early ? 'Cancel application' : 'Ask to cancel'}</Btn>}
      </div>
      <Facts rows={[['Insurer', p.insurer.name], ['Insurer phone', p.insurer.contactPhone], ['Type', `${CATEGORY[p.category]}, ${structureName(p.terms.structure)}`], ['Application', p.applicationNumber], ['Cover', `${day(p.coverFrom)} to ${day(p.coverTo)}`], active && ['Days left', p.daysLeft], p.loan && ['Linked loan', `${p.loan.bank}, ${p.loan.loanNumber || p.loan.applicationNumber}`]].filter(Boolean)} />
      <Heading>Insured goods</Heading><SubjectFacts x={p} />
      <Heading>Cost</Heading><Cost x={{ ...p, deductible: p.terms.deductible }} structure={p.terms.structure} platformFee={p.platformFee} />{p.platformFee > 0 && <div style={{ fontSize: 13, marginTop: 6 }}>Processing fee: <FeeStatus value={p.platformFeeStatus} /></div>}
      <CoverText t={p.terms} />
      {p.claims.length > 0 && <><Heading>Claims</Heading><DataTable ariaLabel="Claims on this policy" rows={p.claims} columns={[{ key: 'claimNumber', header: 'Claim' }, { key: 'i', header: 'What happened', render: (c) => `${RISK[c.incidentType] || c.incidentType}, ${day(c.incidentDate)}` }, { key: 's', header: 'Status', render: (c) => <ClaimStatus value={c.status} /> }, { key: 'go', header: 'Actions', hideHeader: true, render: (c) => <Btn size="sm" variant="ghost" onClick={() => onOpenClaim(c.id)} aria-label={`Open claim ${c.claimNumber}`}>Open</Btn> }]} /></>}
      <Heading>Payments</Heading><PolicyPayments payments={p.payments} />
      <Heading>Documents</Heading><Docs documents={p.documents} />{(pending || active) && <Btn size="sm" variant="ghost" style={{ marginTop: 8 }} onClick={() => setDialog('doc')}>Add a document</Btn>}
      {p.complaints.length > 0 && <><Heading>Complaints</Heading>{p.complaints.map((c) => <Complaint key={c.id} c={c} />)}</>}
      <Heading>Progress</Heading><History events={p.events} />

      {dialog === 'pay' && <PayDialog p={p} onClose={close} onDone={close} />}
      {dialog === 'claim' && <ClaimForm policy={p} onClose={close} onDone={(c) => { setDialog(null); load(); if (c) onOpenClaim(c); }} />}
      {dialog === 'reply' && <NoteDialog title="Reply to the insurer" description="Add any documents first, then send your reply." label="Your reply" confirmLabel="Send reply" onConfirm={({ reason }) => apiPolicyAction(p.id, 'respond', { note: reason })} onClose={close} />}
      {dialog === 'doc' && <DocumentDialog onSave={(label, file) => apiAddPolicyDocument(p.id, label, file)} onClose={close} />}
      {dialog === 'cancel' && <NoteDialog title={early ? 'Cancel application' : 'Ask to cancel'} danger label="Reason" confirmLabel={early ? 'Cancel application' : 'Send request'} cancelLabel="Go back" consequences={early ? ['The application closes. Nothing is owed.'] : ['The insurer decides and settles any refund with you.', active ? 'You stay insured until the insurer cancels.' : 'You are not insured until a policy is issued.']} onConfirm={({ reason }) => apiPolicyAction(p.id, 'cancel', { note: reason })} onClose={close} />}
      {dialog === 'fee' && <ConfirmDialog title="Processing fee paid" rows={[{ label: 'Amount', value: pkr(p.platformFee) }, { label: 'Paid to', value: 'AgriConnect' }]} initialState={{ ref: '' }} renderFields={(s, set) => <Input id="pf-ref" label="Bank reference" value={s.ref} onChange={(v) => set({ ref: v })} maxLength={80} />} validate={(s) => (s.ref.trim().length < 3 ? 'Enter the bank reference.' : null)} confirmLabel="Send reference" onConfirm={({ state: s }) => apiPolicyAction(p.id, 'fee', { reference: s.ref.trim() })} onClose={close} />}
      {dialog === 'loan' && <ConfirmDialog title="Link to a loan" consequences={['The bank sees the policy number, dates, insured value and quantity.', 'The bank and you are told if this cover ends or is cancelled.']} initialState={{ id: loans[0].id }} renderFields={(s, set) => <Select id="ll-loan" label="Loan" value={s.id} onChange={(v) => set({ id: v })} options={loans.map((l) => [l.id, `${l.bank}, ${l.applicationNumber}`])} />} confirmLabel="Link" onConfirm={({ state: s }) => apiPolicyAction(p.id, 'loan', { loanApplicationId: s.id })} onClose={close} />}
      {dialog === 'complain' && <ConfirmDialog title="Complain to AgriConnect" description="AgriConnect passes it to the insurer and follows up. It cannot change a claim decision." confirmLabel="Send complaint" initialState={{ subject: '', text: '', claimId: '' }}
        renderFields={(s, set) => <><Input id="co-s" label="Subject" value={s.subject} onChange={(v) => set({ subject: v })} maxLength={150} />{p.claims.length > 0 && <Select id="co-c" label="About a claim (optional)" value={s.claimId} onChange={(v) => set({ claimId: v })} options={[['', 'The policy in general'], ...p.claims.map((c) => [c.id, c.claimNumber])]} />}<Area id="co-t" label="What went wrong?" rows={4} value={s.text} onChange={(v) => set({ text: v })} /></>}
        validate={(s) => (s.subject.trim().length < 5 ? 'Enter a short subject.' : s.text.trim().length < 10 ? 'Describe what went wrong.' : null)} onConfirm={({ state: s }) => apiPolicyAction(p.id, 'complaints', { subject: s.subject.trim(), description: s.text.trim(), ...(s.claimId && { claimId: s.claimId }) })} success={(r) => ({ title: 'Complaint sent', reference: r.complaintNumber })} onClose={close} />}
    </Modal>
  );
}

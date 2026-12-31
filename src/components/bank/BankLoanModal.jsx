import { useCallback, useEffect, useState } from 'react';
import { apiBankDraftSchedule, apiBankLoan, apiBankLoanAction, apiBankPaymentAction, apiBankRecordPayment, apiBankSetInsurance, apiGetLoanDocumentUrl, apiGetLoanStatementUrl } from '../../lib/api';
import { describeError } from '../../lib/errors';
import { useAuth } from '../../context/AuthContext';
import { costWord, day, pkr, todayInput } from '../../lib/loans';
import { Alert, Btn, ConfirmDialog, ErrorState, LoadingState, Modal, RequestFlowModal, SummaryRows } from '../ui';
import { DisputeDialog, ReportPayment } from '../loans/LoanRecordModal';
import { Area, Balances, Disputes, Grid, Heading, Input, Ledger, LoanFacts, LoanStatus, Payments, Schedule, Select, openSigned } from '../loans/shared';

const coverChoice = (loan) => ({ policy: loan.insurancePolicyId || loan.insurancePolicies?.find((p) => p.status === 'ACTIVE')?.id || '', insurance: loan.insurancePolicyId ? '' : loan.insuranceReference || '', until: loan.insurancePolicyId ? '' : loan.insuranceValidUntil?.slice(0, 10) || '' });
const coverProblem = (s, required) => (s.policy ? null : required && !s.insurance.trim() ? 'This loan requires insurance. Choose a policy or enter one your bank checked.' : s.insurance.trim() && !s.until ? 'Enter the last day of the insurance.' : null);
const coverBody = (s) => (s.policy ? { insurancePolicyId: s.policy } : s.insurance.trim() ? { insuranceReference: s.insurance.trim(), insuranceValidUntil: s.until } : {});
const coverText = (loan, s) => { const p = loan.insurancePolicies?.find((x) => x.id === s.policy); return p ? `${p.insurer}, ${p.policyNumber}` : s.insurance.trim() ? `${s.insurance}, until ${day(s.until)}` : 'None'; };
/** A policy the borrower linked through eInsurance, or one the bank checked itself. */
function CoverFields({ loan, s, set, required }) {
  const usable = (loan.insurancePolicies || []).filter((p) => p.status === 'ACTIVE');
  return (
    <>
      {usable.length > 0 && <Select id="dd-pol" label={`Insurance${required ? '' : ' (optional)'}`} value={s.policy} onChange={(v) => set({ policy: v })} options={[...usable.map((p) => [p.id, `${p.insurer}, ${p.policyNumber}, ${pkr(p.sumInsured)}, until ${day(p.coverTo)}`]), ['', required ? 'Another policy' : 'Another policy, or none']]} />}
      {!s.policy && <Grid><Input id="dd-ins" label={`Insurance policy number${required ? '' : ' (optional)'}`} value={s.insurance} onChange={(v) => set({ insurance: v })} maxLength={150} /><Input id="dd-until" label="Last day of the insurance" type="date" min={todayInput()} value={s.until} onChange={(v) => set({ until: v })} /></Grid>}
    </>
  );
}

function DisbursementFlow({ loan, onClose, onDone }) {
  const { openLogin } = useAuth();
  const custom = loan.terms.repaymentType === 'CUSTOM';
  const [f, setF] = useState({ date: loan.disbursementDate?.slice(0, 10) || todayInput(), reference: loan.disbursementReference || '', method: loan.disbursementMethod || 'Bank transfer', ...coverChoice(loan) });
  const [rows, setRows] = useState([]);
  const [draftError, setDraftError] = useState('');
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));
  useEffect(() => {
    if (!f.date) return undefined;
    let stale = false;
    setDraftError('');
    apiBankDraftSchedule(loan.id, f.date).then((r) => !stale && setRows((r || []).map((x) => ({ dueDate: String(x.dueDate).slice(0, 10), principal: String(x.principal), markup: String(x.markup), charges: String(x.charges) })))).catch((e) => !stale && setDraftError(describeError(e).message));
    return () => { stale = true; };
  }, [loan.id, f.date]);
  const cell = (i, k) => (v) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const planned = rows.map((r, i) => ({ number: i + 1, dueDate: r.dueDate, principal: Number(r.principal), markup: Number(r.markup), charges: Number(r.charges || 0) }));
  const total = planned.reduce((s, r) => s + r.principal, 0);
  return (
    <RequestFlowModal title="Record disbursement" width={720} stepLabels={['Details', 'Review', 'Saved']} onClose={onClose} onDone={onDone} onLogin={openLogin}
      form={<>
        <Alert tone="info" style={{ marginBottom: 14 }}>Record this after your bank has sent {pkr(loan.principal)} to the borrower. A second person must confirm it.</Alert>
        <Grid><Input id="dd-date" label="Date sent" type="date" max={todayInput()} value={f.date} onChange={set('date')} /><Input id="dd-method" label="How it was sent" value={f.method} onChange={set('method')} maxLength={60} /><Input id="dd-ref" label="Transfer reference" value={f.reference} onChange={set('reference')} maxLength={100} /></Grid>
        <CoverFields loan={loan} s={f} set={(x) => setF((s) => ({ ...s, ...x }))} required={loan.terms.insuranceRequired} />
        <Heading>Repayment schedule</Heading><p style={{ fontSize: 13, margin: '0 0 10px' }}>{custom ? 'Enter the schedule agreed with the borrower.' : 'Calculated from the agreed terms. Change it only if your bank calculated it differently.'}</p>
        {draftError && <Alert tone="danger">{draftError}</Alert>}
        {rows.map((r, i) => <div key={i} role="group" aria-label={`Repayment ${i + 1}`} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(120px,1fr))', gap: '0 10px' }}><Input id={`dd-d${i}`} label={`${i + 1}. Due`} type="date" value={r.dueDate} onChange={cell(i, 'dueDate')} /><Input id={`dd-p${i}`} label="Principal" type="number" step="0.01" value={r.principal} onChange={cell(i, 'principal')} /><Input id={`dd-m${i}`} label={costWord(loan.structure)} type="number" step="0.01" value={r.markup} onChange={cell(i, 'markup')} /><Input id={`dd-c${i}`} label="Charges" type="number" step="0.01" value={r.charges} onChange={cell(i, 'charges')} /></div>)}
        {custom && <div style={{ display: 'flex', gap: 8 }}><Btn size="sm" variant="ghost" onClick={() => setRows((rs) => [...rs, { dueDate: '', principal: '', markup: '0', charges: '0' }])}>Add repayment</Btn>{rows.length > 1 && <Btn size="sm" variant="ghost" onClick={() => setRows((rs) => rs.slice(0, -1))}>Remove last</Btn>}</div>}
      </>}
      validate={() => (!f.date ? 'Enter the date.' : f.method.trim().length < 2 ? 'Say how the money was sent.' : f.reference.trim().length < 3 ? 'Enter the transfer reference.' : coverProblem(f, loan.terms.insuranceRequired) ? coverProblem(f, loan.terms.insuranceRequired) : !rows.length ? 'Enter the repayment schedule.' : planned.some((r) => !r.dueDate || [r.principal, r.markup, r.charges].some((x) => !(x >= 0))) ? 'Complete every repayment.' : Math.abs(total - loan.principal) > 0.005 ? `The principal adds up to ${pkr(total)}. It must be ${pkr(loan.principal)}.` : null)}
      review={<><SummaryRows rows={[{ label: 'Loan', value: loan.loanNumber }, { label: 'Amount', value: pkr(loan.principal) }, { label: 'Date sent', value: day(f.date) }, { label: 'Method', value: f.method }, { label: 'Reference', value: f.reference }, { label: 'Insurance', value: coverText(loan, f) }]} /><Schedule rows={planned} structure={loan.structure} /></>}
      confirmLabel="Save for confirmation" onSubmit={() => apiBankLoanAction(loan.id, 'disbursement', { date: f.date, reference: f.reference.trim(), method: f.method.trim(), ...coverBody(f), schedule: planned.map(({ number: _n, ...r }) => r) })}
      success={() => ({ title: 'Saved', reference: loan.loanNumber, message: 'Ask another approver or manager to confirm it. The loan starts after that.', status: 'Waiting for confirmation' })} />
  );
}

export default function BankLoanModal({ loanId, decider, canLend, onClose }) {
  const [state, setState] = useState({ loading: true });
  const [dialog, setDialog] = useState(null);
  const load = useCallback(() => apiBankLoan(loanId).then((loan) => setState({ loan })).catch((e) => setState({ error: describeError(e).message })), [loanId]);
  useEffect(() => { load(); }, [load]);
  const { loan } = state;
  if (!loan) return <Modal title="Loan" onClose={onClose} width={860}>{state.error ? <ErrorState message={state.error} onRetry={load} /> : <LoadingState label="Loading…" />}</Modal>;
  const close = () => { setDialog(null); load(); };
  const act = (action, data) => apiBankLoanAction(loan.id, action, data);
  const open = ['ACTIVE', 'DEFAULTED'].includes(loan.status);
  const waiting = ['AWAITING_DISBURSEMENT', 'DISBURSEMENT_PREPARED'].includes(loan.status);
  const prepared = loan.status === 'DISBURSEMENT_PREPARED';
  const held = loan.pledge?.status === 'PLEDGED';
  const clear = open && !(loan.outstanding.total > 0);
  const who = loan.borrower?.profile;
  const money = (id, label, s, set, k = 'amount') => <Input id={id} label={label} type="number" min="0" step="0.01" value={s[k]} onChange={(v) => set({ [k]: v })} />;
  const p = dialog?.payment;
  return (
    <Modal title={`Loan ${loan.loanNumber}`} onClose={onClose} width={920}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 14, fontSize: 13 }}><LoanStatus value={loan.status} /><span>{who?.businessName || who?.fullName}, {loan.productName}</span></div>
      {waiting && !held && <Alert tone="info" style={{ marginBottom: 14 }}>Do not send the money yet. The warehouse must first confirm that it holds the goods for your bank.</Alert>}
      {loan.status === 'AWAITING_DISBURSEMENT' && held && <Alert tone="info" title="Ready to disburse" style={{ marginBottom: 14 }}>The warehouse confirmed the goods. Send the money, then record it here.</Alert>}
      {prepared && <Alert tone="warn" title="Disbursement waiting for confirmation" style={{ marginBottom: 14 }}>{pkr(loan.principal)} sent on {day(loan.disbursementDate)}, reference {loan.disbursementReference}. {loan.preparedByMe ? 'You entered it, so someone else must confirm it.' : ''}</Alert>}
      {loan.settlementPreparedAt && open && <Alert tone="warn" title="Settlement waiting for confirmation" style={{ marginBottom: 14 }}>Reference {loan.settlementReference}. {loan.settlementPreparedByMe ? 'You entered it, so someone else must confirm it.' : ''}</Alert>}
      {loan.status === 'DEFAULTED' && <Alert tone="danger" title="In default" style={{ marginBottom: 14 }}>{loan.defaultReason}</Alert>}
      {loan.insuranceMissing && <Alert tone="warn" title="The required insurance is missing or has ended" style={{ marginBottom: 14 }}>Ask the borrower to renew it, then record the new policy.</Alert>}
      <Balances loan={loan} />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
        {waiting && held && canLend && <Btn variant={prepared ? 'ghost' : 'primary'} onClick={() => setDialog({ kind: 'disburse' })}>{prepared ? 'Change disbursement' : 'Record disbursement'}</Btn>}
        {prepared && decider && canLend && !loan.preparedByMe && <Btn onClick={() => setDialog({ kind: 'confirmDisburse' })}>Confirm disbursement</Btn>}
        {open && !clear && <Btn onClick={() => setDialog({ kind: 'pay' })}>Record payment</Btn>}
        {clear && !loan.settlementPreparedAt && <Btn onClick={() => setDialog({ kind: 'settle' })}>Record final settlement</Btn>}
        {clear && loan.settlementPreparedAt && decider && !loan.settlementPreparedByMe && <Btn onClick={() => setDialog({ kind: 'confirmSettle' })}>Confirm settlement and release goods</Btn>}
        {open && decider && <><Btn variant="ghost" onClick={() => setDialog({ kind: 'charge' })}>Add charge</Btn>{!clear && <Btn variant="ghost" onClick={() => setDialog({ kind: 'waive' })}>Waive amount</Btn>}{loan.status === 'ACTIVE' && !clear && <Btn variant="ghost" onClick={() => setDialog({ kind: 'release' })}>Release part of the goods</Btn>}<Btn variant="ghost" onClick={() => setDialog({ kind: 'default' })}>{loan.status === 'DEFAULTED' ? 'Clear default' : 'Mark in default'}</Btn></>}
        {open && decider && <Btn variant="ghost" onClick={() => setDialog({ kind: 'insurance' })}>Update insurance</Btn>}
        {open && <Btn variant="ghost" onClick={() => setDialog({ kind: 'dispute' })}>Raise a dispute</Btn>}
        {waiting && decider && <Btn variant="ghost" onClick={() => setDialog({ kind: 'cancel' })}>Cancel loan</Btn>}
        {loan.status === 'SETTLED' && <Btn variant="ghost" onClick={() => openSigned(() => apiGetLoanStatementUrl(loan.id))}>Settlement statement (PDF)</Btn>}
      </div>
      <Heading>Loan details</Heading><LoanFacts loan={loan} />
      <Heading>Payments</Heading>
      <Payments payments={loan.payments} openProof={(d) => openSigned(() => apiGetLoanDocumentUrl(loan.applicationId, d.id))} actions={(x) => decider && open && (<>
        {x.status === 'REPORTED' && !x.enteredByMe && <Btn size="sm" onClick={() => setDialog({ kind: 'verify', payment: x })}>Verify</Btn>}{x.status === 'REPORTED' && <Btn size="sm" variant="ghost" onClick={() => setDialog({ kind: 'rejectPay', payment: x })}>Not received</Btn>}{x.status === 'VERIFIED' && <Btn size="sm" variant="ghost" onClick={() => setDialog({ kind: 'reverse', payment: x })}>Reverse</Btn>}</>)} />
      <Heading>Repayment schedule</Heading><Schedule rows={loan.schedule} structure={loan.structure} />
      {loan.entries.length > 0 && <><Heading>Account history</Heading><Ledger entries={loan.entries} structure={loan.structure} /></>}
      {loan.disputes.length > 0 && <><Heading>Disputes</Heading><Disputes disputes={loan.disputes} /></>}

      {dialog?.kind === 'disburse' && <DisbursementFlow loan={loan} onClose={close} onDone={close} />}
      {dialog?.kind === 'pay' && <ReportPayment title="Record a payment" byBank loan={loan} onSave={(d, file, key) => apiBankRecordPayment(loan.id, d, file, key)} onClose={close} />}
      {dialog?.kind === 'insurance' && <ConfirmDialog title="Update insurance" width={600} consequences={['Check that the policy covers the pledged goods.']} initialState={coverChoice(loan)} renderFields={(s, set) => <CoverFields loan={loan} s={s} set={set} required />} validate={(s) => coverProblem(s, true)} confirmLabel="Save insurance" onConfirm={({ state: s }) => apiBankSetInsurance(loan.id, coverBody(s))} onClose={close} />}
      {dialog?.kind === 'dispute' && <DisputeDialog onSave={(d) => act('disputes', d)} onClose={close} />}
      {dialog?.kind === 'confirmDisburse' && <ConfirmDialog title="Confirm disbursement" rows={[{ label: 'Amount', value: pkr(loan.principal) }, { label: 'Date sent', value: day(loan.disbursementDate) }, { label: 'Method', value: loan.disbursementMethod }, { label: 'Reference', value: loan.disbursementReference }, { label: 'Final repayment', value: day(loan.maturityDate) }]} consequences={['You checked your bank records and the money was sent.', 'The loan becomes active and the borrower owes the scheduled amounts.']} confirmLabel="Confirm disbursement" onConfirm={() => act('disbursement/confirm', { preparedAt: loan.disbursementPreparedAt })} success={() => ({ title: 'Loan is active', reference: loan.loanNumber })} onClose={close} />}
      {dialog?.kind === 'verify' && <ConfirmDialog title="Verify payment" rows={[{ label: 'Payment', value: p.paymentNumber }, { label: 'Amount', value: pkr(p.amount) }, { label: 'Paid on', value: day(p.paidOn) }, { label: 'Reference', value: p.reference }]} consequences={['Confirm only if this money is in your bank\'s account.', 'It pays the earliest amounts due first, unless you enter your own split.']} confirmLabel="Payment received" initialState={{ own: '', principal: '0', markup: '0', charges: '0' }}
        renderFields={(s, set) => <><Select id="vp-own" label="How to apply it" value={s.own} onChange={(v) => set({ own: v })} options={[['', 'Earliest amounts due first'], ['yes', 'Enter my own split']]} />{s.own && <Grid min={130}>{money('vp-p', 'Principal', s, set, 'principal')}{money('vp-m', costWord(loan.structure), s, set, 'markup')}{money('vp-c', 'Charges', s, set, 'charges')}</Grid>}</>}
        validate={(s) => (s.own && Math.abs(Number(s.principal) + Number(s.markup) + Number(s.charges) - p.amount) > 0.005 ? `The split must add up to ${pkr(p.amount)}.` : null)}
        onConfirm={({ state: s }) => apiBankPaymentAction(loan.id, p.id, 'verify', s.own ? { split: { principal: Number(s.principal), markup: Number(s.markup), charges: Number(s.charges) } } : {})} success={() => ({ title: 'Payment confirmed', reference: p.paymentNumber, message: 'The balance was updated and the borrower was notified.' })} onClose={close} />}
      {dialog?.kind === 'rejectPay' && <ConfirmDialog title="Payment not received" rows={[{ label: 'Payment', value: p.paymentNumber }, { label: 'Amount', value: pkr(p.amount) }]} consequences={['The balance does not change.', 'The borrower sees your reason.']} reasonLabel="Reason" reasonRequired confirmLabel="Not received" onConfirm={({ reason }) => apiBankPaymentAction(loan.id, p.id, 'reject', { note: reason })} onClose={close} />}
      {dialog?.kind === 'reverse' && <ConfirmDialog title="Reverse payment" danger rows={[{ label: 'Payment', value: p.paymentNumber }, { label: 'Amount', value: pkr(p.amount) }]} consequences={['The amount is owed again.', 'Both the payment and its reversal stay in the history.']} reasonLabel="Reason" reasonRequired confirmLabel="Reverse payment" onConfirm={({ reason }) => apiBankPaymentAction(loan.id, p.id, 'reverse', { note: reason })} onClose={close} />}
      {['charge', 'waive'].includes(dialog?.kind) && <ConfirmDialog title={dialog.kind === 'charge' ? 'Add a charge' : 'Waive an amount'} consequences={[dialog.kind === 'charge' ? 'The borrower owes this amount and sees the reason.' : 'The borrower no longer owes this amount.']} reasonLabel="Reason" reasonRequired confirmLabel={dialog.kind === 'charge' ? 'Add charge' : 'Waive'} initialState={{ amount: '', component: 'MARKUP' }}
        renderFields={(s, set) => <>{dialog.kind === 'waive' && <Select id="wv-c" label="From" value={s.component} onChange={(v) => set({ component: v })} options={[['MARKUP', `${costWord(loan.structure)} (${pkr(loan.outstanding.markup)})`], ['CHARGES', `Charges (${pkr(loan.outstanding.charges)})`], ['PRINCIPAL', `Principal (${pkr(loan.outstanding.principal)})`]]} />}{money('wv-a', 'Amount (₨)', s, set)}</>}
        validate={(s, reason) => (!(Number(s.amount) > 0) ? 'Enter the amount.' : reason.length < 5 ? 'Explain the reason in a few words.' : null)} onConfirm={({ state: s, reason }) => act(dialog.kind === 'charge' ? 'charges' : 'waivers', { amount: Number(s.amount), reason, ...(dialog.kind === 'waive' && { component: s.component }) })} onClose={close} />}
      {dialog?.kind === 'release' && <ConfirmDialog title="Release part of the goods" consequences={['The remaining goods must still cover the outstanding loan.', 'The goods become free after the warehouse confirms.']} rows={[{ label: 'Pledged', value: `${loan.pledge.quantityTons} tons` }, { label: 'Outstanding', value: pkr(loan.outstanding.total) }]} confirmLabel="Send to warehouse" initialState={{ tons: '', note: '' }}
        renderFields={(s, set) => <><Input id="pr-t" label="Tons to release" type="number" step="0.001" value={s.tons} onChange={(v) => set({ tons: v })} /><Area id="pr-n" label="Note (optional)" value={s.note} onChange={(v) => set({ note: v })} /></>} validate={(s) => (Number(s.tons) > 0 ? null : 'Enter the tons to release.')} onConfirm={({ state: s }) => act('partial-release', { quantityTons: Number(s.tons), ...(s.note.trim() && { note: s.note.trim() }) })} onClose={close} />}
      {dialog?.kind === 'default' && <ConfirmDialog title={loan.status === 'DEFAULTED' ? 'Clear default' : 'Mark in default'} consequences={loan.status === 'DEFAULTED' ? ['The loan returns to active.'] : ['The borrower and AgriConnect are notified.', 'The goods stay pledged. AgriConnect does not sell or hand them over.']} reasonLabel="Reason" reasonRequired confirmLabel={loan.status === 'DEFAULTED' ? 'Clear default' : 'Mark in default'} onConfirm={({ reason }) => act(loan.status === 'DEFAULTED' ? 'default/clear' : 'default', { note: reason })} onClose={close} />}
      {dialog?.kind === 'cancel' && <ConfirmDialog title="Cancel loan" danger consequences={['Use this only if no money was sent.', "The borrower's goods are free again."]} reasonLabel="Reason" reasonRequired confirmLabel="Cancel loan" onConfirm={({ reason }) => act('cancel', { note: reason })} onClose={close} />}
      {dialog?.kind === 'settle' && <ConfirmDialog title="Record final settlement" rows={[{ label: 'Outstanding', value: pkr(loan.outstanding.total) }, { label: 'Total paid', value: pkr(loan.totalPaid) }]} consequences={['A second person must confirm before the goods are released.']} confirmLabel="Save for confirmation" initialState={{ ref: '' }} renderFields={(s, set) => <Input id="st-r" label="Your settlement or clearance reference" value={s.ref} onChange={(v) => set({ ref: v })} maxLength={100} />} validate={(s) => (s.ref.trim().length < 3 ? 'Enter the reference.' : null)} onConfirm={({ state: s }) => act('settlement', { reference: s.ref.trim() })} onClose={close} />}
      {dialog?.kind === 'confirmSettle' && <ConfirmDialog title="Confirm settlement" danger rows={[{ label: 'Loan', value: loan.loanNumber }, { label: 'Reference', value: loan.settlementReference }]} consequences={['The loan is closed as fully settled.', 'The warehouse is told to release the goods.', 'A settlement statement is created.']} confirmLabel="Confirm and release" onConfirm={() => act('settlement/confirm')} success={() => ({ title: 'Loan fully settled', reference: loan.loanNumber, message: 'The warehouse was told to release the goods.' })} onClose={close} />}
    </Modal>
  );
}

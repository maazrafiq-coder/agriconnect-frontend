// One application and, once accepted, its loan: everything the borrower can see and do.
import { useCallback, useEffect, useState } from 'react';
import {
  apiAcceptLoanAgreement, apiAddLoanDocument, apiConfirmLoanReceived, apiGetLoan, apiGetLoanApplication, apiGetLoanDocumentUrl, apiGetLoanStatementUrl, apiRaiseLoanDispute, apiReportLoanPayment, apiRespondLoanApplication, apiWithdrawLoanApplication,
} from '../../lib/api';
import { useNavigate } from 'react-router-dom';
import { describeError } from '../../lib/errors';
import useRequestId from '../../lib/useRequestId';
import { useAuth } from '../../context/AuthContext';
import { Alert, Btn, ConfirmDialog, ErrorState, LoadingState, Modal, RequestFlowModal } from '../ui';
import T from '../../theme';
import { costWord, day, pkr, todayInput } from '../../lib/loans';
import { ApplicationStatus, Area, Balances, Check, Disputes, Documents, Facts, FileInput, Grid, Heading, Input, Ledger, LoanFacts, LoanStatus, Payments, Schedule, Timeline, fileProblem, openSigned } from './shared';

export function ReportPayment({ loan, onSave, onClose, title = 'Report a payment', byBank }) {
  const { openLogin } = useAuth();
  const [f, setF] = useState({ amount: loan.nextPayment ? String(loan.nextPayment.amount) : '', paidOn: todayInput(), reference: '', note: '' });
  const [file, setFile] = useState(null);
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));
  const key = useRequestId(JSON.stringify([loan.id, f, file?.name, file?.size]));
  return (
    <RequestFlowModal
      title={title} stepLabels={['Details', 'Review', 'Sent']} onClose={onClose} onLogin={openLogin}
      form={<>
        <Input id="lp-amount" label="Amount paid (₨)" type="number" min="0" step="0.01" value={f.amount} onChange={set('amount')} hint={`Outstanding: ${pkr(loan.outstanding.total)}`} />
        <Grid><Input id="lp-date" label="Date paid" type="date" max={todayInput()} value={f.paidOn} onChange={set('paidOn')} /><Input id="lp-ref" label="Bank or receipt reference" value={f.reference} onChange={set('reference')} maxLength={100} /></Grid>
        <FileInput id="lp-file" label="Proof of payment (optional)" file={file} onChange={setFile} /><Area id="lp-note" label="Note (optional)" value={f.note} onChange={set('note')} />
      </>}
      validate={() => (!(Number(f.amount) > 0) ? 'Enter the amount.' : Number(f.amount) > loan.outstanding.total ? `Only ${pkr(loan.outstanding.total)} is outstanding.` : !f.paidOn ? 'Enter the date.' : f.reference.trim().length < 3 ? 'Enter the payment reference.' : fileProblem(file))}
      reviewNotice={byBank ? 'Another person at your bank must verify this before the balance changes.' : 'This does not send money. It tells the bank about a payment you already made. Your balance changes once the bank confirms it.'}
      summaryRows={[{ label: 'Loan', value: loan.loanNumber }, { label: 'Amount', value: pkr(f.amount) }, { label: 'Paid on', value: day(f.paidOn) }, { label: 'Reference', value: f.reference }, { label: 'Proof', value: file?.name || 'None' }]}
      confirmLabel={byBank ? 'Record payment' : 'Send to the bank'} onSubmit={() => onSave({ amount: Number(f.amount), paidOn: f.paidOn, reference: f.reference.trim(), note: f.note.trim() }, file, key())}
      success={(l) => ({ title: byBank ? 'Payment recorded' : 'Sent to the bank', reference: l?.payments?.find((p) => p.reference === f.reference.trim())?.paymentNumber, message: byBank ? 'Waiting for another person at your bank to verify it.' : 'The bank checks its records and then confirms the payment.', status: 'Waiting for confirmation' })}
    />
  );
}

export function DisputeDialog({ onSave, onClose }) {
  return (
    <ConfirmDialog
      title="Raise a dispute" description="AgriConnect reviews it with you and the bank. It cannot change the loan terms or balance." confirmLabel="Send to AgriConnect" initialState={{ subject: '', description: '' }}
      renderFields={(s, set) => <><Input id="ds-subject" label="Subject" value={s.subject} onChange={(v) => set({ subject: v })} maxLength={120} /><Area id="ds-text" label="What happened" rows={4} value={s.description} onChange={(v) => set({ description: v })} /></>}
      validate={(s) => (s.subject.trim().length < 3 ? 'Enter a subject.' : s.description.trim().length < 10 ? 'Describe what happened.' : null)}
      onConfirm={({ state }) => onSave({ subject: state.subject.trim(), description: state.description.trim() })} success={() => ({ title: 'Dispute sent', message: 'AgriConnect was notified.' })} onClose={onClose}
    />
  );
}

export default function LoanRecordModal({ applicationId, onClose, onContinue }) {
  const navigate = useNavigate();
  const [state, setState] = useState({ loading: true });
  const [dialog, setDialog] = useState(null);
  const load = useCallback(async () => {
    try {
      const app = await apiGetLoanApplication(applicationId);
      setState({ app, loan: app.loan ? await apiGetLoan(app.loan.id) : null });
    } catch (e) { setState({ error: describeError(e).message }); }
  }, [applicationId]);
  useEffect(() => { load(); }, [load]);
  const close = () => { setDialog(null); load(); };
  const { app, loan } = state;

  if (!app) {
    return <Modal title="Loan" onClose={onClose} width={860}>{state.error ? <ErrorState message={state.error} onRetry={load} /> : <LoadingState label="Loading…" />}</Modal>;
  }
  const agreement = [...(app.documents || [])].reverse().find((d) => d.kind === 'AGREEMENT');
  const openDoc = (d) => openSigned(() => apiGetLoanDocumentUrl(app.id, d.id));
  const question = app.status === 'INFO_REQUESTED' && app.events.find((e) => e.type === 'INFO_REQUESTED');
  const open = loan && ['ACTIVE', 'DEFAULTED'].includes(loan.status);
  const canAdd = ['SUBMITTED', 'UNDER_REVIEW', 'INFO_REQUESTED'].includes(app.status);
  const canWithdraw = ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'INFO_REQUESTED', 'APPROVED'].includes(app.status);
  const needsCover = loan && app.approvedTerms?.insuranceRequired && (loan.insuranceMissing || (['AWAITING_DISBURSEMENT', 'DISBURSEMENT_PREPARED'].includes(loan.status) && !loan.insuranceReference && !loan.insurancePolicies?.some((p) => p.status === 'ACTIVE')));
  const release = app.pledge?.releases?.find((r) => r.isFinal);

  return (
    <Modal title={loan ? `Loan ${loan.loanNumber}` : `Application ${app.applicationNumber}`} onClose={onClose} width={900}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', margin: '0 0 14px' }}>
        {loan ? <LoanStatus value={loan.status} /> : <ApplicationStatus value={app.status} />}<span style={{ fontSize: 13, color: T.muted }}>{app.institution.name}: {app.productSnapshot?.name}</span>
      </div>

      {question && <Alert tone="warn" title="The bank asked for more information" style={{ marginBottom: 14 }}><p style={{ margin: '0 0 8px', whiteSpace: 'pre-wrap' }}>{question.note}</p><Btn size="sm" onClick={() => setDialog('respond')}>Reply to the bank</Btn></Alert>}
      {app.status === 'APPROVED' && (
        <Alert tone="info" title={`Approved for ${pkr(app.approvedAmount)}. No money has been sent yet.`} style={{ marginBottom: 14 }}>
          {agreement ? <><p style={{ margin: '0 0 8px' }}>Read the agreement, then accept it before {day(app.approvalValidUntil)}.</p><Btn size="sm" variant="ghost" onClick={() => openDoc(agreement)} style={{ marginRight: 8 }}>Read agreement</Btn><Btn size="sm" onClick={() => setDialog('accept')}>Accept agreement</Btn></> : 'The bank is preparing your agreement. We will notify you when it is ready.'}
        </Alert>
      )}
      {loan?.status === 'AWAITING_DISBURSEMENT' && <Alert tone="info" style={{ marginBottom: 14 }}>{app.pledge?.status === 'HELD' ? 'Waiting for the warehouse to confirm that it holds your goods. The bank sends the money after that.' : 'The warehouse confirmed your goods. The bank can now send the money.'}</Alert>}
      {open && !loan.borrowerConfirmedAt && <Alert tone="info" title="Did the money arrive?" style={{ marginBottom: 14 }}><p style={{ margin: '0 0 8px' }}>The bank recorded sending {pkr(loan.principal)}, reference {loan.disbursementReference}.</p><Btn size="sm" onClick={() => setDialog('received')}>Yes, I received it</Btn> <Btn size="sm" variant="ghost" onClick={() => setDialog('dispute')}>No, raise a dispute</Btn></Alert>}
      {needsCover && <Alert tone="warn" title={loan?.insuranceMissing ? 'Your insurance is missing or has ended' : 'This loan needs insurance'} style={{ marginBottom: 14 }}><p style={{ margin: '0 0 8px' }}>{app.approvedTerms.insuranceTerms || 'The bank requires the goods to be insured.'} Link the policy to this loan so the bank can see it.</p><Btn size="sm" onClick={() => navigate(`/insurance?category=WAREHOUSE&subject=${app.receiptId || app.receipt.id}`)}>Find insurance</Btn></Alert>}
      {loan?.status === 'DEFAULTED' && <Alert tone="danger" title="The bank marked this loan as in default" style={{ marginBottom: 14 }}>{loan.defaultReason}</Alert>}
      {loan?.status === 'SETTLED' && <Alert tone="success" title="Fully settled" style={{ marginBottom: 14 }}><p style={{ margin: '0 0 8px' }}>{release?.status === 'ACKNOWLEDGED' ? 'The warehouse released your goods. You can sell or collect them.' : 'The bank told the warehouse to release your goods. They stay on hold until the warehouse confirms.'}</p><Btn size="sm" onClick={() => openSigned(() => apiGetLoanStatementUrl(loan.id))}>Settlement statement (PDF)</Btn></Alert>}

      {loan ? (
        <>
          <Balances loan={loan} />
          {open && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}><Btn onClick={() => setDialog('pay')} disabled={!(loan.outstanding.total > 0)}>Report a payment</Btn><Btn variant="ghost" onClick={() => setDialog('dispute')}>Raise a dispute</Btn></div>}
          <Heading>Loan details</Heading><LoanFacts loan={loan} />
          <Heading>Repayment schedule</Heading><Schedule rows={loan.schedule} structure={loan.structure} />
          <Heading>Payments</Heading><Payments payments={loan.payments} openProof={openDoc} />
          {loan.entries.length > 0 && <><Heading>Account history</Heading><Ledger entries={loan.entries} structure={loan.structure} /></>}
          {loan.disputes.length > 0 && <><Heading>Disputes</Heading><Disputes disputes={loan.disputes} /></>}
        </>
      ) : (
        <Facts rows={[
          ['Requested', pkr(app.requestedAmount)], ['Approved', app.approvedAmount != null && pkr(app.approvedAmount)], ['Tenure', `${app.approvedTenureMonths || app.requestedTenureMonths} months`], app.approvedTerms && [`${costWord(app.approvedTerms.structure)} rate`, `${app.approvedTerms.annualRatePct}% a year`],
          app.approvedTerms && ['Processing fee', pkr(app.approvedTerms.processingFee)], ['Goods', `${app.collateralTons} tons of ${app.receipt.commodity}`], ['Receipt', app.receipt.receiptNumber], ['Warehouse', app.receipt.warehouse.name], ['Assessed value', pkr(app.assessedValue)], ['Purpose', app.purpose],
        ].filter(Boolean)} />
      )}
      {app.approvedTerms?.conditions && <><Heading>Conditions from the bank</Heading><p style={{ fontSize: 13, whiteSpace: 'pre-wrap', margin: 0 }}>{app.approvedTerms.conditions}</p></>}
      {app.decisionNote && <><Heading>Reason from the bank</Heading><p style={{ fontSize: 13, margin: 0 }}>{app.decisionNote}</p></>}
      <Heading>Documents</Heading>
      <Documents documents={app.documents.filter((d) => d.kind !== 'PAYMENT_PROOF')} open={openDoc} />
      {canAdd && <Btn size="sm" variant="ghost" style={{ marginTop: 8 }} onClick={() => setDialog('document')}>Add a document</Btn>}
      <Heading>Progress</Heading><Timeline events={app.events} />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
        {app.status === 'DRAFT' && <Btn onClick={() => onContinue(app)}>Continue application</Btn>}
        {canWithdraw && <Btn variant="ghost" onClick={() => setDialog('withdraw')}>{app.status === 'DRAFT' ? 'Delete draft' : 'Withdraw application'}</Btn>}
      </div>

      {dialog === 'pay' && <ReportPayment loan={loan} onSave={(d, file, key) => apiReportLoanPayment(loan.id, d, file, key)} onClose={close} />}
      {dialog === 'dispute' && <DisputeDialog onSave={(d) => apiRaiseLoanDispute(loan.id, d)} onClose={close} />}
      {dialog === 'respond' && <ConfirmDialog title="Reply to the bank" description="Add any documents first, then send your reply." reasonLabel="Your reply" reasonRequired confirmLabel="Send reply" onConfirm={({ reason }) => apiRespondLoanApplication(app.id, reason)} onClose={close} />}
      {dialog === 'received' && <ConfirmDialog title="Confirm the money arrived" rows={[{ label: 'Amount', value: pkr(loan.principal) }, { label: 'Reference', value: loan.disbursementReference }]} consequences={['The bank is told that you received the loan.']} confirmLabel="I received it" onConfirm={() => apiConfirmLoanReceived(loan.id)} onClose={close} />}
      {dialog === 'withdraw' && <ConfirmDialog title={app.status === 'DRAFT' ? 'Delete draft' : 'Withdraw application'} danger consequences={app.status === 'DRAFT' ? ['The draft is closed. You can start a new one any time.'] : ['The bank stops reviewing it.', 'Your goods are free again.']} confirmLabel={app.status === 'DRAFT' ? 'Delete draft' : 'Withdraw'} onConfirm={() => apiWithdrawLoanApplication(app.id)} onClose={close} />}
      {dialog === 'document' && <ConfirmDialog title="Add a document" confirmLabel="Upload" confirmingLabel="Uploading…" initialState={{ label: '', file: null }}
        renderFields={(s, set) => <><Input id="ad-label" label="What is this document?" value={s.label} onChange={(v) => set({ label: v })} maxLength={120} /><FileInput id="ad-file" label="File" file={s.file} onChange={(f) => set({ file: f })} /></>}
        validate={(s) => (s.label.trim().length < 2 ? 'Name the document.' : !s.file ? 'Choose a file.' : fileProblem(s.file))} onConfirm={({ state: s }) => apiAddLoanDocument(app.id, s.label.trim(), s.file)} onClose={close} />}
      {dialog === 'accept' && <ConfirmDialog
        title="Accept the loan agreement" confirmLabel="Accept agreement" initialState={{ read: false }}
        rows={[{ label: 'Bank', value: app.institution.name }, { label: 'Amount', value: pkr(app.approvedAmount) }, { label: 'Tenure', value: `${app.approvedTenureMonths} months` }, { label: `${costWord(app.approvedTerms.structure)} rate`, value: `${app.approvedTerms.annualRatePct}% a year` }, { label: 'Processing fee', value: pkr(app.approvedTerms.processingFee) }, ...app.approvedTerms.otherCharges.map((c) => ({ label: c.label, value: pkr(c.amount) })), { label: 'Agreement', value: agreement?.fileName }]}
        consequences={['You agree to repay the bank on these terms.', 'Your goods stay pledged until the bank releases them.', 'After this, only the bank can cancel.']}
        renderFields={(s, set) => <Check checked={s.read} onChange={(v) => set({ read: v })} label="I have read and accept the loan agreement." />} confirmDisabled={(s) => !s.read}
        onConfirm={() => apiAcceptLoanAgreement(app.id, agreement.id)} success={(r) => ({ title: 'Agreement accepted', reference: r.loan?.loanNumber, message: 'The warehouse confirms your goods next. Then the bank sends the money.' })} onClose={close} />}
    </Modal>
  );
}

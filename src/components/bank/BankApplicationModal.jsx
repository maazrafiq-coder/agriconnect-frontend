import { useCallback, useEffect, useState } from 'react';
import { apiBankAddDocument, apiBankApplication, apiBankApplicationAction, apiBankApplicationKyc, apiBankKycDocumentUrl, apiGetLoanDocumentUrl } from '../../lib/api';
import { describeError } from '../../lib/errors';
import { costWord, day, pkr, qualityRows, todayInput } from '../../lib/loans';
import { Alert, Btn, ConfirmDialog, ErrorState, LoadingState, Modal } from '../ui';
import { ApplicationStatus, Area, Documents, Facts, FileInput, Grid, Heading, Input, Select, Timeline, fileProblem, openSigned } from '../loans/shared';

const inDays = (d) => new Date(Date.now() + 5 * 3600000 + d * 86400000).toISOString().slice(0, 10);

export default function BankApplicationModal({ applicationId, decider, canLend, onClose, onOpenLoan }) {
  const [state, setState] = useState({ loading: true });
  const [dialog, setDialog] = useState(null);
  const [kyc, setKyc] = useState(null);
  const load = useCallback(() => apiBankApplication(applicationId).then((app) => setState({ app })).catch((e) => setState({ error: describeError(e).message })), [applicationId]);
  useEffect(() => { load(); }, [load]);
  const { app } = state;
  if (!app) return <Modal title="Application" onClose={onClose} width={860}>{state.error ? <ErrorState message={state.error} onRetry={load} /> : <LoadingState label="Loading…" />}</Modal>;
  const close = () => { setDialog(null); load(); };
  const act = (action) => (data) => apiBankApplicationAction(app.id, action, data);
  const p = app.productSnapshot;
  const reviewing = ['SUBMITTED', 'UNDER_REVIEW'].includes(app.status);
  const hasAgreement = app.documents.some((d) => d.kind === 'AGREEMENT');
  const who = app.borrower?.profile;
  return (
    <Modal title={`Application ${app.applicationNumber}`} onClose={onClose} width={900}>
      <div style={{ marginBottom: 14 }}><ApplicationStatus value={app.status} /></div>
      {app.warnings?.length > 0 && <Alert tone="warn" title="Check before you decide" style={{ marginBottom: 14 }}><ul style={{ margin: 0, paddingLeft: 18 }}>{app.warnings.map((w) => <li key={w}>{w}</li>)}</ul></Alert>}
      {app.status === 'APPROVED' && !hasAgreement && <Alert tone="info" title="Upload the loan agreement" style={{ marginBottom: 14 }}><Btn size="sm" onClick={() => setDialog('agreement')}>Upload agreement</Btn></Alert>}
      {app.status === 'APPROVED' && hasAgreement && <Alert tone="info" style={{ marginBottom: 14 }}>Waiting for the borrower to accept the agreement by {day(app.approvalValidUntil)}.</Alert>}
      {app.loan && <Alert tone="success" title={`Loan ${app.loan.loanNumber}`} style={{ marginBottom: 14 }}><Btn size="sm" onClick={() => onOpenLoan(app)}>Open loan</Btn></Alert>}
      <Facts rows={[['Borrower', who?.businessName || who?.fullName], ['Account', app.borrower?.role === 'FARMER' ? 'Farmer' : 'Trader'], ['Location', [who?.city, who?.province].filter(Boolean).join(', ')], ['Product', p?.name], ['Requested', pkr(app.requestedAmount)], ['Tenure', `${app.requestedTenureMonths} months`], ['Purpose', app.purpose], ['Submitted', day(app.submittedAt)], app.approvedAmount != null ? ['Approved', pkr(app.approvedAmount)] : null, app.approvedTerms ? [`${costWord(app.approvedTerms.structure)} rate`, `${app.approvedTerms.annualRatePct}% a year`] : null]} />
      <Heading>Goods</Heading>
      <Facts rows={[['Commodity', [app.receipt.commodity, app.receipt.variety].filter(Boolean).join(', ')], ['Quantity on hold', `${app.collateralTons} tons`], ['Receipt', app.receipt.receiptNumber], ['EWR number', app.receipt.externalEwrNumber || 'Not recorded'], ['Warehouse', `${app.receipt.warehouse.name}, ${app.receipt.warehouse.city}`], ['Warehouse checks', [app.receipt.warehouse.isVerified ? 'Verified' : 'Not verified', app.receipt.warehouse.accreditationNumber && `accreditation ${app.receipt.warehouse.accreditationNumber}`].filter(Boolean).join(', ')], ['Stored since', day(app.receipt.entryDate)], ['Storage ends', day(app.receipt.expiryDate)],
        ['AgriConnect price', `${pkr(app.assessedPricePerTon)} a ton`], ['Assessed value', pkr(app.assessedValue)], [`Most at ${p?.financingPct}%`, pkr(app.eligibleAmount)], ...qualityRows(app.receipt.qualityMetrics)]} />
      <Heading>Identity</Heading>
      {kyc ? (
        <><Facts rows={[['Name', kyc.profile?.fullName], ['CNIC', kyc.profile?.cnicNumber], ['Phone', kyc.phoneNumber], ['Email', kyc.email], ['Date of birth', kyc.profile?.dateOfBirth && day(kyc.profile.dateOfBirth)], ['Address', kyc.profile?.address], ['Business', kyc.profile?.businessName], ['NTN', kyc.profile?.ntnNumber], ['Farm size', kyc.profile?.farmSizeAcres && `${kyc.profile.farmSizeAcres} acres`], ['Farm location', kyc.profile?.farmLocation], ['Verified by AgriConnect', kyc.kycApprovedAt && day(kyc.kycApprovedAt)]]} />
          <Documents documents={kyc.kycDocuments.map((d) => ({ ...d, label: d.docType.replace(/_/g, ' '), fileName: day(d.createdAt) }))} open={(d) => openSigned(() => apiBankKycDocumentUrl(app.id, d.id))} /></>
      ) : <Btn size="sm" variant="ghost" onClick={() => setDialog('kyc')}>Show identity details</Btn>}
      <Heading>Documents</Heading>
      <Documents documents={app.documents.filter((d) => d.kind !== 'PAYMENT_PROOF')} open={(d) => openSigned(() => apiGetLoanDocumentUrl(app.id, d.id))} />
      {!['REJECTED', 'WITHDRAWN', 'EXPIRED', 'CANCELLED'].includes(app.status) && <Btn size="sm" variant="ghost" style={{ marginTop: 8 }} onClick={() => setDialog('document')}>Add a document</Btn>}
      <Heading>Progress</Heading><Timeline events={app.events} />
      {reviewing && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
          {app.status === 'SUBMITTED' && <Btn variant="secondary" onClick={() => setDialog('review')}>Start review</Btn>}{decider && canLend && <Btn onClick={() => setDialog('approve')}>Approve</Btn>}
          <Btn variant="ghost" onClick={() => setDialog('info')}>Ask for information</Btn>{decider && <Btn variant="danger" onClick={() => setDialog('reject')}>Do not approve</Btn>}
        </div>
      )}
      {reviewing && !decider && <p style={{ fontSize: 13, margin: '10px 0 0' }}>An approver or manager makes the decision.</p>}

      {dialog === 'review' && <ConfirmDialog title="Start review" consequences={['The borrower is told that you are reviewing the application.']} confirmLabel="Start review" onConfirm={() => act('review')()} onClose={close} />}
      {dialog === 'kyc' && <ConfirmDialog title="Show identity details" consequences={['The borrower agreed to share these with your bank for this application.', 'Each time they are opened, it is recorded.']} confirmLabel="Show details" onConfirm={async () => setKyc(await apiBankApplicationKyc(app.id))} onClose={close} />}
      {dialog === 'info' && <ConfirmDialog title="Ask for information" reasonLabel="What do you need?" reasonRequired confirmLabel="Send to borrower" onConfirm={({ reason }) => act('request-info')({ note: reason })} onClose={close} />}
      {dialog === 'reject' && <ConfirmDialog title="Do not approve" danger consequences={['The application is closed.', "The borrower's goods are free again."]} reasonLabel="Reason (the borrower sees it)" reasonRequired confirmLabel="Do not approve" onConfirm={({ reason }) => act('reject')({ note: reason })} onClose={close} />}
      {dialog === 'approve' && <ConfirmDialog title="Approve application" width={600} confirmLabel="Approve" consequences={['The borrower sees these terms. No money is recorded as sent.', 'Next, upload the loan agreement.']} rows={[{ label: 'Requested', value: pkr(app.requestedAmount) }, { label: 'Most at the assessed value', value: pkr(app.eligibleAmount) }]}
        initialState={{ amount: String(Math.min(app.requestedAmount, app.eligibleAmount)), months: String(app.requestedTenureMonths), rate: String(p.annualRatePct), fee: '', price: '', until: inDays(14), conditions: '' }}
        renderFields={(s, set) => <><Grid><Input id="ba-amount" label="Approved amount (₨)" type="number" value={s.amount} onChange={(v) => set({ amount: v })} /><Input id="ba-months" label="Tenure (months)" type="number" value={s.months} onChange={(v) => set({ months: v })} /><Input id="ba-rate" label={`${costWord(p.structure)} rate (% a year)`} type="number" step="any" value={s.rate} onChange={(v) => set({ rate: v })} />
          <Input id="ba-fee" label="Processing fee (₨)" type="number" value={s.fee} onChange={(v) => set({ fee: v })} hint={`Published: ${[Number(p.processingFeePct) > 0 && `${p.processingFeePct}%`, Number(p.processingFeeFixed) > 0 && pkr(p.processingFeeFixed)].filter(Boolean).join(' + ') || 'none'}. Enter 0 for none.`} /><Input id="ba-price" label="Your price per ton (₨, optional)" type="number" value={s.price} onChange={(v) => set({ price: v })} hint={`AgriConnect price: ${pkr(app.assessedPricePerTon)}`} /><Input id="ba-until" label="Offer valid until" type="date" min={todayInput()} value={s.until} onChange={(v) => set({ until: v })} /></Grid><Area id="ba-cond" label="Conditions (optional)" value={s.conditions} onChange={(v) => set({ conditions: v })} /></>}
        validate={(s) => (!(Number(s.amount) > 0) ? 'Enter the approved amount.' : !(Number(s.months) >= 1) ? 'Enter the tenure.' : s.rate === '' ? 'Enter the rate.' : s.fee === '' ? 'Enter the processing fee, or 0.' : !s.until ? 'Enter how long the offer is valid.' : null)}
        onConfirm={({ state: s }) => act('approve')({ approvedAmount: Number(s.amount), approvedTenureMonths: Number(s.months), annualRatePct: Number(s.rate), processingFee: Number(s.fee), validUntil: s.until, ...(s.price && { bankPricePerTon: Number(s.price) }), ...(s.conditions.trim() && { conditions: s.conditions.trim() }) })} success={() => ({ title: 'Approved', message: 'Upload the loan agreement so the borrower can accept it.' })} onClose={close} />}
      {['document', 'agreement'].includes(dialog) && <ConfirmDialog title={dialog === 'agreement' ? 'Upload loan agreement' : 'Add a document'} confirmLabel="Upload" confirmingLabel="Uploading…" consequences={['The borrower can read it.']} initialState={{ kind: dialog === 'agreement' ? 'AGREEMENT' : 'SANCTION_LETTER', label: dialog === 'agreement' ? 'Loan agreement' : 'Sanction letter', file: null }}
        renderFields={(s, set) => <><Select id="bd-kind" label="Type" value={s.kind} onChange={(v) => set({ kind: v })} options={[...(app.status === 'APPROVED' ? [['AGREEMENT', 'Loan agreement']] : []), ['SANCTION_LETTER', 'Sanction letter'], ['OTHER', 'Other']]} /><Input id="bd-label" label="Name" value={s.label} onChange={(v) => set({ label: v })} maxLength={120} /><FileInput id="bd-file" label="File" file={s.file} onChange={(f) => set({ file: f })} /></>}
        validate={(s) => (s.label.trim().length < 2 ? 'Name the document.' : !s.file ? 'Choose a file.' : fileProblem(s.file))} onConfirm={({ state: s }) => apiBankAddDocument(app.id, { kind: s.kind, label: s.label.trim() }, s.file)} onClose={close} />}
    </Modal>
  );
}

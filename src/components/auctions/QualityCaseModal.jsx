// A quality case, for the buyer, the seller and AgriConnect. Actions depend on who is looking.
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiAddCaseEvidence, apiAdminDecideCase, apiGetCaseEvidence, apiGetQualityCase, apiProposeReduction, apiRespondCase, apiWithdrawCase } from '../../lib/api';
import { describeError } from '../../lib/errors';
import { CASE_STATUS, DECISIONS, moment, pkr, toleranceLabel, withUnit } from '../../lib/auctions';
import { Alert, Badge, Btn, ConfirmDialog, DataTable, ErrorState, LoadingState, Modal } from '../ui';
import { Documents } from '../loans/shared';
import { Check, Events, Facts, FileInput, Heading, Input, Select, Status, fileProblem, openSigned } from './shared';
import InspectionModal from './InspectionModal';

const RESULT = { WITHIN: ['Within limits', 'green'], BEYOND: ['Beyond limits', 'red'], NOT_MEASURED: ['Not measured', 'gray'] };
const FAILED = ['REQUESTED', 'CANCELLED', 'LAB_REJECTED', 'SELLER_REJECTED', 'QUOTE_REJECTED', 'QUOTE_EXPIRED'];
const Comparison = ({ title, data, tolerances }) => (
  <>
    <Heading>{title}</Heading>
    <DataTable ariaLabel={title} rowKey={(r) => r.metricId} rows={data.rows} columns={[
      { key: 'name', header: 'Measurement' }, { key: 'certified', header: 'Certificate', render: (r) => (r.certified != null ? withUnit(r.certified, r.unit) : '—') }, { key: 'found', header: data.labName || 'Inspection', render: (r) => <strong>{r.found != null ? withUnit(r.found, r.unit) : '—'}</strong> },
      { key: 'limit', header: 'Accepted difference', render: (r) => { const t = tolerances.find((x) => x.metricId === r.metricId); return t ? toleranceLabel(t) : '—'; } }, { key: 'status', header: 'Result', render: (r) => <Status map={RESULT} value={r.status} /> },
    ]} />
  </>
);

export default function QualityCaseModal({ id, onClose }) {
  const navigate = useNavigate();
  const [c, setC] = useState(null);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(null);
  const [file, setFile] = useState(null);
  const load = useCallback(() => apiGetQualityCase(id).then((r) => { setC(r); setError(''); }).catch((e) => setError(describeError(e).message)), [id]);
  useEffect(() => { load(); }, [load]);
  const close = () => { setDialog(null); setFile(null); };
  const open = c && !['WITHIN_TOLERANCE', 'RESOLVED', 'CANCELLED'].includes(c.status);
  const found = c && ['DISCREPANCY', 'VERIFICATION', 'UNDER_REVIEW'].includes(c.status);
  const admin = c?.side === 'ADMIN', seller = c?.side === 'SELLER', buyer = c?.side === 'BUYER';
  const test = c && (c.status === 'VERIFICATION' ? c.verification : c.inspection);
  const beyond = c && (c.verificationBeyond ?? c.beyondTolerance);
  const agreed = c?.adjustment?.buyerAgreed && c.adjustment.sellerAgreed;
  return (
    <Modal title={c ? `Quality case ${c.caseNumber}` : 'Quality case'} onClose={onClose} width={760}>
      {error && <ErrorState message={error} onRetry={load} />}{!c && !error && <LoadingState label="Loading case…" />}
      {c && (
        <>
          <Facts rows={[['Status', <Status key="s" map={CASE_STATUS} value={c.status} />], ['Award', c.award.awardNumber], ['Goods', c.award.title], ['Value', pkr(c.award.amount)], ['Buyer', c.buyer], ['Seller', c.seller], ['Inspection by', c.inspection?.lab], ['Second test by', c.verification?.lab], ['Seller answers by', c.status === 'DISCREPANCY' && c.respondBy ? moment(c.respondBy) : undefined]]} />
          {c.decision && <Alert tone={c.decision === 'VOID' ? 'danger' : 'success'} title={DECISIONS[c.decision]} style={{ marginTop: 14 }}>{c.decision === 'ADJUST' && c.adjustment ? `Reduction: ${pkr(c.adjustment.amount)}. ` : ''}{c.decisionNote}</Alert>}
          {open && <Alert tone="info" style={{ marginTop: 14 }}>The order cannot be completed while this case is open. The award stays in force until AgriConnect decides.</Alert>}
          {test?.mine && FAILED.includes(test.status) && open && !(found && c.status !== 'VERIFICATION') && test.status !== 'REQUESTED' && <Alert tone="warn" style={{ marginTop: 14 }}>The laboratory is not doing this test. Choose another one.</Alert>}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
            {test?.mine && ['INSPECTION', 'VERIFICATION'].includes(c.status) && <Btn onClick={() => navigate(`/buyer?tab=testing&type=testing&id=${test.id}`)}>Open test request</Btn>}
            {test?.mine && ['INSPECTION', 'VERIFICATION'].includes(c.status) && FAILED.includes(test.status) && <Btn variant="ghost" onClick={() => setDialog('lab')}>Choose another laboratory</Btn>}
            {seller && found && !c.sellerRespondedAt && <Btn onClick={() => setDialog('respond')}>Answer the finding</Btn>}
            {!admin && ['DISCREPANCY', 'UNDER_REVIEW'].includes(c.status) && !c.verification && <Btn variant="secondary" onClick={() => setDialog('verification')}>Order a second test</Btn>}
            {!admin && found && <Btn variant="ghost" onClick={() => setDialog('reduce')}>{c.adjustment ? 'Answer price reduction' : 'Propose a price reduction'}</Btn>}
            {open && <Btn variant="ghost" onClick={() => setDialog('evidence')}>Add evidence</Btn>}
            {buyer && open && <Btn variant="ghost" onClick={() => setDialog('withdraw')}>Withdraw case</Btn>}
            {admin && ['DISCREPANCY', 'UNDER_REVIEW'].includes(c.status) && <Btn onClick={() => setDialog('decide')}>Decide</Btn>}
          </div>
          {c.comparison && <Comparison title="Inspection against the certificate" data={c.comparison} tolerances={c.tolerances} />}
          {c.verificationComparison && <Comparison title="Second test against the certificate" data={c.verificationComparison} tolerances={c.tolerances} />}
          {c.sellerResponse && <><Heading>Seller’s answer</Heading><p style={{ fontSize: 13, whiteSpace: 'pre-wrap', margin: 0 }}>{c.sellerResponse}</p></>}
          {c.adjustment && <><Heading>Price reduction</Heading><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', fontSize: 14 }}><strong>{pkr(c.adjustment.amount)}</strong><Badge label={c.adjustment.buyerAgreed ? 'Buyer agrees' : 'Waiting for buyer'} type={c.adjustment.buyerAgreed ? 'green' : 'gold'} /><Badge label={c.adjustment.sellerAgreed ? 'Seller agrees' : 'Waiting for seller'} type={c.adjustment.sellerAgreed ? 'green' : 'gold'} /></div></>}
          <Heading>Evidence</Heading><Documents documents={c.evidence} open={(e) => openSigned(() => apiGetCaseEvidence(c.id, e.id))} emptyText="No files added." />
          <Heading>Record</Heading><Events events={c.events} />
        </>
      )}
      {['lab', 'verification'].includes(dialog) && <InspectionModal awardId={c.award.id} caseId={c.id} kind={dialog} onClose={() => { close(); load(); }} />}
      {dialog === 'respond' && <ConfirmDialog title="Answer the finding" description="The buyer and AgriConnect see your answer. You can also add evidence or order a second test." reasonLabel="Your answer" reasonRequired validate={(_, r) => (r.length < 5 ? 'Write at least 5 characters.' : null)} confirmLabel="Send answer" onConfirm={async ({ reason }) => setC(await apiRespondCase(c.id, reason))} onClose={close} />}
      {dialog === 'reduce' && <ConfirmDialog title="Price reduction" description="Enter the amount you agree to. When both sides enter the same amount, AgriConnect confirms it." rows={c.adjustment ? [{ label: 'Proposed now', value: pkr(c.adjustment.amount) }] : undefined} initialState={{ amount: c.adjustment ? String(c.adjustment.amount) : '' }} renderFields={(s, set) => <Input id="qc-amt" label="Reduction from the total (₨)" type="number" min="0" step="0.01" value={s.amount} onChange={(amount) => set({ amount })} />} validate={(s) => (Number(s.amount) > 0 && Number(s.amount) < c.award.amount ? null : 'Enter an amount below the award value.')} confirmLabel="Agree to this amount" onConfirm={async ({ state: s }) => setC(await apiProposeReduction(c.id, Number(s.amount)))} onClose={close} />}
      {dialog === 'evidence' && <ConfirmDialog title="Add evidence" description="Files cannot be removed later. The other side and AgriConnect can open them." initialState={{ label: '' }} renderFields={(s, set) => <><Input id="qc-label" label="What it shows" value={s.label} onChange={(label) => set({ label })} maxLength={120} /><FileInput id="qc-file" label="Photo or document" file={file} onChange={setFile} /></>} validate={(s) => (s.label.trim().length < 2 ? 'Describe the file.' : !file ? 'Choose a file.' : fileProblem(file))} confirmLabel="Add file" onConfirm={async ({ state: s }) => setC(await apiAddCaseEvidence(c.id, s.label.trim(), file))} onClose={close} />}
      {dialog === 'withdraw' && <ConfirmDialog title="Withdraw case" danger consequences={['The goods count as accepted, and the order can be completed.', 'You may still pay the laboratory for work it has done.']} confirmLabel="Withdraw case" cancelLabel="Keep case" onConfirm={async () => setC(await apiWithdrawCase(c.id))} onClose={close} />}
      {dialog === 'decide' && (
        <ConfirmDialog
          title="Decide the case" width={560} rows={[{ label: 'Latest laboratory result', value: beyond ? 'Beyond the agreed limits' : 'Within the agreed limits' }, { label: 'Agreed reduction', value: agreed ? pkr(c.adjustment.amount) : 'None' }]} initialState={{ decision: '', forfeit: false }}
          renderFields={(s, set) => <><Select id="qc-dec" label="Decision" value={s.decision} onChange={(decision) => set({ decision })} options={[['', 'Choose'], ['ACCEPT', 'Goods accepted as delivered'], ...(agreed ? [['ADJUST', `Confirm the agreed reduction of ${pkr(c.adjustment.amount)}`]] : []), ...(beyond ? [['VOID', 'Cancel the award, seller at fault']] : [])]} />{s.decision === 'VOID' && <><Alert tone="warn" style={{ marginBottom: 10 }}>The order is cancelled. The parties arrange the return of the goods and any payment themselves.</Alert><Check checked={s.forfeit} onChange={(forfeit) => set({ forfeit })} label="The seller’s deposit, if there is one, is forfeited under the published rules." /></>}</>}
          reasonLabel="Reason, shown to both sides" reasonRequired validate={(s, r) => (!s.decision ? 'Choose a decision.' : r.length < 10 ? 'Give a reason of at least 10 characters.' : null)} confirmLabel="Save decision"
          onConfirm={async ({ state: s, reason }) => { await apiAdminDecideCase(c.id, { decision: s.decision, note: reason, ...(s.decision === 'VOID' && { forfeitDeposit: s.forfeit }) }); await load(); }} onClose={close}
        />
      )}
    </Modal>
  );
}

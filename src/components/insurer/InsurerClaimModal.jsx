import { useCallback, useEffect, useState } from 'react';
import { apiInsurerAssessClaim, apiInsurerClaim, apiInsurerClaimAction } from '../../lib/api';
import { describeError } from '../../lib/errors';
import { RISK, day, pkr, todayInput } from '../../lib/insurance';
import { Alert, Btn, ConfirmDialog, DataTable, ErrorState, LoadingState, Modal } from '../ui';
import { Area, ClaimFacts, ClaimStatus, CoverText, Docs, FileInput, Grid, Heading, History, Input, NoteDialog, Person, Records, Select, Text, fileProblem } from '../insurance/shared';

export default function InsurerClaimModal({ id, decider, onClose }) {
  const [s, setS] = useState({});
  const [dialog, setDialog] = useState(null);
  const load = useCallback(() => apiInsurerClaim(id).then((c) => setS({ c })).catch((e) => setS({ error: describeError(e).message })), [id]);
  useEffect(() => { load(); }, [load]);
  const { c } = s;
  if (!c) return <Modal title="Claim" onClose={onClose} width={880}>{s.error ? <ErrorState message={s.error} onRetry={load} /> : <LoadingState />}</Modal>;
  const close = () => { setDialog(null); load(); };
  const act = (action, data) => apiInsurerClaimAction(c.id, action, data);
  const at = (...x) => x.includes(c.status);
  const assessed = c.assessedLoss != null, approved = at('APPROVED', 'PARTIALLY_APPROVED');
  const canApprove = decider && at('ASSESSMENT') && assessed && !c.assessedByMe;
  return (
    <Modal title={`Claim ${c.claimNumber}`} onClose={onClose} width={900}>
      <div style={{ marginBottom: 14 }}><ClaimStatus value={c.status} /></div>
      {c.lateNotice && <Alert tone="warn" style={{ marginBottom: 14 }}>Reported later than the policy allows.</Alert>}
      {!c.riskListed && <Alert tone="warn" style={{ marginBottom: 14 }}>{RISK[c.incidentType] || c.incidentType} is not one of the listed risks on this policy. Read the policy wording.</Alert>}
      {c.status === 'INFO_REQUESTED' && <Alert tone="info" title="Waiting for the customer to answer" style={{ marginBottom: 14 }}>{c.statusNote}</Alert>}
      {at('ASSESSMENT') && assessed && c.assessedByMe && <Alert tone="info" style={{ marginBottom: 14 }}>You assessed this claim, so another approver or manager must approve it.</Alert>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        {at('SUBMITTED') && <Btn onClick={() => setDialog('review')}>Start review</Btn>}{at('UNDER_REVIEW') && <Btn onClick={() => setDialog('inspect')}>Arrange assessment</Btn>}{at('ASSESSMENT') && <Btn variant={assessed ? 'ghost' : 'primary'} onClick={() => setDialog('assess')}>{assessed ? 'Change assessment' : 'Record assessment'}</Btn>}
        {canApprove && <Btn onClick={() => setDialog('approve')}>Approve</Btn>}{decider && at('UNDER_REVIEW', 'ASSESSMENT') && <Btn variant="ghost" onClick={() => setDialog('refuse')}>Refuse</Btn>}{at('SUBMITTED', 'UNDER_REVIEW', 'ASSESSMENT') && <Btn variant="ghost" onClick={() => setDialog('ask')}>Ask a question</Btn>}
        {decider && approved && <Btn onClick={() => setDialog('settle')}>Record payment</Btn>}{decider && (approved || at('REJECTED')) && <Btn variant="ghost" onClick={() => setDialog('reopen')}>Reopen</Btn>}
      </div>
      <ClaimFacts c={c} /><Text title="What the customer says">{c.description}</Text><Text title="Assessment">{c.assessmentNote}</Text><Text title="Decision">{c.decisionReason}</Text>
      <Heading>Photographs and documents</Heading><Docs documents={c.documents} />
      <Records r={c.records} />
      <Heading>Customer</Heading><Person p={c.applicant} />
      <CoverText t={c.policy} />
      {c.otherClaims.length > 0 && <><Heading>Other claims on this policy</Heading><DataTable ariaLabel="Other claims" rowKey={(x) => x.claimNumber} rows={c.otherClaims} columns={[{ key: 'claimNumber', header: 'Claim' }, { key: 'i', header: 'What happened', render: (x) => `${RISK[x.incidentType] || x.incidentType}, ${day(x.incidentDate)}` }, { key: 'a', header: 'Approved', render: (x) => (x.approvedAmount ? pkr(x.approvedAmount) : '—') }, { key: 's', header: 'Status', render: (x) => <ClaimStatus value={x.status} /> }]} /></>}
      <Heading>Progress</Heading><History events={c.events} />

      {dialog === 'review' && <ConfirmDialog title="Start review" consequences={['The customer is told you are reviewing the claim.']} confirmLabel="Start review" onConfirm={() => act('review')} onClose={close} />}
      {dialog === 'ask' && <NoteDialog title="Ask the customer" label="Your question" confirmLabel="Send question" onConfirm={({ reason }) => act('request-info', { note: reason })} onClose={close} />}
      {dialog === 'inspect' && <NoteDialog title="Arrange assessment" label="Who will assess it, and when? (the customer sees it)" confirmLabel="Save" onConfirm={({ reason }) => act('inspection', { note: reason })} onClose={close} />}
      {dialog === 'assess' && <ConfirmDialog title="Record assessment" width={560} description="The customer sees this after the decision." initialState={{ loss: c.assessedLoss ?? '', note: c.assessmentNote ?? '', file: null }}
        renderFields={(x, set) => <><Input id="as-loss" label="Assessed loss (₨)" type="number" min="0" step="0.01" value={x.loss} onChange={(v) => set({ loss: v })} /><Area id="as-note" label="Findings" rows={4} value={x.note} onChange={(v) => set({ note: v })} /><FileInput id="as-file" label="Assessment report (optional)" file={x.file} onChange={(v) => set({ file: v })} /></>}
        validate={(x) => (x.loss === '' || Number(x.loss) < 0 ? 'Enter the assessed loss.' : x.note.trim().length < 5 ? 'Write the findings.' : fileProblem(x.file))} confirmLabel="Save assessment" onConfirm={({ state: x }) => apiInsurerAssessClaim(c.id, { assessedLoss: Number(x.loss), note: x.note.trim() }, x.file)} onClose={close} />}
      {dialog === 'approve' && <ConfirmDialog title="Approve claim" rows={[{ label: 'Claimed', value: pkr(c.estimatedLoss) }, { label: 'Assessed', value: pkr(c.assessedLoss) }]} reasonLabel="Reason (the customer sees it)" reasonRequired initialState={{ kind: 'APPROVE', amount: String(c.assessedLoss) }}
        renderFields={(x, set) => <><Select id="ap-kind" label="Decision" value={x.kind} onChange={(v) => set({ kind: v })} options={[['APPROVE', 'Approve'], ['PARTIAL', 'Approve in part']]} /><Input id="ap-am" label="Amount to pay (₨)" type="number" min="1" step="0.01" value={x.amount} onChange={(v) => set({ amount: v })} /></>}
        validate={(x, reason) => (!(Number(x.amount) >= 1) ? 'Enter the amount to pay.' : reason.length < 5 ? 'Give a reason of at least 5 characters.' : null)} confirmLabel="Approve claim" onConfirm={({ reason, state: x }) => act('decision', { decision: x.kind, amount: Number(x.amount), reason })} onClose={close} />}
      {dialog === 'refuse' && <NoteDialog min={5} title="Refuse claim" danger label="Reason (the customer sees it)" confirmLabel="Refuse claim" onConfirm={({ reason }) => act('decision', { decision: 'REJECT', reason })} onClose={close} />}
      {dialog === 'reopen' && <NoteDialog title="Reopen claim" label="Reason (the customer sees it)" confirmLabel="Reopen" consequences={['The decision and assessment are cleared. They stay in the history.']} onConfirm={({ reason }) => act('reopen', { note: reason })} onClose={close} />}
      {dialog === 'settle' && <ConfirmDialog title="Record payment" description="Record this only after you have paid the customer." rows={[{ label: 'Amount', value: pkr(c.approvedAmount) }]} initialState={{ on: todayInput(), ref: '' }} renderFields={(x, set) => <Grid><Input id="st-on" label="Date paid" type="date" max={todayInput()} value={x.on} onChange={(v) => set({ on: v })} /><Input id="st-ref" label="Bank reference" value={x.ref} onChange={(v) => set({ ref: v })} maxLength={80} /></Grid>}
        validate={(x) => (!x.on || x.on > todayInput() ? 'Enter the date paid.' : x.ref.trim().length < 3 ? 'Enter the bank reference.' : null)} confirmLabel="Record payment" onConfirm={({ state: x }) => act('settle', { amount: c.approvedAmount, paidOn: x.on, reference: x.ref.trim() })} onClose={close} />}
    </Modal>
  );
}

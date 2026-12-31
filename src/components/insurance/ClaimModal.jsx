// One claim, as the claimant sees it.
import { useCallback, useEffect, useState } from 'react';
import { apiAddClaimDocument, apiClaimAction, apiGetClaim } from '../../lib/api';
import { describeError } from '../../lib/errors';
import { CLAIM_OPEN, pkr } from '../../lib/insurance';
import { Alert, Btn, ConfirmDialog, ErrorState, LoadingState, Modal } from '../ui';
import T from '../../theme';
import { ClaimFacts, ClaimStatus, Docs, FileInput, Heading, History, Input, NoteDialog, Select, Text, fileProblem } from './shared';

export default function ClaimModal({ id, onClose }) {
  const [state, setState] = useState({});
  const [dialog, setDialog] = useState(null);
  const load = useCallback(() => apiGetClaim(id).then((c) => setState({ c })).catch((e) => setState({ error: describeError(e).message })), [id]);
  useEffect(() => { load(); }, [load]);
  const { c } = state;
  if (!c) return <Modal title="Claim" onClose={onClose} width={820}>{state.error ? <ErrorState message={state.error} onRetry={load} /> : <LoadingState />}</Modal>;
  const close = () => { setDialog(null); load(); };
  const open = CLAIM_OPEN.includes(c.status);
  return (
    <Modal title={`Claim ${c.claimNumber}`} onClose={onClose} width={840}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 14, fontSize: 13 }}><ClaimStatus value={c.status} /><span style={{ color: T.muted }}>{c.insurer.name}</span></div>
      {c.status === 'INFO_REQUESTED' && <Alert tone="warn" title="The insurer asked" style={{ marginBottom: 14 }}><p style={{ margin: '0 0 8px', whiteSpace: 'pre-wrap' }}>{c.statusNote}</p><Btn size="sm" onClick={() => setDialog('reply')}>Reply</Btn></Alert>}
      {c.status === 'ASSESSMENT' && c.statusNote && <Alert tone="info" title="Inspection" style={{ marginBottom: 14 }}>{c.statusNote}</Alert>}
      {['APPROVED', 'PARTIALLY_APPROVED'].includes(c.status) && <Alert tone="success" title={`Approved: ${pkr(c.approvedAmount)}`} style={{ marginBottom: 14 }}>The insurer still has to pay you. {c.decisionReason}</Alert>}
      {c.status === 'REJECTED' && <Alert tone="danger" title="The insurer refused this claim" style={{ marginBottom: 14 }}>{c.decisionReason} If you disagree, open the policy and complain to AgriConnect.</Alert>}
      {c.status === 'SETTLED' && !c.receivedAt && <Alert tone="info" title="Did the money arrive?" style={{ marginBottom: 14 }}><p style={{ margin: '0 0 8px' }}>The insurer recorded paying {pkr(c.settlementAmount)}, reference {c.settlementReference}.</p><Btn size="sm" onClick={() => setDialog('received')}>Yes, I received it</Btn></Alert>}
      <ClaimFacts c={c} />
      <Text title="Description">{c.description}</Text><Text title="Assessment">{c.assessmentNote}</Text>
      <Heading>Documents</Heading><Docs documents={c.documents} />
      <Heading>Progress</Heading><History events={c.events} />
      {open && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}><Btn variant="ghost" onClick={() => setDialog('doc')}>Add photograph or document</Btn><Btn variant="ghost" onClick={() => setDialog('withdraw')}>Withdraw claim</Btn></div>}
      {dialog === 'reply' && <NoteDialog title="Reply to the insurer" description="Add any documents first, then send your reply." label="Your reply" confirmLabel="Send reply" onConfirm={({ reason }) => apiClaimAction(c.id, 'respond', { note: reason })} onClose={close} />}
      {dialog === 'withdraw' && <NoteDialog title="Withdraw claim" danger label="Reason" confirmLabel="Withdraw claim" consequences={['The insurer stops working on it.']} onConfirm={({ reason }) => apiClaimAction(c.id, 'withdraw', { note: reason })} onClose={close} />}
      {dialog === 'received' && <ConfirmDialog title="Confirm the money arrived" rows={[{ label: 'Amount', value: pkr(c.settlementAmount) }, { label: 'Reference', value: c.settlementReference }]} confirmLabel="I received it" onConfirm={() => apiClaimAction(c.id, 'received')} onClose={close} />}
      {dialog === 'doc' && <ConfirmDialog title="Add a file" confirmLabel="Upload" confirmingLabel="Uploading…" initialState={{ kind: 'CLAIM_PHOTO', label: '', file: null }} renderFields={(s, set) => <><Select id="cd-k" label="Type" value={s.kind} onChange={(v) => set({ kind: v })} options={[['CLAIM_PHOTO', 'Photograph'], ['CLAIM_DOCUMENT', 'Document']]} /><Input id="cd-l" label="What does it show?" value={s.label} onChange={(v) => set({ label: v })} maxLength={120} /><FileInput id="cd-f" label="File" file={s.file} onChange={(x) => set({ file: x })} /></>}
        validate={(s) => (s.label.trim().length < 2 ? 'Say what it shows.' : !s.file ? 'Choose a file.' : fileProblem(s.file))} onConfirm={({ state: s }) => apiAddClaimDocument(c.id, s.kind, s.label.trim(), s.file)} onClose={close} />}
    </Modal>
  );
}

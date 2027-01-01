// One quotation request: every insurer's answer side by side, and choosing one.
import { useCallback, useEffect, useState } from 'react';
import { apiAddInsuranceRequestDocument, apiGetInsuranceRequest, apiInsuranceSubjects, apiRespondQuote, apiSelectQuote, apiWithdrawInsuranceRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { describeError } from '../../lib/errors';
import { CATEGORY, contribution, day, pkr, riskNames, structureName } from '../../lib/insurance';
import { Alert, Btn, Card, ConfirmDialog, DataTable, ErrorState, LoadingState, Modal, RequestFlowModal, SummaryRows } from '../ui';
import T from '../../theme';
import { Check, Cost, CoverText, Docs, DocumentDialog, Heading, NoteDialog, QuoteStatus, Select, SubjectFacts } from './shared';

function ChooseQuote({ request, q, onClose, onDone }) {
  const { openLogin } = useAuth();
  const [read, setRead] = useState(false);
  const [loans, setLoans] = useState([]);
  const [loanId, setLoanId] = useState('');
  useEffect(() => {
    if (request.category === 'WAREHOUSE') apiInsuranceSubjects('WAREHOUSE').then((r) => setLoans((Array.isArray(r) ? r : []).find((x) => x.receiptNumber === request.subject?.receiptNumber)?.loans || [])).catch(() => {});
  }, [request]);
  const loan = loans.find((l) => l.id === loanId);
  return (
    <RequestFlowModal title={`Apply to ${q.institution.name}`} width={640} stepLabels={['Read the cover', 'Review', 'Sent']} onClose={onClose} onDone={onDone} onLogin={openLogin}
      form={<>
        <Cost x={q} structure={q.product.structure} platformFee={request.platformFee} />
        <CoverText t={{ ...q.product, coverage: q.coverage, exclusions: q.exclusions, conditions: q.conditions }} />
        {loans.length > 0 && <div style={{ marginTop: 16 }}><Select id="cq-loan" label="Link this cover to a loan on the same goods (optional)" value={loanId} onChange={setLoanId} options={[['', 'No loan'], ...loans.map((l) => [l.id, `${l.bank}, ${l.applicationNumber}`])]} hint="The bank sees the policy number, dates, insured value and quantity. It does not see what you paid." /></div>}
        <div style={{ marginTop: 16 }}><Check checked={read} onChange={setRead} label="I have read what is covered, what is not covered, and the deductible." /></div>
      </>}
      validate={() => (read ? null : 'Tick the box once you have read the cover.')}
      reviewTitle="Check your application" reviewNotice={`Do not pay yet. The insurer reviews your application first.${request.platformFee > 0 ? ` The AgriConnect processing fee of ${pkr(request.platformFee)} is separate, and is due only if the policy is issued.` : ''}`}
      review={<><SummaryRows rows={[{ label: 'Insurer', value: q.institution.name }, { label: 'Product', value: q.product.name }, { label: 'Goods', value: `${request.quantityTons} tons of ${request.commodity}` }, { label: 'Cover', value: `${day(q.coverFrom)} to ${day(q.coverTo)}` }, loan && { label: 'Linked loan', value: `${loan.bank}, ${loan.applicationNumber}` }].filter(Boolean)} /><Cost x={q} structure={q.product.structure} platformFee={request.platformFee} /></>}
      confirmLabel="Send application" confirmingLabel="Sending…" onSubmit={() => apiSelectQuote(q.id, { quotedAt: q.quotedAt, platformFee: request.platformFee || 0, ...(loanId && { loanApplicationId: loanId }) })}
      success={(r) => ({ icon: 'shield', title: 'Application sent', reference: r.applicationNumber, referenceLabel: 'Application', message: 'You are not insured yet.', status: 'Waiting for the insurer', nextSteps: ['The insurer accepts, asks a question or refuses.', 'If accepted, you pay the insurer directly and enter the payment reference.', 'Cover starts when the insurer issues your policy.'] })} />
  );
}

export default function RequestModal({ id, onClose, onOpenPolicy }) {
  const [state, setState] = useState({});
  const [dialog, setDialog] = useState(null);
  const load = useCallback(() => apiGetInsuranceRequest(id).then((r) => setState({ r })).catch((e) => setState({ error: describeError(e).message })), [id]);
  useEffect(() => { load(); }, [load]);
  const { r } = state;
  if (!r) return <Modal title="Quotation request" onClose={onClose} width={900}>{state.error ? <ErrorState message={state.error} onRetry={load} /> : <LoadingState />}</Modal>;
  const close = () => { setDialog(null); load(); };
  const open = r.quotes.some((q) => ['REQUESTED', 'INFO_REQUESTED', 'QUOTED'].includes(q.status));
  const quoted = r.quotes.filter((q) => q.total != null && q.status === 'QUOTED');
  const policy = r.quotes.find((q) => q.policy)?.policy;
  return (
    <Modal title={`Request ${r.requestNumber}`} onClose={onClose} width={920}>
      <p style={{ fontSize: 13, color: T.muted, margin: '0 0 12px' }}>{CATEGORY[r.category]}, cover from {day(r.coverFrom)} to {day(r.coverTo)}</p>
      {policy && <Alert tone="success" title="You applied" style={{ marginBottom: 14 }}><Btn size="sm" onClick={() => onOpenPolicy(policy.id)}>Open application {policy.applicationNumber}</Btn></Alert>}
      <SubjectFacts x={r} />
      {quoted.length > 1 && (
        <><Heading>Compare quotations</Heading><DataTable ariaLabel="Compare quotations" rows={quoted} columns={[
          { key: 'i', header: 'Insurer', render: (q) => <strong>{q.institution.name}</strong> }, { key: 's', header: 'Insured value', render: (q) => pkr(q.sumInsured) }, { key: 'p', header: 'Premium', render: (q) => pkr(q.premium) }, { key: 't', header: 'Tax', render: (q) => pkr(q.tax) }, { key: 'f', header: 'Fees', render: (q) => pkr(q.insurerFee) },
          { key: 'total', header: 'Total', render: (q) => <strong>{pkr(q.total)}</strong> }, { key: 'd', header: 'Deductible', render: (q) => q.deductible }, { key: 'r', header: 'Risks', render: (q) => riskNames(q.product.risks, q.product.otherRisks) },
        ]} /></>
      )}
      <Heading>Insurers</Heading>
      <div style={{ display: 'grid', gap: 12 }}>
        {r.quotes.map((q) => (
          <Card key={q.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}><div><strong>{q.institution.name}</strong><div style={{ fontSize: 13, color: T.muted }}>{q.product.name}, {structureName(q.product.structure)}</div></div><QuoteStatus value={q.status} /></div>
            {q.status === 'INFO_REQUESTED' && <Alert tone="warn" title="The insurer asked" style={{ marginBottom: 8 }}><p style={{ margin: '0 0 8px', whiteSpace: 'pre-wrap' }}>{q.statusNote}</p><Btn size="sm" onClick={() => setDialog({ kind: 'reply', q })}>Reply</Btn></Alert>}
            {['DECLINED', 'CLOSED', 'EXPIRED'].includes(q.status) && q.statusNote && <p style={{ fontSize: 13, margin: 0 }}>{q.statusNote}</p>}
            {q.status === 'QUOTED' && (
              <>
                <SummaryRows rows={[{ label: contribution(q.product.structure), value: pkr(q.premium) }, { label: 'Tax', value: pkr(q.tax) }, { label: 'Insurer fees', value: pkr(q.insurerFee) }, { label: 'Total to pay the insurer', value: pkr(q.total), accent: T.green }, { label: 'Insured value', value: pkr(q.sumInsured) }, { label: 'Deductible', value: q.deductible }, { label: 'Cover', value: `${day(q.coverFrom)} to ${day(q.coverTo)}` }, { label: 'Quotation open until', value: day(q.validUntil) }]} />
                <div style={{ marginTop: 10 }}><Btn onClick={() => setDialog({ kind: 'choose', q })} aria-label={`Read cover and apply to ${q.institution.name}`}>Read cover and apply</Btn></div>
              </>
            )}
          </Card>
        ))}
      </div>
      <Heading>Documents</Heading><Docs documents={r.documents} />
      {open && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}><Btn variant="ghost" onClick={() => setDialog({ kind: 'doc' })}>Add a document</Btn><Btn variant="ghost" onClick={() => setDialog({ kind: 'withdraw' })}>Withdraw request</Btn></div>}
      {dialog?.kind === 'choose' && <ChooseQuote request={r} q={dialog.q} onClose={close} onDone={close} />}
      {dialog?.kind === 'reply' && <NoteDialog title={`Reply to ${dialog.q.institution.name}`} label="Your reply" confirmLabel="Send reply" onConfirm={({ reason }) => apiRespondQuote(dialog.q.id, reason)} onClose={close} />}
      {dialog?.kind === 'doc' && <DocumentDialog onSave={(label, file) => apiAddInsuranceRequestDocument(r.id, label, file)} onClose={close} />}
      {dialog?.kind === 'withdraw' && <ConfirmDialog title="Withdraw request" danger consequences={['All insurers stop working on it.', 'You can send a new request at any time.']} confirmLabel="Withdraw" onConfirm={() => apiWithdrawInsuranceRequest(r.id)} onClose={close} />}
    </Modal>
  );
}

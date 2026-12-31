import { useCallback, useEffect, useState } from 'react';
import { apiInsurerQuote, apiInsurerQuoteAction } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { describeError } from '../../lib/errors';
import { day, pkr, riskNames, todayInput } from '../../lib/insurance';
import { Alert, Btn, ErrorState, LoadingState, Modal, RequestFlowModal, SummaryRows } from '../ui';
import { Area, Cost, Docs, Facts, Grid, Heading, History, Input, NoteDialog, Person, QuoteStatus, SubjectFacts, Text } from '../insurance/shared';

function QuoteForm({ q, onClose, onDone }) {
  const { openLogin } = useAuth();
  const r = q.request, d = (x) => x.slice(0, 10);
  const start = d(q.coverFrom || r.coverFrom) < todayInput() ? todayInput() : d(q.coverFrom || r.coverFrom);
  const [f, setF] = useState({
    sumInsured: q.sumInsured ?? r.declaredValue, premium: q.premium ?? '', tax: q.tax ?? '', insurerFee: q.insurerFee ?? '', deductible: q.deductible ?? q.product.deductible, coverFrom: start, coverTo: d(q.coverTo || r.coverTo), coverage: q.coverage ?? q.product.coverage, exclusions: q.exclusions ?? q.product.exclusions, conditions: q.conditions ?? '', validUntil: q.validUntil && d(q.validUntil) >= todayInput() ? d(q.validUntil) : start,
  });
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));
  const n = (k) => Number(f[k]);
  const body = { ...f, sumInsured: n('sumInsured'), premium: n('premium'), tax: n('tax'), insurerFee: n('insurerFee'), conditions: f.conditions.trim() || undefined };
  const validate = () => {
    if (!(body.sumInsured >= 1) || body.sumInsured > r.declaredValue) return `The insured value can be up to ${pkr(r.declaredValue)}.`;
    if (!(body.premium >= 1)) return 'Enter the premium.';
    if (f.tax === '' || f.insurerFee === '' || body.tax < 0 || body.insurerFee < 0) return 'Enter the tax and your fees. Write 0 if there are none.';
    if (f.deductible.trim().length < 2) return 'Enter the deductible, or write "None".';
    if (f.coverFrom < d(r.coverFrom) || f.coverTo > d(r.coverTo) || f.coverTo < f.coverFrom) return `Cover must fall between ${day(r.coverFrom)} and ${day(r.coverTo)}.`;
    if (f.coverFrom < todayInput()) return 'Cover cannot start in the past.';
    if (!f.validUntil || f.validUntil < todayInput() || f.validUntil > f.coverFrom) return 'The quotation must stay open until today or later, and no later than the start of cover.';
    return f.coverage.trim().length < 10 || f.exclusions.trim().length < 5 ? 'Describe what is and is not covered.' : null;
  };
  return (
    <RequestFlowModal title={q.status === 'QUOTED' ? 'Change quotation' : 'Send quotation'} width={680} stepLabels={['Details', 'Review', 'Sent']} onClose={onClose} onDone={onDone} onLogin={openLogin} validate={validate}
      form={<>
        <Grid>
          <Input id="qf-sum" label="Insured value (₨)" type="number" min="1" step="0.01" value={f.sumInsured} onChange={set('sumInsured')} /><Input id="qf-pre" label="Premium (₨)" type="number" min="1" step="0.01" value={f.premium} onChange={set('premium')} /><Input id="qf-tax" label="Tax (₨)" type="number" min="0" step="0.01" value={f.tax} onChange={set('tax')} /><Input id="qf-fee" label="Your fees (₨)" type="number" min="0" step="0.01" value={f.insurerFee} onChange={set('insurerFee')} />
          <Input id="qf-from" label="Cover starts" type="date" value={f.coverFrom} onChange={set('coverFrom')} /><Input id="qf-to" label="Last day of cover" type="date" value={f.coverTo} onChange={set('coverTo')} /><Input id="qf-val" label="Quotation open until" type="date" value={f.validUntil} onChange={set('validUntil')} />
        </Grid>
        <Input id="qf-ded" label="Deductible" value={f.deductible} onChange={set('deductible')} maxLength={1000} /><Area id="qf-cov" label="What is covered" value={f.coverage} onChange={set('coverage')} /><Area id="qf-exc" label="What is not covered" value={f.exclusions} onChange={set('exclusions')} /><Area id="qf-con" label="Conditions (optional)" value={f.conditions} onChange={set('conditions')} />
      </>}
      review={<><Cost x={{ ...body, total: Math.round((body.premium + body.tax + body.insurerFee) * 100) / 100 }} structure={q.product.structure} /><SummaryRows rows={[{ label: 'Cover', value: `${day(f.coverFrom)} to ${day(f.coverTo)}` }, { label: 'Open until', value: day(f.validUntil) }]} /></>}
      reviewNotice="The customer can accept this quotation as it stands. You still review the application before asking for payment."
      confirmLabel="Send quotation" confirmingLabel="Sending…" onSubmit={() => apiInsurerQuoteAction(q.id, 'quote', body)} success={() => ({ title: 'Quotation sent', reference: r.requestNumber })} />
  );
}

export default function InsurerQuoteModal({ id, decider, canSell, onClose }) {
  const [s, setS] = useState({});
  const [dialog, setDialog] = useState(null);
  const load = useCallback(() => apiInsurerQuote(id).then((q) => setS({ q })).catch((e) => setS({ error: describeError(e).message })), [id]);
  useEffect(() => { load(); }, [load]);
  const { q } = s;
  if (!q) return <Modal title="Quotation request" onClose={onClose} width={860}>{s.error ? <ErrorState message={s.error} onRetry={load} /> : <LoadingState />}</Modal>;
  const r = q.request, close = () => { setDialog(null); load(); };
  const open = ['REQUESTED', 'INFO_REQUESTED', 'QUOTED'].includes(q.status), quotable = ['REQUESTED', 'QUOTED'].includes(q.status);
  return (
    <Modal title={`Request ${r.requestNumber}`} onClose={onClose} width={880}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 14, fontSize: 13 }}><QuoteStatus value={q.status} /><span>{q.product.name}</span></div>
      {q.status === 'INFO_REQUESTED' && <Alert tone="info" title="Waiting for the customer to answer" style={{ marginBottom: 14 }}>{q.statusNote}</Alert>}
      {r.valueFlagged && <Alert tone="warn" title="Check the declared value" style={{ marginBottom: 14 }}>It is {Math.abs(r.valueDeviationPct)}% {r.valueDeviationPct > 0 ? 'above' : 'below'} AgriConnect&apos;s reference value of {pkr(r.referenceValue)}.</Alert>}
      {q.otherCover?.length > 0 && <Alert tone="warn" title="Other cover on the same goods" style={{ marginBottom: 14 }}>{q.otherCover.map((c) => `${c.quantityTons} tons, ${day(c.coverFrom)} to ${day(c.coverTo)}`).join('; ')}</Alert>}
      {open && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
          {quotable && decider && canSell && <Btn onClick={() => setDialog('quote')}>{q.status === 'QUOTED' ? 'Change quotation' : 'Send quotation'}</Btn>}
          {q.status === 'REQUESTED' && <Btn variant="ghost" onClick={() => setDialog('ask')}>Ask a question</Btn>}<Btn variant="ghost" onClick={() => setDialog('decline')}>Decline</Btn>
        </div>
      )}
      {quotable && !decider && <Alert tone="info" style={{ marginBottom: 14 }}>An approver or manager at your company sends the quotation.</Alert>}
      <Heading>Customer</Heading><Person p={q.applicant} />
      <Heading>What to insure</Heading><SubjectFacts x={r} />
      <Facts rows={[['Cover asked for', `${day(r.coverFrom)} to ${day(r.coverTo)}`], ['Risks', riskNames(r.risks) || 'Not stated']]} />
      <Text title="Notes from the customer">{r.notes}</Text>
      <Heading>Documents</Heading><Docs documents={r.documents} />
      {q.total != null && <><Heading>Your quotation</Heading><Cost x={q} structure={q.product.structure} /></>}
      <Heading>Progress</Heading><History events={q.events} />
      {dialog === 'quote' && <QuoteForm q={q} onClose={close} onDone={close} />}
      {dialog === 'ask' && <NoteDialog title="Ask the customer" label="Your question" confirmLabel="Send question" onConfirm={({ reason }) => apiInsurerQuoteAction(q.id, 'request-info', { note: reason })} onClose={close} />}
      {dialog === 'decline' && <NoteDialog title="Decline request" danger label="Reason (the customer sees it)" confirmLabel="Decline" onConfirm={({ reason }) => apiInsurerQuoteAction(q.id, 'decline', { note: reason })} onClose={close} />}
    </Modal>
  );
}

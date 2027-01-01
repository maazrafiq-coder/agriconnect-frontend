import { useCallback, useEffect, useState } from 'react';
import { apiGetMyInsurance, apiGetPlots, apiRemovePlot } from '../../lib/api';
import { describeError } from '../../lib/errors';
import { CATEGORY, RISK, TENURE, day, pkr, tonnes } from '../../lib/insurance';
import { ActionRequired, Btn, Card, ConfirmDialog, DataTable, EmptyState, ErrorState, LoadingState, PanelTitle, StatCard } from '../ui';
import { ClaimStatus, Muted, PolicyStatus, QuoteStatus, Two, cards } from './shared';
import RequestModal from './RequestModal';
import PolicyModal from './PolicyModal';
import ClaimModal from './ClaimModal';
import PlotDialog from './PlotDialog';

const Open = ({ name, onClick }) => <Btn size="sm" variant="ghost" onClick={onClick} aria-label={`Open ${name}`}>Open</Btn>;
export default function MyInsurance({ link = {}, onAsk, refresh }) {
  const [s, setS] = useState({ loading: true });
  const [open, setOpen] = useState(null); // { type, id }
  const [plot, setPlot] = useState(null);
  const load = useCallback(() => Promise.all([apiGetMyInsurance(), apiGetPlots()]).then(([d, plots]) => setS({ d: d || {}, plots: plots || [] })).catch((e) => setS({ error: describeError(e).message })), []);
  useEffect(() => { load(); }, [load, refresh]);
  useEffect(() => { const type = { insurancequote: 'request', insurancepolicy: 'policy', insuranceclaim: 'claim' }[link.type]; if (type && link.id) setOpen({ type, id: link.id }); }, [link.type, link.id]);
  if (s.loading) return <LoadingState label="Loading your insurance…" />;
  if (s.error) return <ErrorState message={s.error} onRetry={load} />;
  const { totals: t = {}, requests = [], policies = [], claims = [] } = s.d;
  const waiting = requests.filter((r) => !r.quotes.some((q) => q.policy));
  const show = (type, id) => () => setOpen({ type, id });
  const todo = [
    ...waiting.flatMap((r) => r.quotes.filter((q) => q.status === 'INFO_REQUESTED').map((q) => ({ key: q.id, icon: 'message', text: `${q.institution.name} has a question about ${r.requestNumber}`, cta: 'Reply', go: show('request', r.id) }))),
    ...waiting.filter((r) => r.quotes.some((q) => q.status === 'QUOTED')).map((r) => ({ key: r.id, icon: 'document', text: `${r.quotes.filter((q) => q.status === 'QUOTED').length} quotation(s) for ${r.requestNumber}`, cta: 'Compare', go: show('request', r.id) })),
    ...policies.filter((p) => p.infoRequest).map((p) => ({ key: `i${p.id}`, icon: 'message', text: `${p.insurer.name} has a question about ${p.applicationNumber}`, cta: 'Reply', go: show('policy', p.id) })),
    ...policies.filter((p) => p.status === 'PAYMENT_DUE').map((p) => ({ key: `p${p.id}`, icon: 'wallet', text: `Pay ${pkr(p.total)} to ${p.insurer.name} by ${day(p.paymentDueBy)}`, cta: 'Pay', go: show('policy', p.id) })),
    ...policies.filter((p) => p.platformFeeStatus === 'DUE').map((p) => ({ key: `f${p.id}`, icon: 'wallet', text: `AgriConnect processing fee of ${pkr(p.platformFee)} for ${p.policyNumber || p.applicationNumber}`, cta: 'View', go: show('policy', p.id) })),
    ...claims.filter((c) => c.status === 'INFO_REQUESTED').map((c) => ({ key: c.id, icon: 'message', text: `The insurer has a question about claim ${c.claimNumber}`, cta: 'Reply', go: show('claim', c.id) })),
    ...claims.filter((c) => c.status === 'SETTLED' && !c.receivedAt).map((c) => ({ key: `s${c.id}`, icon: 'wallet', text: `Did ${pkr(c.settlementAmount)} for claim ${c.claimNumber} arrive?`, cta: 'Confirm', go: show('claim', c.id) })),
  ];
  const close = () => { setOpen(null); load(); };
  return (
    <div>
      <div style={cards}>
        <StatCard label="Active policies" value={t.active || 0} icon="shield" hint={`${t.policies || 0} in total, ${t.expired || 0} ended`} /><StatCard label="Insured value" value={pkr(t.insuredValue)} icon="wallet" /><StatCard label="Paid to insurers" value={pkr(t.premiumPaid)} icon="receipt" /><StatCard label="Applications" value={t.pending || 0} icon="pending" />
        <StatCard label="Ending within 30 days" value={t.endingSoon || 0} icon="calendar" /><StatCard label="Claims" value={t.claims || 0} icon="flag" hint={`${t.claimsOpen || 0} open, ${t.claimsSettled || 0} paid`} />
      </div>
      <ActionRequired items={todo} />
      <Card style={{ marginBottom: 18 }}>
        <PanelTitle action={onAsk && <Btn size="sm" onClick={onAsk}>Ask for quotations</Btn>}>Policies and applications</PanelTitle>
        {policies.length === 0 ? <EmptyState icon="shield" title="No policies yet" subtitle="Ask insurers for a quotation to get started." /> : <DataTable ariaLabel="Policies and applications" rows={policies} columns={[
          { key: 'n', header: 'Policy', render: (p) => <Two a={p.policyNumber || p.applicationNumber} b={p.insurer.name} /> }, { key: 'g', header: 'Insured', render: (p) => <Two a={`${tonnes(p.quantityTons)} of ${p.commodity}`} b={CATEGORY[p.category]} /> }, { key: 'v', header: 'Insured value', render: (p) => pkr(p.sumInsured) }, { key: 't', header: 'Total cost', render: (p) => pkr(p.total) },
          { key: 'c', header: 'Cover', render: (p) => <span>{day(p.coverFrom)} to {day(p.coverTo)}{p.daysLeft != null && <><br /><Muted>{p.daysLeft} days left</Muted></>}</span> }, { key: 's', header: 'Status', render: (p) => <PolicyStatus value={p.status} /> }, { key: 'go', header: 'Actions', hideHeader: true, render: (p) => <Open name={p.policyNumber || p.applicationNumber} onClick={show('policy', p.id)} /> },
        ]} />}
      </Card>
      {waiting.length > 0 && <Card style={{ marginBottom: 18 }}><PanelTitle>Quotation requests</PanelTitle><DataTable ariaLabel="Quotation requests" rows={waiting} columns={[{ key: 'n', header: 'Request', render: (r) => <Two a={r.requestNumber} b={`${tonnes(r.quantityTons)} of ${r.commodity}`} /> }, { key: 'v', header: 'Value', render: (r) => pkr(r.declaredValue) }, { key: 'q', header: 'Insurers', render: (r) => <span style={{ display: 'grid', gap: 4 }}>{r.quotes.map((q) => <span key={q.id}>{q.institution.name} <QuoteStatus value={q.status} /></span>)}</span> }, { key: 'go', header: 'Actions', hideHeader: true, render: (r) => <Open name={r.requestNumber} onClick={show('request', r.id)} /> }]} /></Card>}
      {claims.length > 0 && <Card style={{ marginBottom: 18 }}><PanelTitle>Claims</PanelTitle><DataTable ariaLabel="Claims" rows={claims} columns={[{ key: 'n', header: 'Claim', render: (c) => <Two a={c.claimNumber} b={c.policy.policyNumber} /> }, { key: 'i', header: 'What happened', render: (c) => `${RISK[c.incidentType] || c.incidentType}, ${day(c.incidentDate)}` }, { key: 'e', header: 'Estimated loss', render: (c) => pkr(c.estimatedLoss) }, { key: 'a', header: 'Approved', render: (c) => (c.approvedAmount != null ? pkr(c.approvedAmount) : '—') }, { key: 's', header: 'Status', render: (c) => <ClaimStatus value={c.status} /> }, { key: 'go', header: 'Actions', hideHeader: true, render: (c) => <Open name={c.claimNumber} onClick={show('claim', c.id)} /> }]} /></Card>}
      <Card>
        <PanelTitle action={<Btn size="sm" variant="ghost" onClick={() => setPlot({})}>Add plot</Btn>}>Farm plots</PanelTitle>
        {s.plots.length === 0 ? <Muted>Add a plot to insure a growing crop.</Muted> : <DataTable ariaLabel="Farm plots" rows={s.plots} columns={[{ key: 'name', header: 'Plot' }, { key: 'a', header: 'Size', render: (p) => `${p.areaAcres} acres` }, { key: 'c', header: 'Place', render: (p) => [p.village, p.city, p.province].filter(Boolean).join(', ') }, { key: 't', header: 'Land', render: (p) => TENURE[p.tenure] }, { key: 'go', header: 'Actions', hideHeader: true, render: (p) => <span style={{ display: 'flex', gap: 6 }}><Btn size="sm" variant="ghost" onClick={() => setPlot(p)} aria-label={`Edit ${p.name}`}>Edit</Btn><Btn size="sm" variant="ghost" onClick={() => setPlot({ remove: p })} aria-label={`Remove ${p.name}`}>Remove</Btn></span> }]} />}
      </Card>
      {open?.type === 'request' && <RequestModal key={open.id} id={open.id} onClose={close} onOpenPolicy={(id) => setOpen({ type: 'policy', id })} />}
      {open?.type === 'policy' && <PolicyModal key={open.id} id={open.id} onClose={close} onOpenClaim={(id) => setOpen({ type: 'claim', id })} />}
      {open?.type === 'claim' && <ClaimModal key={open.id} id={open.id} onClose={close} />}
      {plot && !plot.remove && <PlotDialog plot={plot.id ? plot : null} onClose={() => { setPlot(null); load(); }} />}
      {plot?.remove && <ConfirmDialog title="Remove farm plot" rows={[{ label: 'Plot', value: plot.remove.name }]} confirmLabel="Remove" onConfirm={() => apiRemovePlot(plot.remove.id)} onClose={() => { setPlot(null); load(); }} />}
    </div>
  );
}

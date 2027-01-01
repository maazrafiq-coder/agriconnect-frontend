// Administrator view of eInsurance: switch it on or off, set the processing fee, follow up complaints. It cannot change a policy or decide a claim.
import { useCallback, useEffect, useState } from 'react';
import { apiAdminClaim, apiAdminCloseComplaint, apiAdminDecideFee, apiAdminInsuranceConfig, apiAdminInsuranceOverview, apiAdminPolicy, apiAdminSaveInsuranceConfig, apiAdminSetEinsurance } from '../../lib/api';
import { describeError } from '../../lib/errors';
import { notify } from '../../lib/notify';
import { CATEGORY, day, pkr, tonnes } from '../../lib/insurance';
import { ActionRequired, Alert, Btn, Card, ConfirmDialog, DataTable, EmptyState, ErrorState, LoadingState, Modal, PanelTitle, StatCard, Tabs } from '../ui';
import { Area, Check, ClaimFacts, ClaimStatus, Complaint, Cost, CoverText, Facts, FeeStatus, Heading, History, Input, NoteDialog, Person, PolicyPayments, PolicyStatus, Records, SubjectFacts, Text, Two, cards } from '../insurance/shared';

function PolicyRecord({ id, onClose }) {
  const [s, setS] = useState({});
  const [dialog, setDialog] = useState(null);
  const load = useCallback(() => apiAdminPolicy(id).then((p) => setS({ p })).catch((e) => setS({ error: describeError(e).message })), [id]);
  useEffect(() => { load(); }, [load]);
  const { p } = s;
  if (!p) return <Modal title="Policy" onClose={onClose} width={860}>{s.error ? <ErrorState message={s.error} onRetry={load} /> : <LoadingState />}</Modal>;
  const close = () => { setDialog(null); load(); };
  const reported = p.platformFeeStatus === 'REPORTED';
  return (
    <Modal title={p.policyNumber ? `Policy ${p.policyNumber}` : `Application ${p.applicationNumber}`} onClose={onClose} width={880}>
      <div style={{ marginBottom: 12 }}><PolicyStatus value={p.status} /></div>
      <Alert tone="info" style={{ marginBottom: 14 }}>The insurer manages this policy. You can only handle the AgriConnect processing fee.</Alert>
      <Facts rows={[['Insurer', p.insurer.name], ['Type', CATEGORY[p.category]], ['Cover', `${day(p.coverFrom)} to ${day(p.coverTo)}`], ['Application', p.applicationNumber], ['Claims', p.claimCount]]} />
      <Heading>AgriConnect processing fee</Heading>
      {p.platformFee > 0 ? <><Facts rows={[['Amount', pkr(p.platformFee)], ['Status', <FeeStatus key="s" value={p.platformFeeStatus} />], ['Reference', p.platformFeeReference], ['Note', p.platformFeeNote]]} />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>{reported && <><Btn size="sm" onClick={() => setDialog('PAID')}>Fee received</Btn><Btn size="sm" variant="ghost" onClick={() => setDialog('NOT_RECEIVED')}>Not received</Btn></>}{(reported || p.platformFeeStatus === 'DUE') && <Btn size="sm" variant="ghost" onClick={() => setDialog('WAIVED')}>Waive fee</Btn>}</div></> : <p style={{ fontSize: 13, margin: 0 }}>No fee applied when this person applied.</p>}
      <Heading>Customer</Heading><Person p={p.applicant} /><Heading>Insured goods</Heading><SubjectFacts x={p} />
      <Heading>Cost</Heading><Cost x={{ ...p, deductible: p.terms.deductible }} structure={p.terms.structure} /><CoverText t={p.terms} />
      <Heading>Payments to the insurer</Heading><PolicyPayments payments={(p.payments || []).map((x) => ({ ...x, documents: x.documents || [] }))} />
      <Heading>Progress</Heading><History events={p.events} />
      {dialog === 'PAID' && <ConfirmDialog title="Fee received" rows={[{ label: 'Amount', value: pkr(p.platformFee) }, { label: 'Reference', value: p.platformFeeReference }]} consequences={['Confirm only if the money is in the AgriConnect account.']} confirmLabel="Fee received" onConfirm={() => apiAdminDecideFee(p.id, 'PAID')} onClose={close} />}
      {['NOT_RECEIVED', 'WAIVED'].includes(dialog) && <NoteDialog min={5} title={dialog === 'WAIVED' ? 'Waive fee' : 'Fee not received'} label="Reason (the customer sees it)" confirmLabel={dialog === 'WAIVED' ? 'Waive fee' : 'Not received'} onConfirm={({ reason }) => apiAdminDecideFee(p.id, dialog, reason)} onClose={close} />}
    </Modal>
  );
}
function ClaimRecord({ id, onClose }) {
  const [s, setS] = useState({});
  const load = useCallback(() => apiAdminClaim(id).then((c) => setS({ c })).catch((e) => setS({ error: describeError(e).message })), [id]);
  useEffect(() => { load(); }, [load]);
  const { c } = s;
  if (!c) return <Modal title="Claim" onClose={onClose} width={820}>{s.error ? <ErrorState message={s.error} onRetry={load} /> : <LoadingState />}</Modal>;
  return (
    <Modal title={`Claim ${c.claimNumber}`} onClose={onClose} width={840}>
      <div style={{ marginBottom: 12 }}><ClaimStatus value={c.status} /></div><Alert tone="info" style={{ marginBottom: 14 }}>Only {c.insurer.name} can decide this claim.</Alert>
      <ClaimFacts c={c} /><Text title="Description">{c.description}</Text><Text title="Assessment">{c.assessmentNote}</Text><Text title="Decision">{c.decisionReason}</Text>
      <Heading>Customer</Heading><Person p={c.applicant} /><Records r={c.records} /><Heading>Progress</Heading><History events={c.events} />
    </Modal>
  );
}

function Settings() {
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  const [f, setF] = useState({});
  const [toggle, setToggle] = useState(null);
  const [saving, setSaving] = useState(false);
  const load = useCallback(() => apiAdminInsuranceConfig().then((r) => { setS(r); setF(r.config); setError(''); }).catch((e) => setError(describeError(e).message)), []);
  useEffect(() => { load(); }, [load]);
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!s) return <LoadingState label="Loading settings…" />;
  const problem = f.feeEnabled && !(Number(f.feeAmount) > 0) ? 'Enter the fee amount.' : f.feeEnabled && (f.feeInstructions || '').trim().length < 10 ? 'Explain how to pay the fee.' : null;
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Card><PanelTitle>Service</PanelTitle><p style={{ fontSize: 13, margin: '0 0 12px' }}>{s.enabled ? 'ON: customers can ask approved insurers for quotations. Warehouses can no longer sell their own insurance.' : 'OFF: customers cannot ask for insurance. Insurers can still register and prepare products.'}</p><Btn variant={s.enabled ? 'ghost' : 'primary'} onClick={() => setToggle(!s.enabled)}>{s.enabled ? 'Turn off eInsurance' : 'Turn on eInsurance'}</Btn></Card>
      <Card>
        <PanelTitle>AgriConnect processing fee</PanelTitle>
        <p style={{ fontSize: 13, margin: '0 0 12px' }}>One fixed amount, the same for every customer, insurer and premium. It is due when a policy is issued and paid to AgriConnect outside the platform. Changes apply to new applications only.</p>
        <Check checked={!!f.feeEnabled} onChange={(v) => setF({ ...f, feeEnabled: v })} label="Charge the processing fee" />
        {f.feeEnabled && <><Input id="ic-fee" label="Fee (₨)" type="number" min="0" step="0.01" value={f.feeAmount} onChange={(v) => setF({ ...f, feeAmount: v })} /><Area id="ic-ins" label="How to pay AgriConnect" rows={3} value={f.feeInstructions} onChange={(v) => setF({ ...f, feeInstructions: v })} /></>}
        <Heading>Other settings</Heading>
        <Input id="ic-flag" label="Point out a declared value this far from the reference price (%)" type="number" min="5" max="500" value={f.valueFlagPct} onChange={(v) => setF({ ...f, valueFlagPct: v })} /><Area id="ic-note" label="Notice shown to customers" rows={5} value={f.notice} onChange={(v) => setF({ ...f, notice: v })} />
        {problem && <Alert tone="warn" style={{ marginBottom: 10 }}>{problem}</Alert>}
        <Btn disabled={!!problem || saving} aria-busy={saving} onClick={async () => { setSaving(true); try { await apiAdminSaveInsuranceConfig({ feeEnabled: !!f.feeEnabled, feeAmount: Number(f.feeAmount) || 0, feeInstructions: f.feeInstructions || '', valueFlagPct: Number(f.valueFlagPct), notice: f.notice }); await load(); notify('Settings saved.', 'success'); } catch (e) { notify(describeError(e).message); } finally { setSaving(false); } }}>{saving ? 'Saving…' : 'Save settings'}</Btn>
      </Card>
      {toggle !== null && <ConfirmDialog title={toggle ? 'Turn on eInsurance' : 'Turn off eInsurance'} consequences={toggle ? ['Published insurance products become visible.', 'Warehouses stop selling their own storage insurance. Cover already sold stays on record until it ends.', 'Make sure you have the legal advice you need first.'] : ['New requests and applications stop.', 'Existing applications, policies and claims continue.']} confirmLabel={toggle ? 'Turn on' : 'Turn off'} onConfirm={() => apiAdminSetEinsurance(toggle)} onClose={() => { setToggle(null); load(); }} />}
    </div>
  );
}

export default function AdminInsurance({ link = {} }) {
  const [s, setS] = useState({ loading: true });
  const [tab, setTab] = useState('policies');
  const [open, setOpen] = useState(null);
  const [complaint, setComplaint] = useState(null);
  const load = useCallback(() => apiAdminInsuranceOverview().then((o) => setS({ o: o || {} })).catch((e) => setS({ error: describeError(e).message })), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { const kind = { insurancepolicy: 'policy', insuranceclaim: 'claim' }[link.type]; if (kind && link.id) setOpen({ kind, id: link.id }); }, [link.type, link.id]);
  if (s.loading) return <LoadingState label="Loading insurance…" />;
  if (s.error) return <ErrorState message={s.error} onRetry={load} />;
  const { totals: t = {}, fees = {}, byInsurer = [], policies = [], claims = [], complaints = [] } = s.o;
  const show = (kind, id, name) => <Btn size="sm" variant="ghost" onClick={() => setOpen({ kind, id })} aria-label={`Open ${name}`}>Open</Btn>;
  const toCheck = policies.filter((p) => p.platformFeeStatus === 'REPORTED');
  return (
    <div>
      <div style={cards}>
        <StatCard label="Active policies" value={t.active || 0} icon="shield" hint={`${t.pending || 0} applications open`} /><StatCard label="Insured value" value={pkr(t.insuredValue)} icon="wallet" /><StatCard label="Paid to insurers" value={pkr(t.premiumPaid)} icon="receipt" /><StatCard label="Claims" value={t.claims || 0} icon="flag" hint={`${t.claimsOpen || 0} open, ${pkr(t.claimsPaid)} paid`} />
        <StatCard label="Processing fees received" value={pkr(fees.paid)} icon="wallet" hint={`${pkr((fees.due || 0) + (fees.reported || 0))} unpaid`} /><StatCard label="Insurers" value={t.insurers || 0} icon="building" hint={`${t.insurersWaiting || 0} waiting for approval`} />
      </div>
      <ActionRequired items={[...toCheck.map((p) => ({ key: p.id, icon: 'wallet', text: `Processing fee to check: ${p.policyNumber}, ${pkr(p.platformFee)}`, cta: 'Check', go: () => setOpen({ kind: 'policy', id: p.id }) })), t.openComplaints > 0 && { key: 'c', icon: 'message', text: `${t.openComplaints} open complaint(s)`, cta: 'Open', go: () => setTab('complaints') }].filter(Boolean)} />
      <Tabs active={tab} onChange={setTab} tabs={[['policies', 'Policies'], ['claims', `Claims (${claims.length})`], ['insurers', 'Insurers'], ['complaints', `Complaints (${complaints.length})`], ['settings', 'Settings']]} />
      {tab === 'policies' && <Card>{policies.length === 0 ? <EmptyState icon="shield" title="No applications yet" /> : <DataTable ariaLabel="Policies" rows={policies} columns={[{ key: 'n', header: 'Policy', render: (p) => <Two a={p.policyNumber || p.applicationNumber} b={p.applicant.businessName || p.applicant.name} /> }, { key: 'i', header: 'Insurer', render: (p) => p.insurer.name }, { key: 'g', header: 'Insured', render: (p) => <Two a={`${tonnes(p.quantityTons)} of ${p.commodity}`} b={pkr(p.sumInsured)} /> }, { key: 'c', header: 'Cover', render: (p) => `${day(p.coverFrom)} to ${day(p.coverTo)}` }, { key: 'f', header: 'Processing fee', render: (p) => <FeeStatus value={p.platformFeeStatus} /> }, { key: 's', header: 'Status', render: (p) => <PolicyStatus value={p.status} /> }, { key: 'go', header: 'Actions', hideHeader: true, render: (p) => show('policy', p.id, p.policyNumber || p.applicationNumber) }]} />}</Card>}
      {tab === 'claims' && <Card>{claims.length === 0 ? <EmptyState icon="flag" title="No claims yet" /> : <DataTable ariaLabel="Claims" rows={claims} columns={[{ key: 'n', header: 'Claim', render: (c) => <Two a={c.claimNumber} b={c.policy.policyNumber} /> }, { key: 'i', header: 'Insurer', render: (c) => c.insurer.name }, { key: 'e', header: 'Estimated loss', render: (c) => pkr(c.estimatedLoss) }, { key: 'a', header: 'Approved', render: (c) => (c.approvedAmount != null ? pkr(c.approvedAmount) : '—') }, { key: 's', header: 'Status', render: (c) => <ClaimStatus value={c.status} /> }, { key: 'go', header: 'Actions', hideHeader: true, render: (c) => show('claim', c.id, c.claimNumber) }]} />}</Card>}
      {tab === 'insurers' && <Card>{byInsurer.length === 0 ? <EmptyState icon="building" title="No insurer has business yet" subtitle="Approve insurers under Banks and insurers." /> : <DataTable ariaLabel="Insurers" rowKey={(i) => i.name} rows={byInsurer} columns={[{ key: 'name', header: 'Insurer' }, { key: 'active', header: 'Active policies' }, { key: 'v', header: 'Insured value', render: (i) => pkr(i.insuredValue) }, { key: 'claims', header: 'Claims' }, { key: 'claimsOpen', header: 'Open claims' }, { key: 'refused', header: 'Refused claims' }, { key: 'p', header: 'Claims paid', render: (i) => pkr(i.claimsPaid) }, { key: 'complaints', header: 'Open complaints' }]} />}</Card>}
      {tab === 'complaints' && <Card>{complaints.length === 0 ? <EmptyState icon="message" title="No complaints" /> : complaints.map((c) => <Complaint key={c.id} c={c}><div style={{ margin: '4px 0 8px' }}>{c.applicant.name} about {c.insurer}, policy {c.policyNumber}{c.claimNumber && `, claim ${c.claimNumber}`}</div>{c.status === 'OPEN' && <Btn size="sm" onClick={() => setComplaint(c)} aria-label={`Close ${c.complaintNumber}`}>Close complaint</Btn>}</Complaint>)}</Card>}
      {tab === 'settings' && <Settings />}
      {open?.kind === 'policy' && <PolicyRecord id={open.id} onClose={() => { setOpen(null); load(); }} />}
      {open?.kind === 'claim' && <ClaimRecord id={open.id} onClose={() => setOpen(null)} />}
      {complaint && <NoteDialog title="Close complaint" label="Outcome (the customer and insurer see it)" consequences={['This does not change the policy or the claim.']} confirmLabel="Close complaint" onConfirm={({ reason }) => apiAdminCloseComplaint(complaint.id, reason)} onClose={() => { setComplaint(null); load(); }} />}
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { apiGetMyInstitution, apiInsurerClaims, apiInsurerComplaints, apiInsurerOverview, apiInsurerPolicies, apiInsurerQuotes, apiInsurerReplyComplaint } from '../lib/api';
import { describeError } from '../lib/errors';
import { useDeepLink } from '../lib/deeplink';
import { useApprovalGate } from '../context/ApprovalGate';
import { CATEGORY, CLAIM_STATUS, POLICY_STATUS, QUOTE_STATUS, RISK, day, pkr, tonnes } from '../lib/insurance';
import { ActionRequired, Alert, Btn, Card, DataTable, EmptyState, ErrorState, LoadingState, PanelTitle, PortalLayout, StatCard } from '../components/ui';
import { inputStyle } from '../components/ui/formStyles';
import { ClaimStatus, Complaint, NoteDialog, PolicyStatus, QuoteStatus, Two, cards } from '../components/insurance/shared';
import InstitutionTab from '../components/bank/InstitutionTab';
import InsurerProductsTab from '../components/insurer/InsurerProductsTab';
import InsurerQuoteModal from '../components/insurer/InsurerQuoteModal';
import InsurerPolicyModal from '../components/insurer/InsurerPolicyModal';
import InsurerClaimModal from '../components/insurer/InsurerClaimModal';

const who = (r) => r.applicant?.businessName || r.applicant?.name || 'Customer';
const TABS = ['overview', 'quotations', 'policies', 'claims', 'products', 'complaints', 'institution'];

/** One filterable list of quotations, policies or claims. */
function Listing({ title, icon, rows, map, columns, name, onOpen }) {
  const [status, setStatus] = useState('');
  const shown = rows.filter((r) => !status || r.status === status);
  return (
    <Card>
      <PanelTitle action={<select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} style={{ ...inputStyle, width: 'auto' }}><option value="">All statuses</option>{Object.entries(map).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>}>{title}</PanelTitle>
      {shown.length === 0 ? <EmptyState icon={icon} title="Nothing here" /> : <DataTable ariaLabel={title} rows={shown} columns={[...columns, { key: 'go', header: 'Actions', hideHeader: true, render: (r) => <Btn size="sm" variant="ghost" onClick={() => onOpen(r.id)} aria-label={`Open ${name(r)}`}>Open</Btn> }]} />}
    </Card>
  );
}

export default function InsurerPortal() {
  const gate = useApprovalGate();
  const [tab, setTab] = useState('overview');
  const [state, setState] = useState({ loading: true });
  const [open, setOpen] = useState(null); // { kind, id }
  const [reply, setReply] = useState(null);
  const load = useCallback(async () => {
    try {
      const mine = await apiGetMyInstitution();
      const live = ['APPROVED', 'SUSPENDED'].includes(mine?.institution?.status);
      const [o, quotes, policies, claims, complaints] = live ? await Promise.all([apiInsurerOverview(), apiInsurerQuotes(), apiInsurerPolicies(), apiInsurerClaims(), apiInsurerComplaints()]) : [{}, [], [], [], []];
      setState({ institution: mine?.institution || null, memberRole: mine?.memberRole, live, o: o || {}, quotes: quotes || [], policies: policies || [], claims: claims || [], complaints: complaints || [] });
    } catch (e) { setState({ error: describeError(e).message }); }
  }, []);
  useEffect(() => { if (gate.approved) load(); else setState({}); }, [load, gate.approved]);
  const { institution, live, o = {}, quotes = [], policies = [], claims = [], complaints = [] } = state;
  const { type, id, tab: linkTab } = useDeepLink({ validTabs: TABS, setTab }).params;
  useEffect(() => { const kind = { insurancequote: 'quote', insurancepolicy: 'policy', insuranceclaim: 'claim' }[type]; if (live && kind && id && linkTab !== 'complaints') setOpen({ kind, id }); }, [type, id, linkTab, live]);

  const decider = ['APPROVER', 'MANAGER'].includes(state.memberRole);
  const canSell = institution?.status === 'APPROVED' && new Date(institution.licenceExpiresAt) > new Date();
  const t = o.totals || {}, w = o.waiting || {};
  const toDo = (w.applications || 0) + (w.payments || 0) + (w.toIssue || 0) + (w.cancellations || 0);
  const nav = live ? [
    { id: 'overview', label: 'Overview', icon: 'dashboard' }, { id: 'quotations', label: 'Quotations', icon: 'document', badge: w.quotations }, { id: 'policies', label: 'Policies', icon: 'shield', badge: toDo }, { id: 'claims', label: 'Claims', icon: 'flag', badge: w.claims },
    { id: 'products', label: 'Products', icon: 'list' }, { id: 'complaints', label: 'Complaints', icon: 'message', badge: w.complaints }, { id: 'institution', label: 'Company and staff', icon: 'building' },
  ] : [{ id: 'institution', label: 'Company details', icon: 'building' }];
  const active = live ? tab : 'institution';
  const one = (n, text, icon, to, cta) => n > 0 && { key: text, icon, text: `${n} ${text}`, cta, go: () => setTab(to) };
  const todo = [one(w.quotations, 'quotation request(s) to answer', 'document', 'quotations', 'Open'), one(w.applications, 'application(s) to review', 'checklist', 'policies', 'Open'), one(w.payments, 'payment(s) to check', 'wallet', 'policies', 'Open'), one(w.toIssue, 'paid policy(ies) to issue', 'shield', 'policies', 'Open'), one(w.cancellations, 'cancellation request(s)', 'warning', 'policies', 'Open'), one(w.claims, 'claim(s) to handle', 'flag', 'claims', 'Open'), one(w.complaints, 'complaint(s) to answer', 'message', 'complaints', 'Open')].filter(Boolean);
  const done = () => { setOpen(null); setReply(null); load(); };
  const opener = (kind) => (x) => setOpen({ kind, id: x });

  return (
    <PortalLayout title={institution?.name || 'Insurer Portal'} description="Insurance for crops, transport and stored goods" icon="shield" nav={nav} active={active} onChange={setTab}>
      {!gate.approved ? <Alert tone="info" title="Your account is being reviewed">You can register your company after AgriConnect approves your account.</Alert>
        : state.loading ? <LoadingState label="Loading your company…" /> : state.error ? <ErrorState message={state.error} onRetry={load} /> : (
          <>
            {institution?.status === 'SUSPENDED' && <Alert tone="danger" title="Your company is suspended" style={{ marginBottom: 16 }}>{institution.statusNote} You can still confirm payments and handle claims, but not take new business.</Alert>}
            {institution?.status === 'APPROVED' && !canSell && <Alert tone="danger" title="Your licence has expired" style={{ marginBottom: 16 }}>Upload the renewed licence under Company and staff, then contact AgriConnect.</Alert>}
            {active === 'overview' && (
              <>
                <div style={cards}>
                  <StatCard label="Active policies" value={t.active || 0} icon="shield" hint={`${t.endingSoon || 0} end within 30 days`} /><StatCard label="Insured value" value={pkr(t.insuredValue)} icon="wallet" /><StatCard label="Received from customers" value={pkr(t.premiumPaid)} icon="receipt" /><StatCard label="Claims" value={t.claims || 0} icon="flag" hint={`${t.claimsOpen || 0} open`} /><StatCard label="Claims paid" value={pkr(t.claimsPaid)} icon="wallet" /><StatCard label="Products on offer" value={o.productsOnOffer || 0} icon="list" />
                </div>
                <ActionRequired items={todo} />
                {todo.length === 0 && <EmptyState icon="success" title="Nothing is waiting for you" />}
              </>
            )}
            {active === 'quotations' && <Listing title="Quotation requests" icon="document" rows={quotes} map={QUOTE_STATUS} name={(q) => q.request.requestNumber} onOpen={opener('quote')} columns={[
              { key: 'n', header: 'Request', render: (q) => <Two a={q.request.requestNumber} b={who(q)} /> }, { key: 'g', header: 'To insure', render: (q) => <Two a={`${tonnes(q.request.quantityTons)} of ${q.request.commodity}`} b={CATEGORY[q.request.category]} /> }, { key: 'v', header: 'Declared value', render: (q) => <span>{pkr(q.request.declaredValue)}{q.request.valueFlagged && <><br />Check value</>}</span> }, { key: 'c', header: 'Cover', render: (q) => `${day(q.request.coverFrom)} to ${day(q.request.coverTo)}` }, { key: 'status', header: 'Status', render: (q) => <QuoteStatus value={q.status} /> },
            ]} />}
            {active === 'policies' && <Listing title="Policies and applications" icon="shield" rows={policies} map={POLICY_STATUS} name={(p) => p.policyNumber || p.applicationNumber} onOpen={opener('policy')} columns={[
              { key: 'n', header: 'Policy', render: (p) => <Two a={p.policyNumber || p.applicationNumber} b={who(p)} /> }, { key: 'g', header: 'Insured', render: (p) => `${tonnes(p.quantityTons)} of ${p.commodity}` }, { key: 'v', header: 'Insured value', render: (p) => pkr(p.sumInsured) }, { key: 't', header: 'Total', render: (p) => pkr(p.total) }, { key: 'c', header: 'Cover', render: (p) => `${day(p.coverFrom)} to ${day(p.coverTo)}` }, { key: 'status', header: 'Status', render: (p) => <span><PolicyStatus value={p.status} />{p.cancelRequestedAt && ['AWAITING_POLICY', 'ACTIVE'].includes(p.status) && <span style={{ display: 'block', fontSize: 12 }}>Cancellation requested</span>}</span> },
            ]} />}
            {active === 'claims' && <Listing title="Claims" icon="flag" rows={claims} map={CLAIM_STATUS} name={(c) => c.claimNumber} onOpen={opener('claim')} columns={[
              { key: 'n', header: 'Claim', render: (c) => <Two a={c.claimNumber} b={who(c)} /> }, { key: 'p', header: 'Policy', render: (c) => c.policy.policyNumber }, { key: 'i', header: 'What happened', render: (c) => `${RISK[c.incidentType] || c.incidentType}, ${day(c.incidentDate)}` }, { key: 'e', header: 'Estimated loss', render: (c) => pkr(c.estimatedLoss) }, { key: 'status', header: 'Status', render: (c) => <ClaimStatus value={c.status} /> },
            ]} />}
            {active === 'products' && <InsurerProductsTab company={institution} manager={state.memberRole === 'MANAGER'} canSell={canSell} />}
            {active === 'complaints' && <Card><PanelTitle>Complaints</PanelTitle>{complaints.length === 0 ? <EmptyState icon="message" title="No complaints" /> : complaints.map((c) => <Complaint key={c.id} c={c}><div style={{ fontSize: 13, margin: '4px 0 8px' }}>{who(c)}, policy {c.policyNumber}{c.claimNumber && `, claim ${c.claimNumber}`}</div>{c.status === 'OPEN' && <Btn size="sm" onClick={() => setReply(c)} aria-label={`Reply to ${c.complaintNumber}`}>{c.insurerReply ? 'Change reply' : 'Reply'}</Btn>}</Complaint>)}</Card>}
            {active === 'institution' && <InstitutionTab type="INSURER" institution={institution} memberRole={state.memberRole} onChanged={load} />}
          </>
        )}
      {open?.kind === 'quote' && <InsurerQuoteModal key={open.id} id={open.id} decider={decider} canSell={canSell} onClose={done} />}
      {open?.kind === 'policy' && <InsurerPolicyModal key={open.id} id={open.id} decider={decider} canSell={canSell} onClose={done} />}
      {open?.kind === 'claim' && <InsurerClaimModal key={open.id} id={open.id} decider={decider} onClose={done} />}
      {reply && <NoteDialog title={`Reply to ${reply.complaintNumber}`} description={reply.subject} label="Your reply (the customer and AgriConnect see it)" confirmLabel="Send reply" onConfirm={({ reason }) => apiInsurerReplyComplaint(reply.id, reason)} onClose={done} />}
    </PortalLayout>
  );
}

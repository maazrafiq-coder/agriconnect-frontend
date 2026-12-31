// AgriConnect watches loans and settles operational disputes. It cannot change a bank's decision, terms or balance.
import { useCallback, useEffect, useState } from 'react';
import { apiAdminLoanApplication, apiAdminLoanOverview, apiAdminLoanWarehouses, apiAdminResolveLoanDispute, apiAdminSetAccreditation, apiAdminStockProblems } from '../../lib/api';
import { describeError } from '../../lib/errors';
import { PLEDGE_STATUS, day, pkr } from '../../lib/loans';
import { Alert, Btn, Card, ConfirmDialog, DataTable, EmptyState, ErrorState, LoadingState, Modal, StatCard, Tabs } from '../ui';
import { ApplicationStatus, Balances, Disputes, Facts, Heading, Input, Ledger, LoanFacts, LoanStatus, Payments, Schedule, Status, Timeline } from '../loans/shared';

const name = (x) => x.borrower?.profile?.businessName || x.borrower?.profile?.fullName || 'Borrower';

function Record({ id, onClose }) {
  const [state, setState] = useState({});
  const [resolving, setResolving] = useState(null);
  const load = useCallback(() => apiAdminLoanApplication(id).then((d) => setState({ d })).catch((e) => setState({ error: describeError(e).message })), [id]);
  useEffect(() => { load(); }, [load]);
  if (!state.d) return <Modal title="Loan" onClose={onClose} width={860}>{state.error ? <ErrorState message={state.error} onRetry={load} /> : <LoadingState />}</Modal>;
  const { application: a, loan } = state.d;
  return (
    <Modal title={loan ? `Loan ${loan.loanNumber}` : `Application ${a.applicationNumber}`} onClose={onClose} width={880}>
      <div style={{ marginBottom: 12 }}>{loan ? <LoanStatus value={loan.status} /> : <ApplicationStatus value={a.status} />}</div>
      <Facts rows={[['Bank', a.institution.name], ['Borrower', a.borrower?.profile?.fullName], ['Requested', pkr(a.requestedAmount)], a.approvedAmount != null ? ['Approved', pkr(a.approvedAmount)] : null, ['Goods', `${a.collateralTons} tons of ${a.receipt.commodity}`], ['Warehouse', a.receipt.warehouse.name], ['Receipt', a.receipt.receiptNumber]]} />
      {loan && <><Heading>Balance</Heading><Balances loan={loan} /><Heading>Loan details</Heading><LoanFacts loan={loan} />
        {loan.disputes.length > 0 && <><Heading>Disputes</Heading><Disputes disputes={loan.disputes} action={(d) => <Btn size="sm" onClick={() => setResolving(d)}>Resolve</Btn>} /></>}
        <Heading>Payments</Heading><Payments payments={loan.payments.map((p) => ({ ...p, documents: [] }))} /><Heading>Repayment schedule</Heading><Schedule rows={loan.schedule} structure={loan.structure} />{loan.entries.length > 0 && <><Heading>Account history</Heading><Ledger entries={loan.entries} structure={loan.structure} /></>}</>}
      <Heading>Progress</Heading><Timeline events={a.events} />
      {resolving && <ResolveDispute dispute={resolving} onClose={() => { setResolving(null); load(); }} />}
    </Modal>
  );
}
const ResolveDispute = ({ dispute, onClose }) => <ConfirmDialog title="Resolve dispute" rows={[{ label: 'Subject', value: dispute.subject }]} consequences={['The bank and the borrower see your outcome.', 'This does not change the loan terms or balance.']} reasonLabel="Outcome" reasonRequired confirmLabel="Resolve" onConfirm={({ reason }) => apiAdminResolveLoanDispute(dispute.id, reason)} onClose={onClose} />;

export default function AdminEloan({ focusId }) {
  const [state, setState] = useState({ loading: true });
  const [tab, setTab] = useState('loans');
  const [open, setOpen] = useState(focusId || null);
  const [resolving, setResolving] = useState(null);
  const [accredit, setAccredit] = useState(null);
  const load = useCallback(() => Promise.all([apiAdminLoanOverview(), apiAdminLoanWarehouses(), apiAdminStockProblems()]).then(([o, warehouses, problems]) => setState({ o, warehouses: warehouses || [], problems: problems || [] })).catch((e) => setState({ error: describeError(e).message })), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (focusId) setOpen(focusId); }, [focusId]);
  if (state.loading) return <LoadingState label="Loading loans…" />;
  if (state.error) return <ErrorState message={state.error} onRetry={load} />;
  const { totals: t = {}, loans = [], applications = [], disputes = [], pledges = [] } = state.o || {};
  const table = (label, rows, columns, icon = 'bank') => (rows.length ? <DataTable ariaLabel={label} rows={rows} columns={columns} /> : <EmptyState icon={icon} title={`No ${label.toLowerCase()}`} />);
  const openBtn = (id, n) => <Btn size="sm" variant="ghost" onClick={() => setOpen(id)} aria-label={`Open ${n}`}>Open</Btn>;
  const overdue = loans.filter((l) => l.overdueAmount > 0 && l.status !== 'SETTLED');
  const loanCols = [{ key: 'loanNumber', header: 'Loan', render: (l) => <span><strong>{l.loanNumber}</strong><br />{name(l)}</span> }, { key: 'bank', header: 'Bank', render: (l) => l.institution.name }, { key: 'principal', header: 'Amount', render: (l) => pkr(l.principal) }, { key: 'out', header: 'Outstanding', render: (l) => pkr(l.outstanding.total) }, { key: 'od', header: 'Overdue', render: (l) => (l.overdueAmount > 0 ? `${pkr(l.overdueAmount)}, ${l.overdueDays} days` : '—') }, { key: 'status', header: 'Status', render: (l) => <LoanStatus value={l.status} /> }, { key: 'go', header: 'Actions', hideHeader: true, render: (l) => openBtn(l.applicationId, l.loanNumber) }];
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 12, marginBottom: 18 }}>
        <StatCard label="Outstanding" value={pkr(t.outstanding)} icon="wallet" /><StatCard label="Disbursed" value={pkr(t.disbursed)} icon="bank" /><StatCard label="Overdue" value={pkr(t.overdue)} icon="warning" tone={t.overdue > 0 ? 'danger' : undefined} hint={`${t.overdueLoans || 0} loans`} /><StatCard label="Active loans" value={t.activeLoans || 0} icon="list" /><StatCard label="Goods pledged" value={`${t.pledgedTons || 0} tons`} icon="warehouse" /><StatCard label="Open disputes" value={t.openDisputes || 0} icon="flag" />
      </div>
      <Tabs active={tab} onChange={setTab} tabs={[['loans', `Loans (${loans.length})`], ['overdue', `Overdue (${overdue.length})`], ['applications', `Applications (${applications.length})`], ['pledges', `Pledged goods (${pledges.length})`], ['disputes', `Disputes (${disputes.filter((d) => d.status === 'OPEN').length})`], ['warehouses', 'Warehouses'], ['stock', `Stock problems (${state.problems.length})`]]} />
      <Card style={{ marginTop: 14 }}>
        {tab === 'loans' && table('Loans', loans, loanCols)}{tab === 'overdue' && table('Overdue loans', overdue, loanCols, 'success')}
        {tab === 'applications' && table('Applications', applications, [{ key: 'applicationNumber', header: 'Application', render: (a) => <span><strong>{a.applicationNumber}</strong><br />{name(a)}</span> }, { key: 'bank', header: 'Bank', render: (a) => a.institution.name }, { key: 'amt', header: 'Requested', render: (a) => pkr(a.requestedAmount) }, { key: 'submittedAt', header: 'Submitted', render: (a) => day(a.submittedAt), nowrap: true }, { key: 'status', header: 'Status', render: (a) => <ApplicationStatus value={a.status} /> }, { key: 'go', header: 'Actions', hideHeader: true, render: (a) => openBtn(a.id, a.applicationNumber) }])}
        {tab === 'pledges' && table('Pledged goods', pledges, [{ key: 'goods', header: 'Goods', render: (p) => `${p.quantityTons} tons of ${p.receipt.commodity}` }, { key: 'wh', header: 'Warehouse', render: (p) => p.warehouse.name }, { key: 'receipt', header: 'Receipt', render: (p) => p.receipt.receiptNumber }, { key: 'bank', header: 'Bank' }, { key: 'borrower', header: 'Depositor' }, { key: 'status', header: 'Status', render: (p) => <Status map={PLEDGE_STATUS} value={p.status} /> }, { key: 'go', header: 'Actions', hideHeader: true, render: (p) => openBtn(p.applicationId, p.applicationNumber) }], 'warehouse')}
        {tab === 'disputes' && table('Disputes', disputes, [{ key: 'subject', header: 'Dispute', render: (d) => <span><strong>{d.subject}</strong><br />{d.description}</span> }, { key: 'loan', header: 'Loan', render: (d) => <span>{d.loan.loanNumber}<br />{d.loan.institution.name}</span> }, { key: 'createdAt', header: 'Raised', render: (d) => day(d.createdAt), nowrap: true }, { key: 'status', header: 'Status', render: (d) => (d.status === 'OPEN' ? 'Open' : `Resolved: ${d.resolution}`) }, { key: 'go', header: 'Actions', hideHeader: true, render: (d) => <span style={{ display: 'flex', gap: 6 }}>{openBtn(d.loan.applicationId, d.loan.loanNumber)}{d.status === 'OPEN' && <Btn size="sm" onClick={() => setResolving(d)}>Resolve</Btn>}</span> }], 'flag')}
        {tab === 'warehouses' && <><p style={{ fontSize: 13, margin: '0 0 12px' }}>Banks can require an accredited warehouse. Record accreditation only after you have seen the certificate.</p>{table('Warehouses', state.warehouses, [{ key: 'name', header: 'Warehouse', render: (w) => `${w.name}, ${w.city}` }, { key: 'v', header: 'Verified', render: (w) => (w.isVerified ? 'Yes' : 'No') }, { key: 'accreditationNumber', header: 'Accreditation', render: (w) => (w.accreditationNumber ? `${w.accreditationNumber}, until ${day(w.accreditationExpiresAt)}` : 'None') }, { key: 'go', header: 'Actions', hideHeader: true, render: (w) => <Btn size="sm" variant="ghost" onClick={() => setAccredit(w)} aria-label={`Change accreditation of ${w.name}`}>Change</Btn> }], 'warehouse')}</>}
        {tab === 'stock' && <>{state.problems.length > 0 && <Alert tone="warn" style={{ marginBottom: 12 }}>These receipts do not add up. Check each one with the warehouse before its goods are used for a loan or sale.</Alert>}{table('Stock problems', state.problems, [{ key: 'receiptNumber', header: 'Receipt' }, { key: 'warehouse', header: 'Warehouse' }, { key: 'commodity', header: 'Commodity' }, { key: 'receivedTons', header: 'Received', render: (r) => `${r.receivedTons} tons` }, { key: 'balanceTons', header: 'In store', render: (r) => `${r.balanceTons} tons` }, { key: 'heldTons', header: 'On hold', render: (r) => `${r.heldTons} tons` }, { key: 'problem', header: 'Problem' }], 'success')}</>}
      </Card>
      {open && <Record id={open} onClose={() => { setOpen(null); load(); }} />}
      {resolving && <ResolveDispute dispute={resolving} onClose={() => { setResolving(null); load(); }} />}
      {accredit && <ConfirmDialog title={`Accreditation: ${accredit.name}`} description="Leave both empty to remove it." confirmLabel="Save" initialState={{ n: accredit.accreditationNumber || '', d: accredit.accreditationExpiresAt?.slice(0, 10) || '' }} renderFields={(s, set) => <><Input id="ac-n" label="Certificate number" value={s.n} onChange={(v) => set({ n: v })} maxLength={80} /><Input id="ac-d" label="Valid until" type="date" value={s.d} onChange={(v) => set({ d: v })} /></>} validate={(s) => (!!s.n.trim() !== !!s.d ? 'Enter both the number and the date.' : null)} onConfirm={({ state: s }) => apiAdminSetAccreditation(accredit.id, s.n.trim() ? { accreditationNumber: s.n.trim(), accreditationExpiresAt: s.d } : {})} onClose={() => { setAccredit(null); load(); }} />}
    </div>
  );
}

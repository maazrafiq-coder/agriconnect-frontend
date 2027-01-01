import { useCallback, useEffect, useState } from 'react';
import { apiBankApplications, apiBankLoans, apiGetMyInstitution } from '../lib/api';
import { describeError } from '../lib/errors';
import { useDeepLink } from '../lib/deeplink';
import BankDepositsTab from '../components/auctions/BankDepositsTab';
import { useApprovalGate } from '../context/ApprovalGate';
import { APPLICATION_STATUS, LOAN_STATUS, day, pkr } from '../lib/loans';
import { ActionRequired, Alert, Btn, Card, DataTable, EmptyState, ErrorState, LoadingState, PanelTitle, PortalLayout, StatCard } from '../components/ui';
import { ApplicationStatus, LoanStatus } from '../components/loans/shared';
import InstitutionTab from '../components/bank/InstitutionTab';
import BankProductsTab from '../components/bank/BankProductsTab';
import BankApplicationModal from '../components/bank/BankApplicationModal';
import BankLoanModal from '../components/bank/BankLoanModal';
import { inputStyle } from '../components/ui/formStyles';

const borrower = (r) => r.borrower?.profile?.businessName || r.borrower?.profile?.fullName || 'Borrower';
const Filter = ({ id, value, onChange, map, skip = [] }) => <select id={id} aria-label="Filter by status" value={value} onChange={(e) => onChange(e.target.value)} style={{ ...inputStyle, width: 'auto' }}><option value="">All statuses</option>{Object.entries(map).filter(([k]) => !skip.includes(k)).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>;

export default function BankPortal() {
  const gate = useApprovalGate();
  const [tab, setTab] = useState('overview');
  const [state, setState] = useState({ loading: true });
  const [appFilter, setAppFilter] = useState('');
  const [loanFilter, setLoanFilter] = useState('');
  const [openApp, setOpenApp] = useState(null);
  const [openLoan, setOpenLoan] = useState(null);
  const load = useCallback(async () => {
    try {
      const mine = await apiGetMyInstitution();
      const live = ['APPROVED', 'SUSPENDED'].includes(mine?.institution?.status);
      const [applications, book] = live ? await Promise.all([apiBankApplications(), apiBankLoans()]) : [[], {}];
      setState({ institution: mine?.institution || null, memberRole: mine?.memberRole, live, applications, loans: book.loans || [], totals: book.totals || {} });
    } catch (e) { setState({ error: describeError(e).message }); }
  }, []);
  useEffect(() => { if (gate.approved) load(); else setState({}); }, [load, gate.approved]);
  const { institution, live, applications = [], loans = [], totals: t = {} } = state;
  const deepLink = useDeepLink({ validTabs: ['overview', 'applications', 'loans', 'products', 'deposits', 'institution'], setTab });
  const { type, id, tab: linkTab } = deepLink.params;
  useEffect(() => { // loan notifications name the application
    if (type !== 'loan' || !id || !live) return;
    const loan = loans.find((l) => l.applicationId === id);
    if (loan && linkTab === 'loans') setOpenLoan(loan.id); else setOpenApp(id);
  }, [type, id, linkTab, live]); // eslint-disable-line react-hooks/exhaustive-deps

  const decider = ['APPROVER', 'MANAGER'].includes(state.memberRole);
  const canLend = institution?.status === 'APPROVED' && new Date(institution.licenceExpiresAt) > new Date();
  const toReview = applications.filter((a) => ['SUBMITTED', 'UNDER_REVIEW'].includes(a.status)).length;
  const nav = live ? [{ id: 'overview', label: 'Overview', icon: 'dashboard' }, { id: 'applications', label: 'Applications', icon: 'checklist', badge: toReview }, { id: 'loans', label: 'Loans', icon: 'bank', badge: t.paymentsToVerify }, { id: 'products', label: 'Products', icon: 'list' }, { id: 'deposits', label: 'Auction deposits', icon: 'wallet' }, { id: 'institution', label: 'Bank and staff', icon: 'building' }] : [{ id: 'institution', label: 'Bank details', icon: 'building' }];
  const active = live ? tab : 'institution';
  const go = (x, f) => { setTab(x); f?.(); };
  const todo = [
    toReview > 0 && { key: 'r', icon: 'checklist', text: `${toReview} application${toReview > 1 ? 's' : ''} to review`, cta: 'Review', go: () => go('applications', () => setAppFilter('')) },
    t.paymentsToVerify > 0 && { key: 'p', icon: 'wallet', text: `${t.paymentsToVerify} payment${t.paymentsToVerify > 1 ? 's' : ''} to verify`, cta: 'Open loans', go: () => go('loans', () => setLoanFilter('')) },
    ...loans.filter((l) => l.status === 'DISBURSEMENT_PREPARED').map((l) => ({ key: l.id, icon: 'wallet', text: `${l.loanNumber}: disbursement waiting for a second person`, cta: 'Open', go: () => setOpenLoan(l.id) })),
    ...loans.filter((l) => l.status === 'AWAITING_DISBURSEMENT' && l.pledge?.status === 'PLEDGED').map((l) => ({ key: l.id, icon: 'bank', text: `${l.loanNumber}: ready to disburse`, cta: 'Open', go: () => setOpenLoan(l.id) })),
    ...loans.filter((l) => l.settlementPreparedAt && l.status !== 'SETTLED').map((l) => ({ key: `s${l.id}`, icon: 'success', text: `${l.loanNumber}: settlement waiting for a second person`, cta: 'Open', go: () => setOpenLoan(l.id) })),
  ].filter(Boolean);
  const shownApps = applications.filter((a) => !appFilter || a.status === appFilter);
  const shownLoans = loans.filter((l) => !loanFilter || l.status === loanFilter);
  const done = () => { setOpenApp(null); setOpenLoan(null); load(); };

  return (
    <PortalLayout title={institution?.name || 'Bank Portal'} description="Financing against goods stored in AgriConnect warehouses" icon="bank" nav={nav} active={active} onChange={setTab}>
      {!gate.approved ? <Alert tone="info" title="Your account is being reviewed">You can register your bank after AgriConnect approves your account.</Alert>
        : state.loading ? <LoadingState label="Loading your bank…" /> : state.error ? <ErrorState message={state.error} onRetry={load} /> : (
          <>
            {institution?.status === 'SUSPENDED' && <Alert tone="danger" title="Your bank is suspended" style={{ marginBottom: 16 }}>{institution.statusNote} You can still record payments and settle existing loans, but not lend.</Alert>}
            {institution?.status === 'APPROVED' && !canLend && <Alert tone="danger" title="Your licence has expired" style={{ marginBottom: 16 }}>Upload the renewed licence under Bank and staff, then contact AgriConnect.</Alert>}
            {active === 'overview' && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: 12, marginBottom: 20 }}>
                  <StatCard label="Outstanding" value={pkr(t.outstanding)} icon="wallet" /><StatCard label="Disbursed" value={pkr(t.disbursed)} icon="bank" /><StatCard label="Overdue" value={pkr(t.overdue)} icon="warning" tone={t.overdue > 0 ? 'danger' : undefined} hint={`${t.overdueLoans || 0} loans`} />
                  <StatCard label="Active loans" value={t.activeLoans || 0} icon="list" /><StatCard label="In default" value={t.defaultedLoans || 0} icon="flag" /><StatCard label="Goods pledged" value={`${t.pledgedTons || 0} tons`} icon="warehouse" />
                </div>
                <ActionRequired items={todo} />
              </>
            )}
            {active === 'applications' && (
              <Card>
                <PanelTitle action={<Filter id="bf-app" value={appFilter} onChange={setAppFilter} map={APPLICATION_STATUS} skip={['DRAFT']} />}>Applications</PanelTitle>
                {shownApps.length === 0 ? <EmptyState icon="checklist" title="No applications" /> : <DataTable ariaLabel="Applications" rows={shownApps} columns={[
                  { key: 'applicationNumber', header: 'Application', render: (a) => <span><strong>{a.applicationNumber}</strong><br />{borrower(a)}</span> }, { key: 'goods', header: 'Goods', render: (a) => `${a.collateralTons} tons of ${a.receipt.commodity}` }, { key: 'requestedAmount', header: 'Requested', render: (a) => pkr(a.requestedAmount) },
                  { key: 'submittedAt', header: 'Submitted', render: (a) => day(a.submittedAt), nowrap: true }, { key: 'status', header: 'Status', render: (a) => <ApplicationStatus value={a.status} /> }, { key: 'go', header: 'Actions', hideHeader: true, render: (a) => <Btn size="sm" variant="ghost" onClick={() => setOpenApp(a.id)} aria-label={`Open application ${a.applicationNumber}`}>Open</Btn> },
                ]} />}
              </Card>
            )}
            {active === 'loans' && (
              <Card>
                <PanelTitle action={<Filter id="bf-loan" value={loanFilter} onChange={setLoanFilter} map={LOAN_STATUS} />}>Loans</PanelTitle>
                {shownLoans.length === 0 ? <EmptyState icon="bank" title="No loans" /> : <DataTable ariaLabel="Loans" rows={shownLoans} columns={[
                  { key: 'loanNumber', header: 'Loan', render: (l) => <span><strong>{l.loanNumber}</strong><br />{borrower(l)}</span> }, { key: 'principal', header: 'Amount', render: (l) => pkr(l.principal) }, { key: 'out', header: 'Outstanding', render: (l) => pkr(l.outstanding.total) }, { key: 'overdue', header: 'Overdue', render: (l) => (l.overdueAmount > 0 ? <strong>{pkr(l.overdueAmount)}</strong> : '—') },
                  { key: 'next', header: 'Next payment', render: (l) => (l.nextPayment ? day(l.nextPayment.dueDate) : '—'), nowrap: true }, { key: 'status', header: 'Status', render: (l) => <span><LoanStatus value={l.status} />{l.paymentsToVerify > 0 && <span style={{ display: 'block', fontSize: 12 }}>{l.paymentsToVerify} to verify</span>}</span> }, { key: 'go', header: 'Actions', hideHeader: true, render: (l) => <Btn size="sm" variant="ghost" onClick={() => setOpenLoan(l.id)} aria-label={`Open loan ${l.loanNumber}`}>Open</Btn> },
                ]} />}
              </Card>
            )}
            {active === 'products' && <BankProductsTab bank={institution} manager={state.memberRole === 'MANAGER'} canLend={canLend} />}
            {active === 'deposits' && <BankDepositsTab decider={decider} />}
            {active === 'institution' && <InstitutionTab institution={institution} memberRole={state.memberRole} onChanged={load} />}
          </>
        )}
      {openApp && <BankApplicationModal applicationId={openApp} decider={decider} canLend={canLend} onClose={done} onOpenLoan={(a) => { setOpenApp(null); setOpenLoan(a.loan.id); }} />}
      {openLoan && <BankLoanModal loanId={openLoan} decider={decider} canLend={canLend} onClose={done} />}
    </PortalLayout>
  );
}

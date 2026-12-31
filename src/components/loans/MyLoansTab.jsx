import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiGetLoanProducts, apiGetMyLoans } from '../../lib/api';
import { describeError } from '../../lib/errors';
import { ActionRequired, Btn, Card, DataTable, EmptyState, ErrorState, LoadingState, PanelTitle, StatCard } from '../ui';
import T from '../../theme';
import { day, pkr } from '../../lib/loans';
import { ApplicationStatus, LoanStatus } from './shared';
import LoanRecordModal from './LoanRecordModal';
import LoanApplyModal from './LoanApplyModal';

export default function MyLoansTab({ focusId }) {
  const navigate = useNavigate();
  const [state, setState] = useState({ loading: true });
  const [openId, setOpenId] = useState(null);
  const [draft, setDraft] = useState(null); // { app, products }
  const load = useCallback(() => apiGetMyLoans().then((d) => setState({ data: d })).catch((e) => setState({ error: describeError(e).message })), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (focusId) setOpenId(focusId); }, [focusId]);

  if (state.loading) return <LoadingState label="Loading your loans…" />;
  if (state.error) return <ErrorState message={state.error} onRetry={load} />;
  const { totals: t = {}, applications = [], loans = [] } = state.data || {};
  const others = applications.filter((a) => !a.loan);
  const todo = [
    ...applications.filter((a) => a.status === 'INFO_REQUESTED').map((a) => ({ key: a.id, icon: 'message', text: `${a.institution.name} needs more information on ${a.applicationNumber}`, cta: 'Reply', go: () => setOpenId(a.id) })),
    ...applications.filter((a) => a.status === 'APPROVED').map((a) => ({ key: a.id, icon: 'document', text: `${a.applicationNumber} is approved. Read and accept the agreement by ${day(a.approvalValidUntil)}`, cta: 'Open', go: () => setOpenId(a.id) })),
    ...loans.filter((l) => l.overdueAmount > 0 && l.status !== 'SETTLED').map((l) => ({ key: l.id, icon: 'warning', text: `${pkr(l.overdueAmount)} is overdue on ${l.loanNumber}`, cta: 'View loan', go: () => setOpenId(l.applicationId) })),
    ...loans.filter((l) => l.status === 'ACTIVE' && !l.borrowerConfirmedAt).map((l) => ({ key: `r${l.id}`, icon: 'wallet', text: `Confirm that ${pkr(l.principal)} from ${l.institution.name} arrived`, cta: 'Confirm', go: () => setOpenId(l.applicationId) })),
  ];
  const continueDraft = async (app) => {
    const { products = [] } = await apiGetLoanProducts().catch(() => ({}));
    setOpenId(null);
    if (products.some((p) => p.id === app.productId)) setDraft({ app, products }); else navigate('/loans');
  };

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 12, marginBottom: 20 }}>
        <StatCard label="Outstanding" value={pkr(t.outstanding)} icon="wallet" /><StatCard label="Next payments" value={pkr(t.upcoming)} icon="calendar" /><StatCard label="Overdue" value={pkr(t.overdue)} icon="warning" tone={t.overdue > 0 ? 'danger' : undefined} />
        <StatCard label="Total borrowed" value={pkr(t.borrowed)} icon="bank" /><StatCard label="Total repaid" value={pkr(t.repaid)} icon="success" />
        <StatCard label="Applied / approved" value={`${t.applied || 0} / ${t.approved || 0}`} icon="checklist" /><StatCard label="Active / settled" value={`${t.active || 0} / ${t.settled || 0}`} icon="list" />
      </div>
      <ActionRequired items={todo} />
      <Card style={{ marginBottom: 20 }}>
        <PanelTitle action={<Btn size="sm" onClick={() => navigate('/loans')}>Apply for a loan</Btn>}>My loans</PanelTitle>
        {loans.length === 0 ? <EmptyState icon="bank" title="No loans yet" subtitle="Use goods stored in an AgriConnect warehouse as security for a bank loan." /> : (
          <DataTable ariaLabel="My loans" rows={loans} rowProps={(l) => ({ 'data-focus-id': l.applicationId })} columns={[
            { key: 'loanNumber', header: 'Loan', render: (l) => <span><strong>{l.loanNumber}</strong><br /><span style={{ color: T.muted, fontSize: 12 }}>{l.institution.name}, {l.productName}</span></span> },
            { key: 'principal', header: 'Amount', render: (l) => pkr(l.principal) }, { key: 'outstanding', header: 'Outstanding', render: (l) => <strong>{pkr(l.outstanding.total)}</strong> },
            { key: 'next', header: 'Next payment', render: (l) => (l.nextPayment ? `${pkr(l.nextPayment.amount)}, ${day(l.nextPayment.dueDate)}` : '—') }, { key: 'maturityDate', header: 'Matures', render: (l) => day(l.maturityDate), nowrap: true },
            { key: 'status', header: 'Status', render: (l) => <LoanStatus value={l.status} /> }, { key: 'go', header: 'Actions', hideHeader: true, render: (l) => <Btn size="sm" variant="ghost" onClick={() => setOpenId(l.applicationId)} aria-label={`Open loan ${l.loanNumber}`}>Open</Btn> },
          ]} />
        )}
      </Card>
      {others.length > 0 && (
        <Card>
          <PanelTitle>Applications</PanelTitle>
          <DataTable ariaLabel="Loan applications" rows={others} rowProps={(a) => ({ 'data-focus-id': a.id })} columns={[
            { key: 'applicationNumber', header: 'Application', render: (a) => <span><strong>{a.applicationNumber}</strong><br /><span style={{ color: T.muted, fontSize: 12 }}>{a.institution.name}</span></span> },
            { key: 'goods', header: 'Goods', render: (a) => `${a.collateralTons} tons of ${a.receipt.commodity}` }, { key: 'requestedAmount', header: 'Requested', render: (a) => pkr(a.requestedAmount) }, { key: 'approvedAmount', header: 'Approved', render: (a) => (a.approvedAmount != null ? pkr(a.approvedAmount) : '—') },
            { key: 'status', header: 'Status', render: (a) => <ApplicationStatus value={a.status} /> }, { key: 'go', header: 'Actions', hideHeader: true, render: (a) => <Btn size="sm" variant="ghost" onClick={() => setOpenId(a.id)} aria-label={`Open application ${a.applicationNumber}`}>Open</Btn> },
          ]} />
        </Card>
      )}
      {openId && <LoanRecordModal applicationId={openId} onContinue={continueDraft} onClose={() => { setOpenId(null); load(); }} />}
      {draft && <LoanApplyModal products={draft.products} draft={draft.app} onClose={() => { setDraft(null); load(); }} />}
    </div>
  );
}

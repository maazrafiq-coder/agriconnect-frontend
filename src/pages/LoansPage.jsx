// Public: what approved banks offer. Farmers and traders can apply from here.
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiGetLoanProducts } from '../lib/api';
import { describeError } from '../lib/errors';
import { useAuth } from '../context/AuthContext';
import { useApprovalGate } from '../context/ApprovalGate';
import { Alert, Badge, Btn, Card, DataTable, EmptyState, ErrorState, LoadingState, Modal, PageHeader } from '../components/ui';
import { Check, Facts, Heading } from '../components/loans/shared';
import LoanApplyModal from '../components/loans/LoanApplyModal';
import { BORROWER_ROLES } from '../lib/roles';
import { costWord, feeLabel, pkr, repaymentLabel, structureLabel } from '../lib/loans';
import T from '../theme';

const title = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase());

export default function LoansPage() {
  const { user } = useAuth();
  const gate = useApprovalGate();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [state, setState] = useState({ loading: true });
  const [bank, setBank] = useState('');
  const [compare, setCompare] = useState([]);
  const [showCompare, setShowCompare] = useState(false);
  const [detail, setDetail] = useState(null);
  const [applying, setApplying] = useState(null);
  const load = useCallback(() => { setState({ loading: true }); apiGetLoanProducts().then((r) => setState({ enabled: !!r.enabled, products: r.products || [] })).catch((e) => setState({ error: describeError(e).message })); }, []);
  useEffect(() => { load(); }, [load]);

  const canBorrow = !user || BORROWER_ROLES.includes(user.role);
  const products = state.products || [];
  const banks = [...new Map(products.map((p) => [p.institution.id, p.institution.name]))];
  const shown = products.filter((p) => !bank || p.institution.id === bank);
  const apply = gate((p) => setApplying(p), 'apply for a loan');
  const facts = (p) => [
    ['Finances', `Up to ${p.financingPct}% of the goods' value`], ['Amount', `${pkr(p.minAmount)} to ${pkr(p.maxAmount)}`], [`${costWord(p.structure)} rate`, `${p.annualRatePct}% a year`], ['Tenure', `${p.minTenureMonths} to ${p.maxTenureMonths} months`], ['Repayment', repaymentLabel(p)], ['Fees', feeLabel(p)],
  ];

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '28px 20px 56px' }}>
      <PageHeader icon="bank" title="eLoan" description="Borrow from a bank against goods you store in an AgriConnect warehouse." actions={user && BORROWER_ROLES.includes(user.role) && <Btn variant="ghost" onClick={() => navigate('/seller?tab=loans')}>My loans</Btn>} />
      {state.loading && <LoadingState label="Loading bank products…" />}
      {state.error && <ErrorState message={state.error} onRetry={load} />}
      {state.enabled === false && <EmptyState icon="bank" title="eLoan is not open yet" subtitle="Financing products will appear here once banks join AgriConnect." />}
      {state.enabled && products.length === 0 && <EmptyState icon="bank" title="No products yet" subtitle="No bank has published a financing product yet. Please check again later." />}
      {state.enabled && products.length > 0 && (
        <>
          <Alert tone="info" style={{ marginBottom: 18 }}>The bank decides on every loan and sends the money to you directly. AgriConnect does not lend, collect or hold money.</Alert>
          {!canBorrow && <Alert tone="warn" style={{ marginBottom: 18 }}>Loans are open to farmer and trader accounts.</Alert>}
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 16 }}>
            <label htmlFor="loans-bank" style={{ fontSize: 13, fontWeight: 600 }}>Bank</label>
            <select id="loans-bank" value={bank} onChange={(e) => setBank(e.target.value)} style={{ padding: '9px 12px', border: `1px solid ${T.borderStrong}`, borderRadius: 8, fontSize: 14, fontFamily: 'inherit', background: T.white }}><option value="">All banks</option>{banks.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
            {compare.length > 1 && <Btn variant="secondary" onClick={() => setShowCompare(true)}>Compare {compare.length} products</Btn>}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(330px,100%),1fr))', gap: 16 }}>
            {shown.map((p) => (
              <Card key={p.id} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}><div><h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: T.green }}>{p.name}</h2><div style={{ fontSize: 13, color: T.muted }}>{p.institution.name}</div></div><Badge label={p.structure === 'ISLAMIC' ? 'Islamic' : 'Conventional'} type="gray" /></div>
                <Facts rows={facts(p)} />
                <div style={{ marginTop: 'auto' }}>
                  <Check checked={compare.includes(p.id)} label="Compare" onChange={(on) => setCompare((c) => (on ? [...c, p.id].slice(-3) : c.filter((x) => x !== p.id)))} />
                  <div style={{ display: 'flex', gap: 8 }}><Btn variant="ghost" onClick={() => setDetail(p)} aria-label={`Details of ${p.name}`}>Details</Btn>{canBorrow && <Btn onClick={() => apply(p)} aria-label={`Apply for ${p.name}`}>Apply</Btn>}</div>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
      {detail && (
        <Modal title={detail.name} onClose={() => setDetail(null)} width={620}>
          <p style={{ fontSize: 13, color: T.muted, margin: '0 0 12px' }}>{detail.institution.name}. {structureLabel(detail)}.</p>
          {detail.description && <p style={{ fontSize: 14, whiteSpace: 'pre-wrap' }}>{detail.description}</p>}
          <Facts rows={[...facts(detail), ['Goods accepted', detail.eligibleCommodities.map(title).join(', ')], ['Open to', detail.eligibleRoles.map((r) => (r === 'FARMER' ? 'Farmers' : 'Traders')).join(', ')], ['Insurance', detail.insuranceRequired ? 'Required' : 'Not required'],
            ['Warehouse', [detail.requiresVerifiedWarehouse && 'verified', detail.requiresAccreditedWarehouse && 'accredited'].filter(Boolean).join(' and ') || 'Any AgriConnect warehouse'], ['Electronic receipt (EWR)', detail.requiresEwr && 'Required']]} />
          {[['Who can apply', detail.eligibilityCriteria], ['Documents', detail.requiredDocuments.join(', ')], ['Insurance terms', detail.insuranceTerms], ['Paying early', detail.earlySettlementTerms], ['Paying late', detail.lateChargeTerms]].filter(([, v]) => v).map(([k, v]) => <div key={k}><Heading>{k}</Heading><p style={{ fontSize: 13, whiteSpace: 'pre-wrap', margin: 0 }}>{v}</p></div>)}
        </Modal>
      )}
      {showCompare && (
        <Modal title="Compare products" onClose={() => setShowCompare(false)} width={860}>
          <DataTable ariaLabel="Product comparison" rowKey={(r) => r.id} rows={products.filter((p) => compare.includes(p.id))} columns={[
            { key: 'name', header: 'Product', render: (p) => <span><strong>{p.name}</strong><br />{p.institution.name}</span> }, { key: 'type', header: 'Type', render: structureLabel }, ...facts(products[0]).map(([k], i) => ({ key: k, header: i === 2 ? 'Rate' : k, render: (p) => facts(p)[i][1] })), { key: 'ins', header: 'Insurance', render: (p) => (p.insuranceRequired ? 'Required' : 'No') },
          ]} />
        </Modal>
      )}
      {applying && <LoanApplyModal products={products} productId={applying.id} receiptId={params.get('receipt') || ''} onClose={(id) => { setApplying(null); if (id) navigate('/seller?tab=loans'); }} />}
    </div>
  );
}

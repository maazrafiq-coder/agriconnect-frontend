// Public: what approved insurers offer. Approved buyers and sellers can ask for quotations and manage their cover here.
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiGetInsuranceProducts } from '../lib/api';
import { describeError } from '../lib/errors';
import { useAuth } from '../context/AuthContext';
import { useApprovalGate } from '../context/ApprovalGate';
import { useDeepLink } from '../lib/deeplink';
import { INSURANCE_ROLES } from '../lib/roles';
import { CATEGORY, SEASON, indicative, list, pkr, riskNames, structureName } from '../lib/insurance';
import { Alert, Badge, Btn, Card, DataTable, EmptyState, ErrorState, LoadingState, Modal, PageHeader, Tabs } from '../components/ui';
import { Check, CoverText, Facts, Heading, Select, Text } from '../components/insurance/shared';
import RequestQuotesModal from '../components/insurance/RequestQuotesModal';
import MyInsurance from '../components/insurance/MyInsurance';
import T from '../theme';

const facts = (p) => [['Covers', riskNames(p.risks, p.otherRisks)], ['Insured value', `${pkr(p.minSumInsured)} to ${pkr(p.maxSumInsured)}`], ['Length of cover', `${p.minDays} to ${p.maxDays} days`], ['Price', indicative(p)], ['Deductible', p.deductible]];

export default function InsurancePage() {
  const { user } = useAuth();
  const gate = useApprovalGate();
  const [params] = useSearchParams();
  const allowed = !!user && INSURANCE_ROLES.includes(user.role);
  const mine = allowed && gate.approved;
  const [tab, setTab] = useState('products');
  const link = useDeepLink({ validTabs: ['products', 'my'], setTab });
  const [state, setState] = useState({ loading: true });
  const [filter, setFilter] = useState({ category: CATEGORY[params.get('category')] ? params.get('category') : '', insurer: '' });
  const [compare, setCompare] = useState([]);
  const [showCompare, setShowCompare] = useState(false);
  const [detail, setDetail] = useState(null);
  const [asking, setAsking] = useState(null);
  const [version, setVersion] = useState(0);
  const load = useCallback(() => { setState({ loading: true }); apiGetInsuranceProducts().then((r) => setState({ ...r, enabled: !!r.enabled, products: r.products || [] })).catch((e) => setState({ error: describeError(e).message })); }, []);
  useEffect(() => { load(); }, [load]);
  const { products = [], enabled } = state;
  const ask = gate((x) => setAsking(x), 'ask for insurance quotations');
  // "Insure these goods" links from a warehouse receipt or transport booking
  const subject = params.get('subject');
  useEffect(() => { if (subject && enabled && mine) setAsking({ category: params.get('category'), subjectId: subject }); }, [subject, enabled, mine]); // eslint-disable-line react-hooks/exhaustive-deps
  const insurers = [...new Map(products.map((p) => [p.institution.id, p.institution.name]))];
  const shown = products.filter((p) => (!filter.category || p.category === filter.category) && (!filter.insurer || p.institution.id === filter.insurer));
  const view = mine ? tab : 'products';
  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '28px 20px 56px' }}>
      <PageHeader icon="shield" title="eInsurance" description="Ask insurance companies to cover your crop, transport or stored goods." />
      {mine && <Tabs active={tab} onChange={setTab} tabs={[['products', 'Insurance products'], ['my', 'My insurance']]} />}
      {view === 'my' && <div style={{ marginTop: 16 }}><MyInsurance link={link.params} refresh={version} onAsk={enabled ? () => ask({}) : undefined} /></div>}
      {view === 'products' && (
        <div style={{ marginTop: 16 }}>
          {state.loading && <LoadingState label="Loading insurance products…" />}
          {state.error && <ErrorState message={state.error} onRetry={load} />}
          {enabled === false && <EmptyState icon="shield" title="eInsurance is not open yet" subtitle="Insurance products will appear here once insurers join AgriConnect." />}
          {enabled && products.length === 0 && <EmptyState icon="shield" title="No products yet" subtitle="No insurer has published a product yet. Please check again later." />}
          {enabled && products.length > 0 && (
            <>
              <Alert tone="info" style={{ marginBottom: 18 }}><span style={{ whiteSpace: 'pre-line' }}>{state.notice}</span>{state.platformFee > 0 && <><br />AgriConnect charges a processing fee of {pkr(state.platformFee)} when a policy is issued. It is separate from the premium.</>}</Alert>
              {user && !allowed && <Alert tone="warn" style={{ marginBottom: 18 }}>Insurance is open to buyer and seller accounts.</Alert>}
              <div style={{ display: 'flex', gap: 14, alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 8 }}>
                <Select id="ins-cat" label="Type of cover" value={filter.category} onChange={(v) => setFilter({ ...filter, category: v })} options={[['', 'All types'], ...Object.entries(CATEGORY)]} /><Select id="ins-co" label="Insurer" value={filter.insurer} onChange={(v) => setFilter({ ...filter, insurer: v })} options={[['', 'All insurers'], ...insurers]} />
                {compare.length > 1 && <Btn variant="secondary" style={{ marginBottom: 12 }} onClick={() => setShowCompare(true)}>Compare {compare.length} products</Btn>}
              </div>
              {shown.length === 0 && <EmptyState icon="shield" title="Nothing matches" subtitle="Change the type of cover or the insurer." />}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(330px,100%),1fr))', gap: 16 }}>
                {shown.map((p) => (
                  <Card key={p.id} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}><div><h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: T.green }}>{p.name}</h2><div style={{ fontSize: 13, color: T.muted }}>{p.institution.name}, {structureName(p.structure)}</div></div><Badge label={CATEGORY[p.category]} type="gray" /></div>
                    <Facts rows={facts(p)} />
                    <div style={{ marginTop: 'auto' }}>
                      <Check checked={compare.includes(p.id)} label="Compare" onChange={(on) => setCompare((c) => (on ? [...c, p.id].slice(-3) : c.filter((x) => x !== p.id)))} />
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><Btn variant="ghost" onClick={() => setDetail(p)} aria-label={`Details of ${p.name}`}>Details</Btn>{(!user || allowed) && <Btn onClick={() => ask({ productId: p.id })} aria-label={`Ask for a quotation: ${p.name}`}>Ask for a quotation</Btn>}</div>
                    </div>
                  </Card>
                ))}
              </div>
            </>
          )}
        </div>
      )}
      {detail && (
        <Modal title={detail.name} onClose={() => setDetail(null)} width={680}>
          <p style={{ fontSize: 13, color: T.muted, margin: '0 0 12px' }}>{detail.institution.name}, licence {detail.institution.licenceNumber}, issued by {detail.institution.licenceAuthority}</p>
          <Facts rows={[...facts(detail).slice(1), ['Goods', list(detail.commodities)], ['Areas', list(detail.regions, 'All Pakistan')], detail.category === 'CROP' && ['Seasons', detail.seasons.map((s) => SEASON[s]).join(', ') || 'Any'], ['Documents', detail.requiredDocuments.join(', ')]].filter(Boolean)} />
          <Text title="About">{detail.description}</Text><CoverText t={detail} />
        </Modal>
      )}
      {showCompare && <Modal title="Compare products" onClose={() => setShowCompare(false)} width={900}><DataTable ariaLabel="Product comparison" rows={products.filter((p) => compare.includes(p.id))} columns={[{ key: 'n', header: 'Product', render: (p) => <span><strong>{p.name}</strong><br />{p.institution.name}</span> }, ...['Covers', 'Insured value', 'Length of cover', 'Price', 'Deductible'].map((h, i) => ({ key: h, header: h, render: (p) => facts(p)[i][1] })), { key: 'x', header: 'Not covered', render: (p) => p.exclusions }]} /><Heading>Before you choose</Heading><p style={{ fontSize: 13, margin: 0 }}>Prices here are only a guide. Each insurer confirms its price in a quotation.</p></Modal>}
      {asking && <RequestQuotesModal products={products} {...asking} onClose={(sent) => { setAsking(null); if (sent) { setVersion((n) => n + 1); setTab('my'); } }} />}
    </div>
  );
}

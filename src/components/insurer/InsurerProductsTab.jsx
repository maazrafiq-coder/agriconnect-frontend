import { useCallback, useEffect, useRef, useState } from 'react';
import { apiInsurerProducts, apiInsurerProductStatus, apiInsurerSaveProduct } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { describeError } from '../../lib/errors';
import { CATEGORY, PRODUCT_STATUS, PROVINCES, RISK, RISKS, SEASON, indicative, list, pkr, riskNames, structureName } from '../../lib/insurance';
import { Alert, Btn, Card, ConfirmDialog, EmptyState, ErrorState, LoadingState, PanelTitle, RequestFlowModal, SummaryRows } from '../ui';
import { labelStyle } from '../ui/formStyles';
import T from '../../theme';
import { Area, Check, Facts, Grid, Heading, Input, Select, Status } from '../insurance/shared';

const TEXT = ['name', 'description', 'otherRisks', 'coverage', 'exclusions', 'deductible', 'claimsProcess', 'areaTrigger', 'paymentInstructions'];
const NUM = ['minSumInsured', 'maxSumInsured', 'minDays', 'maxDays', 'indicativeRatePct', 'minPremium', 'claimNoticeDays'];
const split = (s, by) => [...new Set(s.split(by).map((x) => x.trim()).filter(Boolean))];
const Choices = ({ legend, options, value, onChange }) => (
  <fieldset style={{ border: 0, padding: 0, margin: '0 0 12px' }}><legend style={labelStyle}>{legend}</legend>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(170px,1fr))', gap: '0 12px' }}>{options.map(([k, l]) => <Check key={k} label={l} checked={value.includes(k)} onChange={(on) => onChange(on ? [...value, k] : value.filter((x) => x !== k))} />)}</div></fieldset>
);

function ProductForm({ product, company, onClose, onSaved }) {
  const { openLogin } = useAuth();
  const [f, setF] = useState(() => ({
    ...Object.fromEntries([...TEXT, ...NUM].map((k) => [k, product?.[k] ?? ''])), category: product?.category || 'WAREHOUSE', structure: product?.structure || (company.offersConventional ? 'CONVENTIONAL' : 'ISLAMIC'), risks: product?.risks || [], seasons: product?.seasons || [], regions: product?.regions || [],
    commodities: (product?.commodities || []).join(', '), requiredDocuments: (product?.requiredDocuments || []).join('\n'), allowsOtherCover: !!product?.allowsOtherCover,
  }));
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));
  const saved = useRef(null);
  const crop = f.category === 'CROP';
  const body = {
    category: f.category, structure: f.structure, risks: f.risks, allowsOtherCover: f.allowsOtherCover, regions: f.regions, seasons: crop ? f.seasons : [], commodities: split(f.commodities, ','), requiredDocuments: split(f.requiredDocuments, '\n'),
    ...Object.fromEntries(TEXT.filter((k) => String(f[k]).trim() && (k !== 'areaTrigger' || crop)).map((k) => [k, String(f[k]).trim()])), ...Object.fromEntries(NUM.filter((k) => f[k] !== '').map((k) => [k, Number(f[k])])),
  };
  const validate = () => {
    if (f.name.trim().length < 3) return 'Name the product.';
    if (!f.risks.length && !f.otherRisks.trim()) return 'Choose the risks this product covers.';
    if (f.coverage.trim().length < 10) return 'Describe what is covered.';
    if (f.exclusions.trim().length < 5) return 'Describe what is not covered.';
    if (f.deductible.trim().length < 2) return 'Enter the deductible, or write "None".';
    if (!(body.minSumInsured >= 1) || !(body.maxSumInsured >= body.minSumInsured)) return 'Check the smallest and largest insured value.';
    if (!(body.minDays >= 1) || !(body.maxDays >= body.minDays) || body.maxDays > 730) return 'Check the shortest and longest cover (1 to 730 days).';
    if (f.claimsProcess.trim().length < 10) return 'Explain how to claim.';
    if (f.paymentInstructions.trim().length < 10) return 'Explain how to pay you.';
    return null;
  };
  return (
    <RequestFlowModal title={product ? `Edit ${product.name}` : 'New insurance product'} width={720} stepLabels={['Details', 'Review', 'Saved']} onClose={onClose} onDone={() => onSaved(saved.current)} onLogin={openLogin} validate={validate}
      form={<>
        <Grid>
          <Select id="ip-cat" label="Type of cover" value={f.category} onChange={(v) => setF((s) => ({ ...s, category: v, risks: [] }))} options={Object.entries(CATEGORY)} />
          <Select id="ip-str" label="Structure" value={f.structure} onChange={set('structure')} options={[company.offersConventional && ['CONVENTIONAL', 'Conventional insurance'], company.offersIslamic && ['ISLAMIC', 'Takaful']].filter(Boolean)} />
          <Input id="ip-name" label="Product name" value={f.name} onChange={set('name')} maxLength={120} />
        </Grid>
        <Area id="ip-desc" label="Short description (optional)" rows={2} value={f.description} onChange={set('description')} />
        <Choices legend="Risks covered" options={RISKS[f.category].map((r) => [r, RISK[r]])} value={f.risks} onChange={set('risks')} />
        <Input id="ip-other" label="Other risks (optional)" value={f.otherRisks} onChange={set('otherRisks')} maxLength={1000} />
        <Area id="ip-cov" label="What is covered" value={f.coverage} onChange={set('coverage')} /><Area id="ip-exc" label="What is not covered" value={f.exclusions} onChange={set('exclusions')} />
        <Input id="ip-ded" label="Deductible: the part of a loss the customer carries" value={f.deductible} onChange={set('deductible')} maxLength={1000} />
        <Heading>Limits</Heading>
        <Grid>
          <Input id="ip-min" label="Smallest insured value (₨)" type="number" min="1" value={f.minSumInsured} onChange={set('minSumInsured')} /><Input id="ip-max" label="Largest insured value (₨)" type="number" min="1" value={f.maxSumInsured} onChange={set('maxSumInsured')} />
          <Input id="ip-mind" label="Shortest cover (days)" type="number" min="1" max="730" value={f.minDays} onChange={set('minDays')} /><Input id="ip-maxd" label="Longest cover (days)" type="number" min="1" max="730" value={f.maxDays} onChange={set('maxDays')} />
          <Input id="ip-rate" label="Price guide, % of insured value (optional)" type="number" min="0" max="100" step="0.0001" value={f.indicativeRatePct} onChange={set('indicativeRatePct')} /><Input id="ip-minp" label="Lowest premium (₨, optional)" type="number" min="0" value={f.minPremium} onChange={set('minPremium')} />
        </Grid>
        <Input id="ip-com" label="Goods covered (separate with commas)" value={f.commodities} onChange={set('commodities')} hint="Leave empty for any goods" />
        <Choices legend="Provinces covered (none ticked means all Pakistan)" options={PROVINCES.map((p) => [p, p])} value={f.regions} onChange={set('regions')} />
        {crop && <><Choices legend="Seasons (none ticked means any)" options={Object.entries(SEASON)} value={f.seasons} onChange={set('seasons')} /><Area id="ip-area" label="Area-wide events (optional)" rows={2} value={f.areaTrigger} onChange={set('areaTrigger')} hint="For example, when the government declares the district affected" /></>}
        <Heading>Claims and payment</Heading>
        <Area id="ip-claim" label="How to claim" value={f.claimsProcess} onChange={set('claimsProcess')} /><Input id="ip-not" label="Report a loss within (days, optional)" type="number" min="1" max="365" value={f.claimNoticeDays} onChange={set('claimNoticeDays')} />
        <Area id="ip-docs" label="Documents you need (one per line)" rows={3} value={f.requiredDocuments} onChange={set('requiredDocuments')} /><Area id="ip-pay" label="How customers pay you" rows={3} value={f.paymentInstructions} onChange={set('paymentInstructions')} hint="Shown only after you accept an application" />
        <Check checked={f.allowsOtherCover} onChange={set('allowsOtherCover')} label="The goods may also be insured elsewhere for the same days" />
      </>}
      review={<SummaryRows rows={[
        { label: 'Product', value: `${f.name}, ${CATEGORY[f.category]}, ${structureName(f.structure)}` }, { label: 'Risks', value: riskNames(f.risks, f.otherRisks) }, { label: 'Insured value', value: `${pkr(f.minSumInsured)} to ${pkr(f.maxSumInsured)}` }, { label: 'Length of cover', value: `${f.minDays} to ${f.maxDays} days` },
        { label: 'Price guide', value: indicative({ indicativeRatePct: body.indicativeRatePct ?? null, minPremium: body.minPremium ?? null }) }, { label: 'Deductible', value: f.deductible }, { label: 'Goods', value: list(body.commodities) }, { label: 'Areas', value: list(body.regions, 'All Pakistan') }, { label: 'Documents', value: body.requiredDocuments.join(', ') || 'None' }, { label: 'Other cover allowed', value: f.allowsOtherCover ? 'Yes' : 'No' },
      ]} />}
      reviewNotice={product?.status === 'ACTIVE' ? 'Customers see the changes at once. Quotations and policies already sent keep their terms.' : 'Saved as a draft. Publish it when you are ready.'}
      confirmLabel="Save product" confirmingLabel="Saving…" onSubmit={async () => { saved.current = await apiInsurerSaveProduct(body, product?.id); return saved.current; }} success={() => ({ title: 'Product saved' })} />
  );
}

const MOVES = {
  ACTIVE: ['Publish', ['Customers can ask for quotations.']], SUSPENDED: ['Pause', ['It is hidden from customers. Policies already issued continue.']], WITHDRAWN: ['Withdraw', ['It is removed for good and cannot be published again.', 'Policies already issued continue.']],
};
export default function InsurerProductsTab({ company, manager, canSell }) {
  const [s, setS] = useState({ loading: true });
  const [edit, setEdit] = useState(null);
  const [move, setMove] = useState(null);
  const load = useCallback(() => apiInsurerProducts().then((r) => setS({ rows: Array.isArray(r) ? r : [] })).catch((e) => setS({ error: describeError(e).message })), []);
  useEffect(() => { load(); }, [load]);
  if (s.loading) return <LoadingState />;
  if (s.error) return <ErrorState message={s.error} onRetry={load} />;
  return (
    <div>
      <PanelTitle action={manager && canSell && <Btn onClick={() => setEdit({})}>New product</Btn>}>Insurance products</PanelTitle>
      {!manager && <Alert tone="info" style={{ marginBottom: 14 }}>Only your company manager can change products.</Alert>}
      {s.rows.length === 0 ? <EmptyState icon="shield" title="No products yet" subtitle="Add a product, then publish it." /> : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(330px,100%),1fr))', gap: 14 }}>
          {s.rows.map((p) => (
            <Card key={p.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}><div><strong>{p.name}</strong><div style={{ fontSize: 13, color: T.muted }}>{CATEGORY[p.category]}, {structureName(p.structure)}</div></div><Status map={PRODUCT_STATUS} value={p.status} /></div>
              <Facts rows={[['Risks', riskNames(p.risks, p.otherRisks)], ['Insured value', `${pkr(p.minSumInsured)} to ${pkr(p.maxSumInsured)}`], ['Price guide', indicative(p)], ['Goods', list(p.commodities)]]} />
              {manager && p.status !== 'WITHDRAWN' && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                  {canSell && <Btn size="sm" variant="ghost" onClick={() => setEdit(p)} aria-label={`Edit ${p.name}`}>Edit</Btn>}
                  {['ACTIVE', 'SUSPENDED', 'WITHDRAWN'].filter((x) => x !== p.status && !(x === 'SUSPENDED' && p.status === 'DRAFT') && (x !== 'ACTIVE' || canSell)).map((x) => <Btn key={x} size="sm" variant={x === 'ACTIVE' ? 'primary' : 'ghost'} onClick={() => setMove({ p, to: x })} aria-label={`${MOVES[x][0]} ${p.name}`}>{MOVES[x][0]}</Btn>)}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
      {edit && <ProductForm product={edit.id ? edit : null} company={company} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
      {move && <ConfirmDialog title={`${MOVES[move.to][0]} product`} danger={move.to === 'WITHDRAWN'} rows={[{ label: 'Product', value: move.p.name }]} consequences={MOVES[move.to][1]} confirmLabel={MOVES[move.to][0]} onConfirm={() => apiInsurerProductStatus(move.p.id, move.to)} onClose={() => { setMove(null); load(); }} />}
    </div>
  );
}

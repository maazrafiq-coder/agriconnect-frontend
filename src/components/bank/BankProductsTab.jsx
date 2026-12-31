import { useCallback, useEffect, useRef, useState } from 'react';
import { apiBankCommodities, apiBankProductStatus, apiBankProducts, apiBankSaveProduct } from '../../lib/api';
import { describeError } from '../../lib/errors';
import { PRODUCT_STATUS, costWord, pkr, repaymentLabel, structureLabel } from '../../lib/loans';
import { Alert, Btn, Card, ConfirmDialog, EmptyState, ErrorState, LoadingState, PanelTitle, RequestFlowModal, SummaryRows } from '../ui';
import { useAuth } from '../../context/AuthContext';
import T from '../../theme';
import { labelStyle } from '../ui/formStyles';
import { Area, Check, Facts, Grid, Heading, Input, Select, Status } from '../loans/shared';

const TEXT = ['name', 'description', 'islamicMode', 'eligibilityCriteria', 'earlySettlementTerms', 'lateChargeTerms', 'insuranceTerms'];
const NUM = ['minAmount', 'maxAmount', 'financingPct', 'minTenureMonths', 'maxTenureMonths', 'annualRatePct', 'instalmentEveryMonths', 'processingFeePct', 'processingFeeFixed', 'maxPriceAgeDays'];
const title = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase());

function ProductForm({ product, bank, onClose, onSaved }) {
  const { openLogin } = useAuth();
  const [commodities, setCommodities] = useState(null);
  const [f, setF] = useState(() => ({
    ...Object.fromEntries([...TEXT, ...NUM].map((k) => [k, product?.[k] ?? ''])), structure: product?.structure || (bank.offersConventional ? 'CONVENTIONAL' : 'ISLAMIC'), repaymentType: product?.repaymentType || 'BULLET',
    eligibleRoles: product?.eligibleRoles || ['FARMER', 'TRADER'], eligibleCommodities: product?.eligibleCommodities || [], requiredDocuments: (product?.requiredDocuments || []).join('\n'), otherCharges: (product?.otherCharges || []).map((c) => ({ ...c, amount: String(c.amount) })),
    insuranceRequired: !!product?.insuranceRequired, requiresVerifiedWarehouse: product?.requiresVerifiedWarehouse ?? true, requiresAccreditedWarehouse: !!product?.requiresAccreditedWarehouse, requiresEwr: !!product?.requiresEwr,
  }));
  const savedId = useRef(product?.id);
  useEffect(() => { apiBankCommodities().then((r) => setCommodities(Array.isArray(r) ? r : [])).catch(() => setCommodities([])); }, []);
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));
  const toggle = (k, v) => setF((s) => ({ ...s, [k]: s[k].includes(v) ? s[k].filter((x) => x !== v) : [...s[k], v] }));
  const names = [...new Set([...(commodities || []).map((c) => c.commodity), ...f.eligibleCommodities])];
  const field = (k, label, extra) => <Input key={k} id={`bp-${k}`} label={label} type="number" min="0" step="any" value={f[k]} onChange={set(k)} {...extra} />;
  const cost = costWord(f.structure);
  const n = (k) => Number(f[k]);
  const validate = () => {
    if (f.name.trim().length < 3) return 'Name the product.';
    if (f.structure === 'ISLAMIC' && !f.islamicMode.trim()) return 'Enter the Islamic financing mode.';
    if (!f.eligibleRoles.length) return 'Choose who can apply.';
    if (!f.eligibleCommodities.length) return 'Choose at least one commodity.';
    const missing = [['minAmount', 'the smallest amount'], ['maxAmount', 'the largest amount'], ['financingPct', 'the financing percentage'], ['minTenureMonths', 'the shortest tenure'], ['maxTenureMonths', 'the longest tenure'], ['annualRatePct', 'the yearly rate']].find(([k]) => f[k] === '');
    if (missing) return `Enter ${missing[1]}.`;
    if (n('minAmount') <= 0 || n('minAmount') > n('maxAmount')) return 'Check the smallest and largest amount.';
    if (n('financingPct') < 1 || n('financingPct') > 100) return 'The financing percentage must be from 1 to 100.';
    if (n('minTenureMonths') < 1 || n('minTenureMonths') > n('maxTenureMonths') || n('maxTenureMonths') > 60) return 'Check the tenure. It can be from 1 to 60 months.';
    if (n('annualRatePct') < 0 || n('annualRatePct') > 100) return 'The yearly rate must be from 0 to 100.';
    if (f.repaymentType === 'INSTALMENTS' && !(n('instalmentEveryMonths') >= 1 && n('instalmentEveryMonths') <= 12)) return 'Enter how often instalments are due, from 1 to 12 months.';
    if (f.otherCharges.some((c) => c.label.trim().length < 2 || !(Number(c.amount) >= 0) || c.amount === '')) return 'Give every other charge a name and an amount.';
    return null;
  };
  const save = async () => {
    const data = { structure: f.structure, repaymentType: f.repaymentType, eligibleRoles: f.eligibleRoles, eligibleCommodities: f.eligibleCommodities, insuranceRequired: f.insuranceRequired, requiresVerifiedWarehouse: f.requiresVerifiedWarehouse, requiresAccreditedWarehouse: f.requiresAccreditedWarehouse, requiresEwr: f.requiresEwr,
      requiredDocuments: f.requiredDocuments.split('\n').map((x) => x.trim()).filter(Boolean), otherCharges: f.otherCharges.map((c) => ({ label: c.label.trim(), amount: Number(c.amount) })) };
    TEXT.forEach((k) => { if (f[k].trim()) data[k] = f[k].trim(); });
    NUM.forEach((k) => { if (f[k] !== '' && !(k === 'instalmentEveryMonths' && f.repaymentType !== 'INSTALMENTS')) data[k] = Number(f[k]); });
    const r = await apiBankSaveProduct(data, savedId.current);
    savedId.current = r.id;
    return r;
  };
  const form = (
    <div>
      <Input id="bp-name" label="Product name" value={f.name} onChange={set('name')} maxLength={120} /><Area id="bp-description" label="Short description (optional)" value={f.description} onChange={set('description')} />
      <Grid><Select id="bp-structure" label="Type of financing" value={f.structure} onChange={set('structure')} options={[bank.offersConventional && ['CONVENTIONAL', 'Conventional'], bank.offersIslamic && ['ISLAMIC', 'Islamic']].filter(Boolean)} />{f.structure === 'ISLAMIC' && <Input id="bp-islamicMode" label="Islamic mode" value={f.islamicMode} onChange={set('islamicMode')} hint="As approved by your Shariah board" maxLength={80} />}</Grid>
      <Heading>Who and what</Heading>
      <fieldset style={{ border: 0, padding: 0, margin: '0 0 10px' }}><legend style={labelStyle}>Who can apply</legend>{[['FARMER', 'Farmers'], ['TRADER', 'Traders']].map(([v, l]) => <Check key={v} label={l} checked={f.eligibleRoles.includes(v)} onChange={() => toggle('eligibleRoles', v)} />)}</fieldset>
      <fieldset style={{ border: 0, padding: 0, margin: '0 0 10px' }}><legend style={labelStyle}>Commodities you accept</legend>
        {commodities && names.length === 0 && <Alert tone="warn">AgriConnect has not set any commodity prices yet, so goods cannot be valued.</Alert>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', gap: '0 12px' }}>{names.map((c) => <Check key={c} label={title(c)} checked={f.eligibleCommodities.includes(c)} onChange={() => toggle('eligibleCommodities', c)} />)}</div></fieldset>
      <Heading>Amount and cost</Heading>
      <Grid>{field('minAmount', 'Smallest amount (₨)')}{field('maxAmount', 'Largest amount (₨)')}{field('financingPct', "Share of the goods' value you finance (%)")}{field('annualRatePct', `${cost} rate (% a year)`)}{field('minTenureMonths', 'Shortest tenure (months)', { step: 1 })}{field('maxTenureMonths', 'Longest tenure (months)', { step: 1 })}
        <Select id="bp-repaymentType" label="Repayment" value={f.repaymentType} onChange={set('repaymentType')} options={[['BULLET', 'One payment at the end'], ['INSTALMENTS', 'Regular instalments'], ['CUSTOM', 'Schedule entered for each loan']]} />{f.repaymentType === 'INSTALMENTS' && field('instalmentEveryMonths', 'Instalment every (months)', { step: 1 })}
        {field('processingFeePct', 'Processing fee (%)')}{field('processingFeeFixed', 'Fixed processing fee (₨)')}{field('maxPriceAgeDays', 'Oldest price you accept (days, optional)', { step: 1 })}</Grid>
      {f.otherCharges.map((c, i) => <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}><div style={{ flex: '2 1 180px' }}><Input id={`bp-ch${i}`} label="Other charge" value={c.label} onChange={(v) => set('otherCharges')(f.otherCharges.map((x, j) => (j === i ? { ...x, label: v } : x)))} maxLength={80} /></div><div style={{ flex: '1 1 120px' }}><Input id={`bp-ca${i}`} label="Amount (₨)" type="number" min="0" value={c.amount} onChange={(v) => set('otherCharges')(f.otherCharges.map((x, j) => (j === i ? { ...x, amount: v } : x)))} /></div><Btn size="sm" variant="ghost" style={{ marginBottom: 14 }} onClick={() => set('otherCharges')(f.otherCharges.filter((_, j) => j !== i))}>Remove</Btn></div>)}
      {f.otherCharges.length < 10 && <Btn size="sm" variant="ghost" onClick={() => set('otherCharges')([...f.otherCharges, { label: '', amount: '' }])}>Add another charge</Btn>}
      <Heading>Conditions</Heading>
      <Check label="Insurance is required" checked={f.insuranceRequired} onChange={set('insuranceRequired')} />{f.insuranceRequired && <Area id="bp-insuranceTerms" label="Insurance terms" value={f.insuranceTerms} onChange={set('insuranceTerms')} />}
      <Check label="Only warehouses verified by AgriConnect" checked={f.requiresVerifiedWarehouse} onChange={set('requiresVerifiedWarehouse')} /><Check label="Only accredited warehouses" checked={f.requiresAccreditedWarehouse} onChange={set('requiresAccreditedWarehouse')} /><Check label="An electronic warehouse receipt (EWR) number is required" checked={f.requiresEwr} onChange={set('requiresEwr')} />
      <Area id="bp-requiredDocuments" label="Documents the borrower must add (one per line)" value={f.requiredDocuments} onChange={set('requiredDocuments')} rows={3} /><Area id="bp-eligibilityCriteria" label="Who qualifies (optional)" value={f.eligibilityCriteria} onChange={set('eligibilityCriteria')} />
      <Area id="bp-earlySettlementTerms" label="Paying early (optional)" value={f.earlySettlementTerms} onChange={set('earlySettlementTerms')} /><Area id="bp-lateChargeTerms" label="Paying late (optional)" value={f.lateChargeTerms} onChange={set('lateChargeTerms')} />
    </div>
  );
  return (
    <RequestFlowModal title={product ? 'Edit product' : 'New product'} width={680} stepLabels={['Details', 'Review', 'Saved']} form={form} validate={validate} onLogin={openLogin} onClose={onClose} onDone={onSaved} onSubmit={save} confirmLabel="Save product"
      reviewNotice={product ? 'Applications already submitted keep the terms they were made under.' : 'The product is saved as a draft. Borrowers see it after you publish it.'}
      review={<SummaryRows rows={[{ label: 'Name', value: f.name }, { label: 'Type', value: structureLabel(f) }, { label: 'Commodities', value: f.eligibleCommodities.map(title).join(', ') }, { label: 'Amount', value: `${pkr(f.minAmount)} to ${pkr(f.maxAmount)}` }, { label: 'Finances', value: `${f.financingPct}% of the goods' value` }, { label: `${cost} rate`, value: `${f.annualRatePct}% a year` }, { label: 'Tenure', value: `${f.minTenureMonths} to ${f.maxTenureMonths} months` },
        { label: 'Repayment', value: repaymentLabel({ ...f, instalmentEveryMonths: Number(f.instalmentEveryMonths) }) }, { label: 'Processing fee', value: [f.processingFeePct && `${f.processingFeePct}%`, f.processingFeeFixed && pkr(f.processingFeeFixed)].filter(Boolean).join(' + ') || 'None' }, ...f.otherCharges.map((c) => ({ label: c.label, value: pkr(c.amount) })), { label: 'Insurance', value: f.insuranceRequired ? 'Required' : 'Not required' }]} />}
      success={(r) => ({ title: 'Product saved', reference: r.name, message: r.status === 'ACTIVE' ? 'The new terms apply to new applications.' : 'Publish it when you are ready.' })} />
  );
}

export default function BankProductsTab({ bank, manager, canLend }) {
  const [state, setState] = useState({ loading: true });
  const [editing, setEditing] = useState(null);
  const [change, setChange] = useState(null); // { product, status }
  const load = useCallback(() => apiBankProducts().then((r) => setState({ rows: Array.isArray(r) ? r : [] })).catch((e) => setState({ error: describeError(e).message })), []);
  useEffect(() => { load(); }, [load]);
  if (state.loading) return <LoadingState label="Loading products…" />;
  if (state.error) return <ErrorState message={state.error} onRetry={load} />;
  const WORDS = { ACTIVE: ['Publish', ['Borrowers can see it and apply.']], SUSPENDED: ['Pause', ['New applications stop.', 'Existing applications and loans continue.']], WITHDRAWN: ['Withdraw', ['It cannot be published again.', 'Existing applications and loans continue.']] };
  return (
    <div>
      <PanelTitle action={manager && canLend && <Btn onClick={() => setEditing({})}>New product</Btn>}>Financing products</PanelTitle>
      {!manager && <p style={{ fontSize: 13, color: T.muted, margin: '0 0 12px' }}>Only managers can change products.</p>}
      {state.rows.length === 0 && <EmptyState icon="bank" title="No products yet" subtitle="Add a financing product with your own rates and conditions." />}
      <div style={{ display: 'grid', gap: 14 }}>
        {state.rows.map((p) => (
          <Card key={p.id}>
            <PanelTitle action={<Status map={PRODUCT_STATUS} value={p.status} />}>{p.name}</PanelTitle>
            <Facts rows={[['Type', structureLabel(p)], ['Amount', `${pkr(p.minAmount)} to ${pkr(p.maxAmount)}`], ['Finances', `${p.financingPct}%`], [`${costWord(p.structure)} rate`, `${p.annualRatePct}% a year`], ['Tenure', `${p.minTenureMonths} to ${p.maxTenureMonths} months`], ['Repayment', repaymentLabel(p)], ['Commodities', p.eligibleCommodities.map(title).join(', ')], ['Applications', p._count?.applications ?? 0]]} />
            {manager && p.status !== 'WITHDRAWN' && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
                {p.status !== 'ACTIVE' && canLend && <Btn size="sm" onClick={() => setChange({ product: p, status: 'ACTIVE' })}>Publish</Btn>}{canLend && <Btn size="sm" variant="ghost" onClick={() => setEditing(p)}>Edit</Btn>}
                {p.status === 'ACTIVE' && <Btn size="sm" variant="ghost" onClick={() => setChange({ product: p, status: 'SUSPENDED' })}>Pause</Btn>}<Btn size="sm" variant="ghost" onClick={() => setChange({ product: p, status: 'WITHDRAWN' })}>Withdraw</Btn>
              </div>
            )}
          </Card>
        ))}
      </div>
      {editing && <ProductForm product={editing.id ? editing : null} bank={bank} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
      {change && <ConfirmDialog title={`${WORDS[change.status][0]} product`} danger={change.status === 'WITHDRAWN'} rows={[{ label: 'Product', value: change.product.name }]} consequences={WORDS[change.status][1]} confirmLabel={WORDS[change.status][0]} onConfirm={() => apiBankProductStatus(change.product.id, change.status)} onClose={() => { setChange(null); load(); }} />}
    </div>
  );
}

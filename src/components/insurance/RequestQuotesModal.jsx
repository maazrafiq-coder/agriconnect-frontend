// Details → review → sent. One request can go to up to five insurers. Asking for a quotation is free and does not insure anything yet.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiAddInsuranceRequestDocument, apiInsuranceSubjects, apiRequestQuotes } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import useRequestId from '../../lib/useRequestId';
import { describeError } from '../../lib/errors';
import { CATEGORY, RISK, RISKS, SEASON, day, daysOf, indicative, pkr, riskNames, title, todayInput, tonnes, whyNot } from '../../lib/insurance';
import { Alert, Btn, LoadingState, RequestFlowModal, SummaryRows } from '../ui';
import { labelStyle } from '../ui/formStyles';
import { Area, Check, FileInput, Grid, Heading, Input, Muted, Select, fileProblem } from './shared';
import PlotDialog from './PlotDialog';

const NONE = { WAREHOUSE: ['No stored goods', 'You need goods in an AgriConnect warehouse, with a warehouse receipt.'], TRANSPORT: ['No booked transport', 'Agree a price with a transporter first. You can insure the booking until the goods are picked up.'], CROP: ['No farm plots yet', 'Add the plot where the crop grows.'] };
const nextWeek = () => new Date(new Date(todayInput()).getTime() + 7 * 86400000).toISOString().slice(0, 10);
const PICK = { WAREHOUSE: 'Stored goods', TRANSPORT: 'Transport booking', CROP: 'Farm plot' };

export default function RequestQuotesModal({ products, category: first, productId, subjectId: firstSubject, onClose }) {
  const { openLogin } = useAuth();
  const [category, setCategory] = useState(first || products.find((p) => p.id === productId)?.category || 'WAREHOUSE');
  const [options, setOptions] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [f, setF] = useState({ quantityTons: '', declaredValue: '', coverFrom: nextWeek(), coverTo: '', commodity: '', season: '', areaAcres: '', sowingDate: '', harvestDate: '', dispatchDate: '', expectedDeliveryDate: '', packaging: '', notes: '' });
  const [risks, setRisks] = useState([]);
  const [chosen, setChosen] = useState(productId ? [productId] : []);
  const [files, setFiles] = useState({});
  const [consent, setConsent] = useState(false);
  const [plot, setPlot] = useState(false);
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));
  const crop = category === 'CROP', transport = category === 'TRANSPORT';

  const load = useCallback(() => {
    setOptions(null); setLoadError('');
    return apiInsuranceSubjects(category).then((r) => setOptions(Array.isArray(r) ? r : [])).catch((e) => { setOptions([]); setLoadError(describeError(e).message); });
  }, [category]);
  useEffect(() => { load(); }, [load]);
  const subject = (options || []).find((o) => o.id === subjectId);
  const pick = useCallback((id, from) => {
    setSubjectId(id);
    const o = from.find((x) => x.id === id);
    if (!o) return;
    const date = (d) => { const v = d?.slice?.(0, 10); return v && v >= todayInput() ? v : ''; };
    setF((s) => ({ ...s, commodity: o.commodity || '', quantityTons: o.quantityTons != null ? String(o.quantityTons) : '', declaredValue: o.value ? String(o.value) : '', ...(transport && { coverFrom: date(o.pickupPlanned) || todayInput(), dispatchDate: date(o.pickupPlanned), coverTo: date(o.deliveryPlanned), expectedDeliveryDate: date(o.deliveryPlanned) }), ...(crop && { areaAcres: String(o.areaAcres) }) }));
  }, [transport, crop]);
  useEffect(() => { if (options?.length) pick(options.some((o) => o.id === firstSubject) ? firstSubject : options.length === 1 ? options[0].id : '', options); }, [options]); // eslint-disable-line react-hooks/exhaustive-deps

  const facts = { commodity: f.commodity, value: Number(f.declaredValue), days: daysOf(f.coverFrom, f.coverTo), season: crop ? f.season : '' };
  const offered = products.filter((p) => p.category === category);
  const picked = offered.filter((p) => chosen.includes(p.id));
  const needed = useMemo(() => [...new Set(picked.flatMap((p) => p.requiredDocuments || []))], [picked]);
  const data = {
    category, subjectId, quantityTons: Number(f.quantityTons), declaredValue: Number(f.declaredValue), coverFrom: f.coverFrom, coverTo: f.coverTo, risks, productIds: picked.map((p) => p.id), consent: true, ...((crop || (transport && !subject?.commodity)) && { commodity: f.commodity.trim() }), ...(f.notes.trim() && { notes: f.notes.trim() }),
    ...(crop && { details: { season: f.season, areaAcres: Number(f.areaAcres), ...(f.sowingDate && { sowingDate: f.sowingDate }), ...(f.harvestDate && { harvestDate: f.harvestDate }) } }),
    ...(transport && { details: { ...(f.dispatchDate && { dispatchDate: f.dispatchDate }), ...(f.expectedDeliveryDate && { expectedDeliveryDate: f.expectedDeliveryDate }), ...(f.packaging.trim() && { packaging: f.packaging.trim() }) } }),
  };
  const key = useRequestId(JSON.stringify(data));

  const validate = () => {
    if (!subject) return `Choose: ${PICK[category].toLowerCase()}.`;
    if (!f.commodity.trim()) return 'Enter the crop or commodity.';
    if (crop && !f.season) return 'Choose the season.';
    if (crop && !(Number(f.areaAcres) >= 0.1 && Number(f.areaAcres) <= subject.areaAcres)) return `Enter the area under this crop, up to ${subject.areaAcres} acres.`;
    if (!(Number(f.quantityTons) > 0)) return 'Enter the quantity in tons.';
    if (!crop && subject.quantityTons && Number(f.quantityTons) > subject.quantityTons) return `Only ${subject.quantityTons} tons are on this record.`;
    if (!(Number(f.declaredValue) >= 1)) return 'Enter the value of the goods.';
    if (!f.coverFrom || f.coverFrom < todayInput()) return 'Cover must start today or later.';
    if (!f.coverTo || f.coverTo < f.coverFrom) return 'Enter the last day of cover.';
    if (!picked.length) return 'Choose at least one insurance product.';
    const no = picked.map((p) => [p, whyNot(p, facts)]).find(([, w]) => w);
    if (no) return `${no[0].name}: ${no[1].toLowerCase()}.`;
    const bad = Object.values(files).map(fileProblem).find(Boolean);
    if (bad) return bad;
    return consent ? null : 'Tick the statement to continue.';
  };
  const submit = async () => {
    const r = await apiRequestQuotes(data, key());
    const failed = [];
    for (const label of needed) if (files[label]) { try { await apiAddInsuranceRequestDocument(r.id, label, files[label]); } catch { failed.push(label); } }
    return { ...r, failed };
  };
  const covered = subject?.covers || [];

  const form = (
    <div>
      <Select id="iq-cat" label="What do you want to insure?" value={category} onChange={(v) => { setCategory(v); setSubjectId(''); setRisks([]); setChosen([]); }} options={Object.entries(CATEGORY)} />
      {options === null ? <LoadingState label="Loading…" /> : loadError ? <Alert tone="danger">{loadError}</Alert> : options.length === 0 ? <Alert tone="warn" title={NONE[category][0]} style={{ marginBottom: 12 }}>{NONE[category][1]}</Alert>
        : <Select id="iq-subject" label={PICK[category]} value={subjectId} onChange={(v) => pick(v, options)} options={[['', 'Choose'], ...options.map((o) => [o.id, `${o.label} (${o.detail})`])]} />}
      {crop && options && <Btn size="sm" variant="ghost" onClick={() => setPlot(true)} style={{ marginBottom: 14 }}>Add a farm plot</Btn>}
      {covered.length > 0 && <Alert tone="warn" title="Already insured or being insured" style={{ marginBottom: 14 }}>{covered.map((c) => `${c.quantityTons} tons, ${day(c.coverFrom)} to ${day(c.coverTo)} (${c.reference})`).join('; ')}. The same goods cannot be insured twice for the same days.</Alert>}
      {subject && (
        <>
          <Grid>
            {(crop || (transport && !subject.commodity)) && <Input id="iq-com" label={crop ? 'Crop' : 'Commodity'} value={f.commodity} onChange={set('commodity')} maxLength={80} />}
            {crop && <><Select id="iq-season" label="Season" value={f.season} onChange={set('season')} options={[['', 'Choose'], ...Object.entries(SEASON)]} /><Input id="iq-area" label="Area under this crop (acres)" type="number" min="0" step="0.01" value={f.areaAcres} onChange={set('areaAcres')} /></>}
            <Input id="iq-tons" label={crop ? 'Expected harvest (tons)' : 'Quantity to insure (tons)'} type="number" min="0" step="0.001" value={f.quantityTons} onChange={set('quantityTons')} />
            <Input id="iq-value" label="Value of the goods (₨)" type="number" min="0" step="0.01" value={f.declaredValue} onChange={set('declaredValue')} hint="Declare the true value. Insurers may check it." />
            <Input id="iq-from" label="Cover starts" type="date" min={todayInput()} value={f.coverFrom} onChange={set('coverFrom')} hint="Allow a few days. Insurers must answer before this date." /><Input id="iq-to" label="Last day of cover" type="date" min={f.coverFrom} value={f.coverTo} onChange={set('coverTo')} />
            {crop && <><Input id="iq-sow" label="Sowing date (optional)" type="date" value={f.sowingDate} onChange={set('sowingDate')} /><Input id="iq-har" label="Expected harvest date (optional)" type="date" value={f.harvestDate} onChange={set('harvestDate')} /></>}
            {transport && <><Input id="iq-dis" label="Dispatch date (optional)" type="date" value={f.dispatchDate} onChange={set('dispatchDate')} /><Input id="iq-del" label="Expected delivery (optional)" type="date" value={f.expectedDeliveryDate} onChange={set('expectedDeliveryDate')} /><Input id="iq-pack" label="Packaging (optional)" value={f.packaging} onChange={set('packaging')} maxLength={200} /></>}
          </Grid>
          <fieldset style={{ border: 0, padding: 0, margin: '0 0 10px' }}><legend style={labelStyle}>Risks that matter to you (optional)</legend>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(170px,1fr))', gap: '0 12px' }}>{RISKS[category].map((r) => <Check key={r} label={RISK[r]} checked={risks.includes(r)} onChange={(on) => setRisks((l) => (on ? [...l, r] : l.filter((x) => x !== r)))} />)}</div></fieldset>
          <fieldset style={{ border: 0, padding: 0, margin: '0 0 10px' }}><legend style={labelStyle}>Ask these insurers (up to 5)</legend>
            {offered.length === 0 && <Alert tone="warn">No insurer offers this type of cover yet.</Alert>}
            {offered.map((p) => { const why = whyNot(p, facts); return <Check key={p.id} checked={chosen.includes(p.id)} onChange={(on) => setChosen((l) => (on ? [...l, p.id].slice(-5) : l.filter((x) => x !== p.id)))} label={<span><strong>{p.institution.name}: {p.name}</strong><br /><Muted>{why ? `${why}.` : `Covers ${riskNames(p.risks, p.otherRisks).toLowerCase()}. Price: ${indicative(p)}.`}</Muted></span>} />; })}</fieldset>
          {needed.length > 0 && <><Heading>Documents the insurers ask for</Heading><Muted style={{ display: 'block', marginBottom: 8 }}>You can add these later, but an insurer may wait for them.</Muted>{needed.map((d, i) => <FileInput key={d} id={`iq-doc${i}`} label={d} file={files[d]} onChange={(x) => setFiles((s) => ({ ...s, [d]: x }))} />)}</>}
          <Area id="iq-notes" label="Anything else the insurer should know (optional)" value={f.notes} onChange={set('notes')} />
          <Check checked={consent} onChange={setConsent} label="These details are true, and the insurers I chose may see them with my name, phone and email." />
        </>
      )}
    </div>
  );
  return (
    <>
      <RequestFlowModal title="Ask for quotations" width={680} stepLabels={['Details', 'Review', 'Sent']} form={form} canReview={!!subject} validate={validate} reviewTitle="Check your request" reviewNotice="This only asks for prices. You are not insured, and nothing is owed."
        review={subject && <SummaryRows rows={[
          { label: 'Type', value: CATEGORY[category] }, { label: PICK[category], value: subject.label }, { label: 'Commodity', value: title(f.commodity) }, crop && { label: 'Season and area', value: `${SEASON[f.season]}, ${f.areaAcres} acres` }, { label: 'Quantity', value: tonnes(f.quantityTons) }, { label: 'Declared value', value: pkr(f.declaredValue) }, { label: 'Cover', value: `${day(f.coverFrom)} to ${day(f.coverTo)} (${facts.days} days)` },
          { label: 'Risks', value: riskNames(risks) || 'As offered by the insurer' }, { label: 'Insurers', value: picked.map((p) => p.institution.name).join(', ') }, { label: 'Documents', value: needed.filter((d) => files[d]).join(', ') || 'None added' },
        ].filter(Boolean)} />}
        confirmLabel="Send request" confirmingLabel="Sending…" onSubmit={submit} onClose={() => onClose()} onDone={() => onClose(true)} onLogin={openLogin}
        success={(r) => ({ icon: 'shield', title: 'Request sent', reference: r.requestNumber, referenceLabel: 'Request', message: r.failed?.length ? `These documents could not be uploaded: ${r.failed.join(', ')}. Add them under My insurance.` : 'We will tell you when an insurer answers.', status: 'Waiting for quotations', nextSteps: ['Each insurer sends its own quotation, asks a question or declines.', 'Compare the quotations and choose one.', 'You are insured only after the insurer confirms your payment and issues the policy.'] })} />
      {plot && <PlotDialog onSaved={load} onClose={() => setPlot(false)} />}
    </>
  );
}

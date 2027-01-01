// Create or correct an auction: details, review, sent for approval. The draft is saved only on confirm; trying again after a
// dropped connection continues the same draft.
import { useEffect, useRef, useState } from 'react';
import { apiCreateAuction, apiLinkRiceScan, apiMyRiceScans, apiSubmitAuction, apiUpdateAuction } from '../../lib/api';
import useRequestId from '../../lib/useRequestId';
import { blankTermsForm, describeTerms, formFromTerms, termsFromForm, validateTermsForm } from '../../lib/paymentTerms';
import { amountOf, day, extensionLabel, fromLocalInput, moment, pkr, requirementLabel, toLocalInput, toleranceLabel } from '../../lib/auctions';
import PaymentTermsEditor from '../PaymentTermsEditor';
import { Alert, Btn, RequestFlowModal, SummaryRows } from '../ui';
import { Area, Check, Grid, Heading, Input, Select } from './shared';
import T from '../../theme';

const numeric = (m) => m.valueType === 'QUANTITATIVE';
const num = (v) => (v === '' || v == null ? undefined : Number(v));
const inHours = (h) => toLocalInput(new Date(Math.ceil((Date.now() + h * 3600000) / 1800000) * 1800000));

export default function AuctionFormModal({ options, auction: a, type: firstType, onTest, onClose }) {
  const d = options.defaults;
  const [f, setF] = useState(() => ({
    type: a?.type || firstType, title: a?.title || '', receiptId: a?.own?.receiptId || '', certificateId: a?.own?.certificateId || '', cropId: a?.cropId || '', variety: a?.variety || '', stageName: a?.stageName || '', unit: a?.unit || '', quantity: a ? String(a.quantity) : '',
    locationCity: a?.locationCity || '', locationProvince: a?.locationProvince || '', deliveryTerms: a?.deliveryTerms || '', deliveryBy: a?.deliveryBy?.slice(0, 10) || '', transportBy: a?.transportBy || 'BUYER', conditions: a?.conditions || '',
    openingPrice: a ? String(a.openingPrice) : '', reservePrice: a?.own?.reservePrice ?? '', limitPrice: a?.limitPrice ?? '', increment: a ? String(a.increment) : '', allowPartial: !!a?.allowPartial, minBidQuantity: a?.minBidQuantity ?? '',
    startsAt: toLocalInput(a?.startsAt) || inHours(24), closesAt: toLocalInput(a?.closesAt) || inHours(27), extend: a ? a.extensionSec > 0 : d.extensionSec > 0, inspectionDays: String(a?.inspectionDays ?? d.inspectionDays), participantDeposit: a?.participantDeposit ?? '', creatorDeposit: a?.own?.creatorDeposit ?? '',
  }));
  const [terms, setTerms] = useState(a?.paymentTerms ? formFromTerms(a.paymentTerms) : blankTermsForm('FULL_ADVANCE'));
  const [limits, setLimits] = useState(() => Object.fromEntries((a?.tolerances || []).map((t) => [t.metricId, { direction: t.direction, limit: t.limit ?? '' }])));
  const [needs, setNeeds] = useState(() => Object.fromEntries((a?.requirements || []).map((r) => [r.metricId, { min: r.min ?? '', max: r.max ?? '' }])));
  // Optional extra: a rice scan shown beside the certificate. It never replaces the certificate.
  const [scans, setScans] = useState([]);
  const [scanId, setScanId] = useState('');
  const scanLinked = useRef(null);
  useEffect(() => { apiMyRiceScans().then((r) => setScans((r?.data || []).filter((s) => s.status === 'COMPLETED'))).catch(() => {}); }, []);
  const set = (patch) => setF((s) => ({ ...s, ...patch }));
  const on = (k) => (v) => set({ [k]: v });
  const selling = f.type === 'SELLER';
  const receipt = options.receipts.find((r) => r.id === f.receiptId);
  const certificate = receipt?.certificates.find((c) => c.id === f.certificateId);
  const usable = (receipt?.certificates || []).filter((c) => !c.problem || c.id === f.certificateId);
  const crop = options.crops.find((c) => c.id === f.cropId);
  const isRice = /rice|paddy|basmati/i.test(crop?.name || '');
  const metrics = (crop?.metrics || []).filter((m) => m.required);
  const limitOf = (m) => limits[m.id] || (numeric(m) ? { direction: m.unit === '%' ? 'HIGHER' : 'LOWER', limit: '' } : { direction: 'SAME', limit: '' });
  const pickReceipt = (receiptId) => { const r = options.receipts.find((x) => x.id === receiptId); const good = (r?.certificates || []).filter((c) => !c.problem); set({ receiptId, certificateId: '', cropId: '', ...(good.length === 1 && fromCertificate(good[0])) }); };
  const fromCertificate = (c) => ({ certificateId: c.id, cropId: c.cropId, variety: c.variety, stageName: c.stageName || '' });

  const tolerances = () => metrics.map((m) => { const l = limitOf(m); return { metricId: m.id, direction: l.direction, ...(l.direction !== 'SAME' && { limit: num(l.limit) }) }; });
  const requirements = () => metrics.filter(numeric).map((m) => ({ metricId: m.id, min: num(needs[m.id]?.min), max: num(needs[m.id]?.max) })).filter((r) => r.min !== undefined || r.max !== undefined);
  const extension = f.extend ? { extensionWindowSec: a?.extensionWindowSec || d.extensionWindowSec || 300, extensionSec: a?.extensionSec || d.extensionSec || 300, maxExtensions: a?.maxExtensions || d.maxExtensions } : { extensionWindowSec: 0, extensionSec: 0 };
  const payload = () => ({
    type: f.type, title: f.title.trim(), cropId: f.cropId, variety: f.variety.trim() || undefined, stageName: f.stageName || undefined, unit: f.unit, quantity: num(f.quantity), deliveryBy: f.deliveryBy, transportBy: f.transportBy, deliveryTerms: f.deliveryTerms.trim() || undefined, conditions: f.conditions.trim() || undefined, paymentTerms: termsFromForm(terms),
    ...(selling ? { receiptId: f.receiptId, certificateId: f.certificateId, reservePrice: num(f.reservePrice) } : { locationCity: f.locationCity.trim(), locationProvince: f.locationProvince.trim(), requirements: requirements() }),
    openingPrice: num(f.openingPrice), limitPrice: num(f.limitPrice), increment: num(f.increment), allowPartial: f.allowPartial, minBidQuantity: f.allowPartial ? num(f.minBidQuantity) : undefined, startsAt: fromLocalInput(f.startsAt), closesAt: fromLocalInput(f.closesAt), ...extension, tolerances: tolerances(), inspectionDays: num(f.inspectionDays),
    ...(options.depositBank && { participantDeposit: num(f.participantDeposit), creatorDeposit: num(f.creatorDeposit) }),
  });

  const validate = () => {
    if (selling && !receipt) return 'Choose the stored goods you want to sell.';
    if (selling && !certificate) return 'Choose the laboratory certificate for these goods.';
    if (!crop) return 'Choose the crop.';
    if (f.title.trim().length < 5) return 'Enter a title of at least 5 characters.';
    if (!(num(f.quantity) > 0)) return 'Enter the quantity.';
    if (!f.unit) return 'Choose the unit.';
    if (!selling && (!f.locationCity.trim() || !f.locationProvince.trim())) return 'Enter the city and province where you need the goods.';
    if (!(num(f.openingPrice) > 0)) return selling ? 'Enter the opening price.' : 'Enter the highest price you accept.';
    if (!(num(f.increment) > 0)) return 'Enter the price step.';
    if (selling && num(f.reservePrice) < num(f.openingPrice)) return 'The reserve price cannot be below the opening price.';
    if (!f.startsAt || !f.closesAt) return 'Enter when the auction starts and closes.';
    if (new Date(f.startsAt) <= new Date()) return 'The auction must start in the future.';
    const minutes = (new Date(f.closesAt) - new Date(f.startsAt)) / 60000;
    if (minutes < d.minDurationMinutes) return `The auction must run for at least ${d.minDurationMinutes} minutes.`;
    if (minutes > d.maxDurationDays * 1440) return `The auction can run for at most ${d.maxDurationDays} days.`;
    if (!f.deliveryBy) return 'Enter the expected delivery date.';
    if (new Date(`${f.deliveryBy}T23:59`) < new Date(f.closesAt)) return 'The delivery date must be after the auction closes.';
    const open = metrics.find((m) => limitOf(m).direction !== 'SAME' && !(Number(limitOf(m).limit) >= 0 && limitOf(m).limit !== ''));
    if (open) return `Enter the accepted difference for ${open.name}.`;
    return validateTermsForm(terms) || null;
  };

  const saved = useRef(a?.id || null);
  const key = useRequestId('auction-draft'); // one draft per dialog
  const submit = async () => {
    const data = payload();
    if (saved.current) await apiUpdateAuction(saved.current, data);
    else { const made = await apiCreateAuction(data, key()); saved.current = made.id; if (made.title !== data.title || made.quantity !== data.quantity) await apiUpdateAuction(made.id, data); }
    const sent = await apiSubmitAuction(saved.current);
    // The auction is already sent, so a problem here is reported on the last page and never repeats the auction.
    if (selling && isRice && scanId) scanLinked.current = await apiLinkRiceScan(scanId, { auctionId: saved.current }).then(() => true, () => false);
    return sent;
  };

  const names = Object.fromEntries(metrics.map((m) => [m.id, m]));
  const form = (
    <>
      {selling ? (
        <>
          <Select id="af-receipt" label="Stored goods" value={f.receiptId} onChange={pickReceipt} options={[['', options.receipts.length ? 'Choose stored goods' : 'You have no stored goods'], ...options.receipts.map((r) => [r.id, `${r.commodity}${r.variety ? ` (${r.variety})` : ''}, ${r.availableTons} tons free, ${r.warehouse.name}, ${r.receiptNumber}`])]} hint="Only goods in an AgriConnect warehouse can be auctioned." />
          {receipt && usable.length === 0 && <Alert tone="warn" title="These goods need a laboratory certificate" style={{ marginBottom: 14 }}>{receipt.certificates[0]?.problem && <p style={{ margin: '0 0 8px' }}>{receipt.certificates[0].problem}</p>}<Btn size="sm" onClick={() => onTest(receipt.id)}>Request a test</Btn></Alert>}
          {usable.length > 0 && <Select id="af-cert" label="Laboratory certificate" value={f.certificateId} onChange={(v) => { const c = usable.find((x) => x.id === v); set(c ? fromCertificate(c) : { certificateId: '' }); }} options={[['', 'Choose a certificate'], ...usable.map((c) => [c.id, `${c.certificateNumber}, ${c.variety}, ${c.certifiedTons} tons, valid until ${day(c.validUntil)}`])]} />}
          {certificate?.problem && <Alert tone="danger" style={{ marginBottom: 14 }}>{certificate.problem}</Alert>}
        </>
      ) : (
        <Grid>
          <Select id="af-crop" label="Crop" value={f.cropId} onChange={(cropId) => set({ cropId, stageName: '' })} options={[['', 'Choose a crop'], ...options.crops.map((c) => [c.id, c.name])]} />
          <Input id="af-variety" label="Variety (optional)" value={f.variety} onChange={on('variety')} maxLength={80} />
          {crop?.stages.length > 0 && <Select id="af-stage" label="Form of the goods" value={f.stageName} onChange={on('stageName')} options={[['', 'Any'], ...crop.stages.map((s) => [s.name, s.name])]} />}
          <Input id="af-city" label="Deliver to: city" value={f.locationCity} onChange={on('locationCity')} maxLength={80} /><Input id="af-prov" label="Province" value={f.locationProvince} onChange={on('locationProvince')} maxLength={80} />
        </Grid>
      )}
      {selling && isRice && scans.length > 0 && <Select id="af-scan" label="Rice photo analysis (optional)" hint="Extra information for bidders. It does not replace the laboratory certificate." value={scanId} onChange={setScanId} options={[['', 'None'], ...scans.map((s) => [s.id, `${s.scanNumber}, ${day(s.createdAt)}${s.sampleReference ? `, ${s.sampleReference}` : ''}`])]} />}
      <Input id="af-title" label="Auction title" value={f.title} onChange={on('title')} maxLength={140} />
      <Grid><Input id="af-qty" label={selling ? 'Quantity to sell' : 'Quantity needed'} type="number" min="0" step="0.001" value={f.quantity} onChange={on('quantity')} hint={certificate ? `${receipt.availableTons} tons free, ${certificate.certifiedTons} tons certified` : undefined} /><Select id="af-unit" label="Unit" value={f.unit} onChange={on('unit')} options={[['', 'Choose a unit'], ...options.units.map((u) => [u.name, u.name])]} /></Grid>
      <Check checked={f.allowPartial} onChange={on('allowPartial')} label={selling ? 'Several buyers may share the quantity' : 'Several sellers may each supply a part'} />
      {f.allowPartial && <Input id="af-min" label={`Smallest quantity per ${selling ? 'bid' : 'offer'} (optional)`} type="number" min="0" step="0.001" value={f.minBidQuantity} onChange={on('minBidQuantity')} />}

      <Heading>Price per {f.unit || 'unit'}</Heading>
      <Grid>
        <Input id="af-open" label={selling ? 'Opening price (₨)' : 'Highest price you accept (₨)'} type="number" min="0" step="0.01" value={f.openingPrice} onChange={on('openingPrice')} />
        <Input id="af-step" label={selling ? 'Smallest increase (₨)' : 'Smallest reduction (₨)'} type="number" min="0" step="0.01" value={f.increment} onChange={on('increment')} />
        {selling && <Input id="af-reserve" label="Reserve price (₨, optional)" type="number" min="0" step="0.01" value={f.reservePrice} onChange={on('reservePrice')} hint="Bidders see only whether it is met." />}
        <Input id="af-limit" label={selling ? 'Highest price allowed (₨, optional)' : 'Lowest price allowed (₨, optional)'} type="number" min="0" step="0.01" value={f.limitPrice} onChange={on('limitPrice')} />
      </Grid>

      <Heading>Time</Heading>
      <Grid><Input id="af-start" label="Starts" type="datetime-local" value={f.startsAt} onChange={on('startsAt')} /><Input id="af-close" label="Closes" type="datetime-local" value={f.closesAt} onChange={on('closesAt')} /></Grid>
      <Check checked={f.extend} onChange={on('extend')} label="Extend the auction when a bid arrives near the end" />
      {f.extend && <p style={{ fontSize: 12, color: T.muted, margin: '-4px 0 12px 25px' }}>{extensionLabel(extension)}.</p>}

      <Heading>Delivery and payment</Heading>
      <Grid><Input id="af-deliver" label="Expected delivery date" type="date" value={f.deliveryBy} onChange={on('deliveryBy')} /><Select id="af-transport" label="Who arranges transport" value={f.transportBy} onChange={on('transportBy')} options={[['BUYER', 'Buyer'], ['SELLER', 'Seller']]} /></Grid>
      <Area id="af-dterms" label="Delivery requirements (optional)" value={f.deliveryTerms} onChange={on('deliveryTerms')} />
      <PaymentTermsEditor idPrefix="af-pt" value={terms} onChange={setTerms} />
      {options.depositBank && <Grid><Input id="af-pdep" label="Deposit from each participant (₨, optional)" type="number" min="0" value={f.participantDeposit} onChange={on('participantDeposit')} hint={`Paid to ${options.depositBank}, not AgriConnect.`} /><Input id="af-cdep" label="Deposit you pay (₨, optional)" type="number" min="0" value={f.creatorDeposit} onChange={on('creatorDeposit')} /></Grid>}

      {crop && (
        <>
          <Heading>Quality</Heading>
          <p style={{ fontSize: 13, margin: '0 0 10px' }}>After delivery the buyer may order an inspection. State how much each result may differ from the certificate.</p>
          {metrics.map((m) => {
            const l = limitOf(m); const change = (p) => setLimits((s) => ({ ...s, [m.id]: { ...l, ...p } }));
            return (
              <fieldset key={m.id} style={{ border: `1px solid ${T.border}`, borderRadius: 10, padding: '10px 14px 0', margin: '0 0 10px' }}>
                <legend style={{ fontSize: 13, fontWeight: 600, padding: '0 6px' }}>{m.name}{certificate && <span style={{ fontWeight: 400, color: T.muted }}> (certified: {certificate.results.find((r) => r.metricId === m.id)?.value}{m.unit})</span>}</legend>
                {!numeric(m) ? <p style={{ fontSize: 13, margin: '0 0 10px' }}>Must be the same as on the certificate.</p> : (
                  <Grid min={130}>
                    {!selling && <><Input id={`mn-${m.id}`} label={`Needed, at least${m.unit ? ` (${m.unit})` : ''}`} type="number" step="any" value={needs[m.id]?.min} onChange={(min) => setNeeds((s) => ({ ...s, [m.id]: { ...s[m.id], min } }))} /><Input id={`mx-${m.id}`} label={`Needed, at most${m.unit ? ` (${m.unit})` : ''}`} type="number" step="any" value={needs[m.id]?.max} onChange={(max) => setNeeds((s) => ({ ...s, [m.id]: { ...s[m.id], max } }))} /></>}
                    <Input id={`tl-${m.id}`} label={`Accepted difference for ${m.name}${m.unit ? ` (${m.unit})` : ''}`} type="number" min="0" step="any" value={l.limit} onChange={(limit) => change({ limit })} />
                    <Select id={`td-${m.id}`} label="Direction" value={l.direction} onChange={(direction) => change({ direction })} options={[['HIGHER', 'Not higher by more'], ['LOWER', 'Not lower by more'], ['EITHER', 'Either way'], ['SAME', 'Must be the same']]} />
                  </Grid>
                )}
              </fieldset>
            );
          })}
          <Input id="af-insp" label="Days to order an inspection after delivery" type="number" min="1" max="30" value={f.inspectionDays} onChange={on('inspectionDays')} />
        </>
      )}
      <Area id="af-cond" label="Other conditions (optional)" value={f.conditions} onChange={on('conditions')} />
    </>
  );

  return (
    <RequestFlowModal
      title={a ? 'Correct auction' : selling ? 'New seller auction' : 'New request for offers'} width={700} stepLabels={['Details', 'Review', 'Sent']} form={form} validate={validate} canReview={options.crops.length > 0}
      reviewNotice={selling ? 'Your goods are reserved as soon as you send this. The terms cannot be changed after AgriConnect approves the auction.' : 'The terms cannot be changed after AgriConnect approves the auction.'}
      review={crop ? (
        <SummaryRows rows={[
          { label: 'Title', value: f.title }, { label: 'Crop', value: [crop.name, f.variety, f.stageName].filter(Boolean).join(', ') }, selling && { label: 'Receipt', value: receipt?.receiptNumber }, selling && isRice && scanId && { label: 'Rice photo analysis', value: scans.find((s) => s.id === scanId)?.scanNumber }, selling && { label: 'Certificate', value: certificate?.certificateNumber }, { label: 'Quantity', value: amountOf(f.quantity, f.unit) }, { label: 'Shared quantity', value: f.allowPartial ? 'Allowed' : 'No' },
          { label: selling ? 'Opening price' : 'Highest price', value: `${pkr(f.openingPrice)} per ${f.unit}` }, { label: `Total at ${selling ? 'the opening' : 'the highest'} price`, value: pkr(f.quantity * f.openingPrice) }, selling && f.reservePrice !== '' && { label: 'Reserve price', value: pkr(f.reservePrice) }, f.limitPrice !== '' && { label: selling ? 'Highest price allowed' : 'Lowest price allowed', value: pkr(f.limitPrice) }, { label: 'Price step', value: pkr(f.increment) },
          { label: 'Starts', value: moment(f.startsAt) }, { label: 'Closes', value: moment(f.closesAt) }, { label: 'Extensions', value: extensionLabel(extension) }, { label: 'Deliver by', value: day(f.deliveryBy) }, { label: 'Transport', value: f.transportBy === 'BUYER' ? 'Buyer arranges' : 'Seller arranges' }, { label: 'Payment', value: describeTerms(termsFromForm(terms)) },
          num(f.participantDeposit) > 0 && { label: 'Participant deposit', value: pkr(f.participantDeposit) }, num(f.creatorDeposit) > 0 && { label: 'Your deposit', value: pkr(f.creatorDeposit) },
          ...(!selling ? requirements().map((r) => ({ label: `${names[r.metricId].name} needed`, value: requirementLabel({ ...r, unit: names[r.metricId].unit }) })) : []),
          ...tolerances().map((t) => ({ label: `${names[t.metricId].name}, accepted difference`, value: toleranceLabel({ ...t, unit: names[t.metricId].unit }) })), { label: 'Inspection', value: `Within ${f.inspectionDays} days of delivery` },
        ].filter(Boolean)} />
      ) : null}
      confirmLabel="Send for approval" confirmingLabel="Sending…" onSubmit={submit}
      success={(r) => ({ icon: 'chart', title: 'Sent for approval', reference: r.auctionNumber, referenceLabel: 'Auction', status: 'Waiting for AgriConnect', nextSteps: [scanLinked.current === false && 'The rice photo analysis could not be added. Add it from the Rice Analyzer, under My scans.', num(f.creatorDeposit) > 0 && 'Pay your deposit and report it on the auction page.', 'AgriConnect checks the auction and tells you the result.', 'After approval, everyone can see it and join.'].filter(Boolean) })}
      onClose={onClose}
    />
  );
}

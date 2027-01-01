import { useState, useEffect, useRef } from 'react';
import { apiCreateProduct, apiGetMyReceipts, apiUpdateProduct, apiGetCategories, apiGetCities, apiGetUnits, apiGetQualityCrops, apiUploadProductMedia, apiDeleteProductMedia, apiSetProductMediaPrimary, resolveMediaUrl } from '../../lib/api';
import ListingPhotos from './ListingPhotos';
import { formatUnit, perUnit, qtyWithUnit } from '../../lib/units';
import RequestFlowModal from '../ui/RequestFlowModal';
import PaymentTermsEditor from '../PaymentTermsEditor';
import PaymentTermsView from '../PaymentTermsView';
import { blankTermsForm, formFromTerms, termsFromForm, validateTermsForm, describeTerms, money } from '../../lib/paymentTerms';
import T from '../../theme';
import { inputStyle, labelStyle } from '../ui/formStyles';

import Icon from '../ui/Icon';
// ─── NEW LISTING MODAL ─────────────────────────────────────────────────────────
export const RICE_STAGES = ['PADDY', 'BROWN_RICE', 'MILLED_WHITE', 'WHITE_RICE', 'PARBOILED'];

// A number input that shows the selected unit inside the field, e.g. "500 | Kg"
// or "₨ 400 | / Kg", so the seller always sees what the number means.
function UnitField({ id, prefix, suffix, ...props }) {
  const side = { position: 'absolute', top: 0, bottom: 0, display: 'flex', alignItems: 'center', fontSize: 13, color: T.muted, pointerEvents: 'none', fontWeight: 500 };
  return (
    <div style={{ position: 'relative' }}>
      {prefix && <span style={{ ...side, left: 12 }}>{prefix}</span>}
      <input id={id} type="number" {...props}
        style={{ ...inputStyle, paddingLeft: prefix ? 30 : 12, paddingRight: suffix ? Math.min(14 + suffix.length * 8, 130) : 12 }} />
      {suffix && <span data-testid={`${id}-unit`} style={{ ...side, right: 12 }}>{suffix}</span>}
    </div>
  );
}

// Rice quality fields shown on the listing form: [label, field, max]. Blank = not provided; 0 is a real value.
export const RICE_QUALITY_FIELDS = [
  ['Moisture %', 'moisturePct', 100], ['Grain Length (mm)', 'grainLengthMm', 20], ['Grain Width (mm)', 'grainWidthMm', 10],
  ['Broken %', 'brokenPct', 100], ['Chalkiness %', 'chalkinessPct', 100], ['Whiteness index', 'whitenessIndex', 100],
  ['Milling yield %', 'millingYieldPct', 100], ['Purity %', 'purityPct', 100],
];
export const qualityValue = (v) => (v === '' || v == null || Number.isNaN(Number(v)) ? undefined : Number(v));
export const qualityError = (v, max) => (v === '' || v == null ? '' : Number(v) < 0 || Number(v) > max ? `Enter 0 to ${max}` : '');

export function NewListingModal({ onClose, onCreated, listing, onSaved }) {
  const raw = listing?._raw;
  const editing = !!raw;
  const rd = raw?.riceDetails || {};
  const num = (v) => (v === null || v === undefined ? '' : String(v));
  const [form, setForm] = useState(editing ? {
    category: raw.category, name: raw.name || '', description: raw.description || '',
    quantity: num(raw.quantity), unit: raw.unit || '', askingPrice: num(raw.askingPrice), minOrderQty: num(raw.minOrderQty),
    locationCity: raw.locationCity || '', locationProvince: raw.locationProvince || 'Punjab',
    harvestDate: raw.harvestDate ? String(raw.harvestDate).slice(0, 10) : '',
    packagingType: raw.packagingType || '', deliveryTerms: raw.deliveryTerms || '',
    stageName: raw.stageName || '',
    stage: rd.stage || 'MILLED_WHITE', variety: rd.variety || '', moisturePct: num(rd.moisturePct),
    grainLengthMm: num(rd.grainLengthMm), brokenPct: num(rd.brokenPct), purityPct: num(rd.purityPct),
    grainWidthMm: num(rd.grainWidthMm), whitenessIndex: num(rd.whitenessIndex), chalkinessPct: num(rd.chalkinessPct), millingYieldPct: num(rd.millingYieldPct),
  } : {
    category: 'rice', name: '', description: '', quantity: '', unit: '40kg bags',
    askingPrice: '', minOrderQty: '', locationCity: '', locationProvince: 'Punjab',
    harvestDate: '', packagingType: '', deliveryTerms: '', stageName: '', receiptId: '',
    // Rice-specific (optional, only sent if category is RICE)
    stage: 'MILLED_WHITE', variety: '', moisturePct: '', grainLengthMm: '', brokenPct: '', purityPct: '',
    grainWidthMm: '', whitenessIndex: '', chalkinessPct: '', millingYieldPct: '',
  });
  const hadTerms = !!raw?.paymentTerms;
  const [termsOn, setTermsOn] = useState(hadTerms);
  const [terms, setTerms] = useState(hadTerms ? formFromTerms(raw.paymentTerms) : blankTermsForm());
  const [categories, setCategories] = useState([
    { slug: 'rice', name: 'Rice', icon: 'wheat' }, { slug: 'paddy', name: 'Paddy', icon: 'wheat' },
    { slug: 'wheat', name: 'Wheat', icon: 'leaf' }, { slug: 'maize', name: 'Maize', icon: 'sprout' },
    { slug: 'pulses', name: 'Pulses', icon: 'leaf' }, { slug: 'oil-seeds', name: 'Oil Seeds', icon: 'droplet' },
  ]); // instant fallback; replaced once the real admin-managed list loads
  const [cities, setCities] = useState([]);
  // Goods in an AgriConnect warehouse can be tied to their receipt, so the same stock is not listed twice.
  const [receipts, setReceipts] = useState([]);
  useEffect(() => {
    if (!editing) apiGetMyReceipts().then(r => setReceipts((Array.isArray(r) ? r : []).filter(x => x.status === 'ACTIVE'))).catch(() => setReceipts([]));
  }, [editing]);
  const [units, setUnits] = useState([]);
  // Photos: existing server photos (editing) + newly chosen files. First = cover.
  const [photos, setPhotos] = useState(() => (raw?.media || [])
    .filter(m => m.type === 'image')
    .sort((a, b) => (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0) || (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map(m => ({ key: m.id, kind: 'existing', id: m.id, url: resolveMediaUrl(m.url), isPrimary: !!m.isPrimary })));
  const originalPhotos = useRef(photos);
  // Progress of the photo step survives a failed attempt, so Retry never
  // creates the listing twice or re-uploads what already went through.
  const progress = useRef({ result: null, deleted: new Set(), uploaded: null, coverDone: false });

  useEffect(() => {
    apiGetCategories().then(setCategories).catch(() => {});
  }, []);

  // Stages of other crops come from the crop catalogue (admin-managed).
  const [crops, setCrops] = useState([]);
  useEffect(() => {
    apiGetQualityCrops().then(c => setCrops(Array.isArray(c) ? c : [])).catch(() => setCrops([]));
  }, []);
  const catalogueStages = form.category === 'rice' ? [] : crops.filter(c => c.categorySlug === form.category).flatMap(c => c.stages || []);

  useEffect(() => {
    apiGetCities().then(setCities).catch(() => setCities([]));
  }, []);

  // Units depend on which category is currently selected — re-fetch whenever
  // it changes so e.g. picking "Cotton" surfaces "Bales" in the dropdown.
  useEffect(() => {
    apiGetUnits(form.category).then(list => {
      setUnits(list);
      // If the previously-selected unit isn't valid for the new category, clear it
      if (!editing && form.unit && !list.some(u => u.name === form.unit)) {
        set('unit', '');
      }
    }).catch(() => setUnits([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.category]);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));


  const validate = () => {
    if (!form.name || !form.quantity || !form.askingPrice || !form.minOrderQty || !form.locationCity) {
      return 'Please fill in all required fields: name, quantity, price, min. order, and location';
    }
    if (form.category === 'rice') {
      const bad = RICE_QUALITY_FIELDS.find(([, key, max]) => qualityError(form[key], max));
      if (bad) return `${bad[0]}: ${qualityError(form[bad[1]], bad[2]).toLowerCase()}`;
    }
    return termsOn ? validateTermsForm(terms) : null;
  };

  const buildPayload = () => ({
    ...(!editing && { category: form.category, unit: form.unit, receiptId: form.receiptId || undefined }), // fixed once created
    name: form.name,
    description: form.description || undefined,
    quantity: Number(form.quantity),
    askingPrice: Number(form.askingPrice),
    minOrderQty: Number(form.minOrderQty),
    locationCity: form.locationCity,
    locationProvince: form.locationProvince,
    harvestDate: form.harvestDate || undefined,
    packagingType: form.packagingType || undefined,
    deliveryTerms: form.deliveryTerms || undefined,
    ...(termsOn ? { paymentTerms: termsFromForm(terms) } : {}),
    ...(form.category !== 'rice' && (form.stageName || editing) ? { stageName: form.stageName } : {}),
    ...(form.category === 'rice' && form.variety ? {
      riceDetails: {
        stage: form.stage,
        variety: form.variety,
        // A blank field is "not provided"; a real 0 (e.g. 0% chalkiness) is kept.
        ...Object.fromEntries(RICE_QUALITY_FIELDS.map(([, key]) => [key, qualityValue(form[key])])),
      },
    } : {}),
  });

  // The parent's onCreated/onSaved closes this modal, so hold the result until the
  // person dismisses the success screen (Done or the X), then hand it over once.
  const saved = useRef(null);

  const syncPhotos = async (productId) => {
    const p = progress.current;
    // 1. delete photos the seller removed or replaced (existing ones no longer listed)
    const keep = new Set(photos.filter(x => x.kind === 'existing').map(x => x.id));
    for (const old of originalPhotos.current) {
      if (!keep.has(old.id) && !p.deleted.has(old.id)) { await apiDeleteProductMedia(old.id); p.deleted.add(old.id); }
    }
    // 2. upload the new files in the order shown
    const fresh = photos.filter(x => x.kind === 'new');
    if (fresh.length && !p.uploaded) {
      const created = await apiUploadProductMedia(productId, fresh.map(x => x.file), 'image');
      p.uploaded = Array.isArray(created) ? created : [created];
    }
    // 3. make the first photo the cover if it is not already
    if (photos.length && !p.coverDone) {
      const first = photos[0];
      const target = first.kind === 'existing'
        ? (first.isPrimary ? null : first.id)
        : (p.uploaded?.[fresh.indexOf(first)]?.isPrimary ? null : p.uploaded?.[fresh.indexOf(first)]?.id);
      if (target) await apiSetProductMediaPrimary(target);
      p.coverDone = true;
    }
  };

  const onSubmit = async () => {
    const p = progress.current;
    if (!p.result) {
      p.result = (await (editing ? apiUpdateProduct(raw.id, buildPayload()) : apiCreateProduct(buildPayload()))) ?? {};
      saved.current = p.result;
    }
    const productId = editing ? raw.id : p.result.id;
    try {
      await syncPhotos(productId);
    } catch (e) {
      const err = new Error(`Your listing was ${editing ? 'saved' : 'created'}, but the photos could not be fully uploaded: ${e.message || 'upload failed'}. Press the button again to retry just the photos.`);
      err.status = e.status;
      throw err;
    }
    return p.result;
  };
  const dismiss = () => {
    if (saved.current) { const r = saved.current; saved.current = null; (editing ? onSaved(r) : onCreated(r)); }
    else onClose();
  };

  const review = (
    <>
      <div style={{ background: T.surface, borderRadius: 10, padding: '10px 14px', marginBottom: 12, fontSize: 13 }}>
        <div><strong>{form.name}</strong> · {form.category}</div>
        <div>{qtyWithUnit(form.quantity, form.unit) || form.quantity} at {money(form.askingPrice)}{perUnit(form.unit)}</div>
        <div>Minimum Order: {qtyWithUnit(form.minOrderQty, form.unit) || form.minOrderQty}</div>
        <div style={{ color: T.muted }}>{photos.length ? `${photos.length} photo${photos.length === 1 ? '' : 's'} (${photos.filter(x => x.kind === 'new').length} to upload)` : 'No photos'}</div>
        <div style={{ color: T.muted }}>{form.locationCity}, {form.locationProvince}</div>
        {form.receiptId && <div>Warehouse receipt: {receipts.find(r => r.id === form.receiptId)?.receiptNumber}</div>}
      </div>
      {photos.length > 0 && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
          {photos.slice(0, 6).map((ph, i) => (
            <img key={ph.key} src={ph.kind === 'new' ? ph.preview : ph.url} alt={`Photo ${i + 1}${i === 0 ? ' (cover)' : ''}`} style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 8, border: `2px solid ${i === 0 ? T.gold : T.border}` }} />
          ))}
          {photos.length > 6 && <span style={{ alignSelf: 'center', fontSize: 12, color: T.muted }}>+{photos.length - 6} more</span>}
        </div>
      )}
      <div style={{ border: `1px solid ${T.border}`, borderRadius: 10, padding: '10px 14px' }}>
        {termsOn ? <PaymentTermsView terms={termsFromForm(terms)} total={Number(form.askingPrice) * Number(form.minOrderQty)} /> : <span style={{ color: T.muted }}>No payment terms set - each buyer proposes their own.</span>}
      </div>
    </>
  );

  return (
    <RequestFlowModal
      title={editing ? `Edit Listing — ${raw.name}` : 'Create New Listing'}
      stepLabels={['Details', 'Review', editing ? 'Saved' : 'Created']}
      form={<>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 10, marginBottom: 12 }}>
        <div>
          <label htmlFor="newlistingmodal-f1" style={labelStyle}>CATEGORY</label>
          <select id="newlistingmodal-f1" value={form.category} onChange={e => set('category', e.target.value)} disabled={editing} style={inputStyle}>
            {categories.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="newlistingmodal-f2" style={labelStyle}>PRODUCT NAME *</label>
          <input id="newlistingmodal-f2" value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. 1121 Basmati — Milled White" style={inputStyle} />
        </div>
      </div>

      {receipts.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <label htmlFor="newlistingmodal-receipt" style={labelStyle}>STORED IN A WAREHOUSE? (OPTIONAL)</label>
          <select id="newlistingmodal-receipt" value={form.receiptId} onChange={e => set('receiptId', e.target.value)} style={inputStyle}>
            <option value="">No, or not on AgriConnect</option>
            {receipts.map(r => <option key={r.id} value={r.id}>{r.receiptNumber}: {r.quantityTons} tons of {r.commodity}{r.warehouse?.name ? `, ${r.warehouse.name}` : ''}</option>)}
          </select>
        </div>
      )}

      <div style={{ marginBottom: 12 }}>
        <label htmlFor="newlistingmodal-f3" style={labelStyle}>DESCRIPTION</label>
        <textarea id="newlistingmodal-f3" value={form.description} onChange={e => set('description', e.target.value)} rows={2} placeholder="Describe quality, certifications, export suitability..." style={{ ...inputStyle, resize: 'vertical' }} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 10, marginBottom: 12 }}>
        <div>
          <label htmlFor="newlistingmodal-f4" style={labelStyle}>QUANTITY *</label>
          <UnitField id="newlistingmodal-f4" value={form.quantity} onChange={e => set('quantity', e.target.value)} placeholder="500" suffix={formatUnit(form.unit)} />
        </div>
        <div>
          <label htmlFor="newlistingmodal-f5" style={labelStyle}>UNIT</label>
          <select id="newlistingmodal-f5" value={form.unit} onChange={e => set('unit', e.target.value)} disabled={editing} style={inputStyle}>
            <option value="">— Select unit —</option>
            {editing && form.unit && !units.some(u => u.name === form.unit) && <option value={form.unit}>{formatUnit(form.unit)}</option>}
            {units.map(u => <option key={u.id} value={u.name}>{formatUnit(u.name)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="newlistingmodal-f6" style={labelStyle}>MIN. ORDER *</label>
          <UnitField id="newlistingmodal-f6" value={form.minOrderQty} onChange={e => set('minOrderQty', e.target.value)} placeholder="50" suffix={formatUnit(form.unit)} />
        </div>
      </div>

      <div style={{ marginBottom: 12 }}>
        <label htmlFor="newlistingmodal-f7" style={labelStyle}>ASKING PRICE (₨{perUnit(form.unit)}) *</label>
        <UnitField id="newlistingmodal-f7" value={form.askingPrice} onChange={e => set('askingPrice', e.target.value)} placeholder="3800" prefix="₨" suffix={form.unit ? perUnit(form.unit).trim() : ''} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 10, marginBottom: 12 }}>
        <div>
          <label htmlFor="newlistingmodal-f8" style={labelStyle}>CITY *</label>
          <select id="newlistingmodal-f8" value={form.locationCity} onChange={e => set('locationCity', e.target.value)} style={inputStyle}>
            <option value="">— Select city —</option>
            {cities.filter(c => c.province === form.locationProvince).map(c => (
              <option key={c.id} value={c.name}>{c.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="newlistingmodal-f9" style={labelStyle}>PROVINCE</label>
          <select id="newlistingmodal-f9" value={form.locationProvince} onChange={e => { set('locationProvince', e.target.value); set('locationCity', ''); }} style={inputStyle}>
            {['Punjab', 'Sindh', 'KPK', 'Balochistan'].map(p => <option key={p}>{p}</option>)}
          </select>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 10, marginBottom: 16 }}>
        <div>
          <label htmlFor="newlistingmodal-f10" style={labelStyle}>HARVEST DATE</label>
          <input id="newlistingmodal-f10" value={form.harvestDate} onChange={e => set('harvestDate', e.target.value)} type="date" style={inputStyle} />
        </div>
        <div>
          <label htmlFor="newlistingmodal-f11" style={labelStyle}>PACKAGING TYPE</label>
          <input id="newlistingmodal-f11" value={form.packagingType} onChange={e => set('packagingType', e.target.value)} placeholder="Woven PP Bags" style={inputStyle} />
        </div>
      </div>

      {catalogueStages.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <label htmlFor="newlistingmodal-stage" style={labelStyle}>STAGE (OPTIONAL)</label>
          <select id="newlistingmodal-stage" value={form.stageName} onChange={e => set('stageName', e.target.value)} style={inputStyle}>
            <option value="">Not specified</option>
            {catalogueStages.map(st => <option key={st.id} value={st.name}>{st.name}</option>)}
          </select>
        </div>
      )}

      {form.category === 'rice' && (
        <div style={{ background: T.surface, borderRadius: 10, padding: 14, marginBottom: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: T.green, marginBottom: 10 }}><Icon name="wheat" /> Rice Quality Details (optional but recommended)</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 10, marginBottom: 10 }}>
            <div>
              <label htmlFor="newlistingmodal-f12" style={labelStyle}>MILLING STAGE</label>
              <select id="newlistingmodal-f12" value={form.stage} onChange={e => set('stage', e.target.value)} style={inputStyle}>
                {RICE_STAGES.map(s => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="newlistingmodal-f13" style={labelStyle}>VARIETY</label>
              <input id="newlistingmodal-f13" value={form.variety} onChange={e => set('variety', e.target.value)} placeholder="1121 Basmati" style={inputStyle} />
            </div>
          </div>
          <div className="ac-grid-4" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 8 }}>
            {RICE_QUALITY_FIELDS.map(([label, key, max]) => (
              <div key={key}>
                <label htmlFor={`newlistingmodal-${key}`} style={{ ...labelStyle, fontSize: 12 }}>{label}</label>
                <input id={`newlistingmodal-${key}`} value={form[key]} onChange={e => set(key, e.target.value)} type="number" step="0.01" min="0" max={max} inputMode="decimal" style={{ ...inputStyle, padding: '7px 9px' }} />
                {qualityError(form[key], max) && <div role="alert" style={{ color: T.danger, fontSize: 11, marginTop: 2 }}>{qualityError(form[key], max)}</div>}
              </div>
            ))}
          </div>
          <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>Quality values are optional and are saved with the variety. Blank fields appear to buyers as "—".</div>
        </div>
      )}

      <ListingPhotos items={photos} onChange={setPhotos} />

      <div style={{ border: `1px solid ${T.border}`, borderRadius: 10, padding: 12, marginBottom: 16 }}>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, fontWeight: 600, cursor: hadTerms ? 'default' : 'pointer' }}>
          <input type="checkbox" checked={termsOn} disabled={hadTerms} onChange={e => setTermsOn(e.target.checked)} />
          Set payment terms for this listing
        </label>
        <div style={{ fontSize: 12, color: T.muted, margin: '4px 0 0' }}>Buyers see these and can propose different terms in their offer. Leave off to let each buyer propose.</div>
        {termsOn && <div style={{ marginTop: 10 }}><PaymentTermsEditor value={terms} onChange={setTerms} idPrefix="listing-terms" /></div>}
      </div>

      {editing && raw.status === 'REJECTED' && (
        <div style={{ fontSize: 13, color: '#8A5A0B', background: '#FBF4E3', padding: '8px 12px', borderRadius: 7, marginBottom: 14 }}>
          Saving a rejected listing sends it back to admin review.
        </div>
      )}
      {editing && <div style={{ fontSize: 12, color: T.muted, marginBottom: 12 }}>Category and unit can't be changed after a listing is created.</div>}
      </>}
      validate={validate}
      review={review}
      reviewTitle={editing ? 'Review your changes' : 'Review your listing'}
      reviewNotice={editing && raw.status === 'REJECTED' ? 'Saving a rejected listing sends it back to admin review.' : 'New and changed listings may need admin approval before buyers see them.'}
      confirmLabel={editing ? 'Save changes' : 'Create listing'}
      confirmingLabel={editing ? 'Saving…' : 'Creating…'}
      onSubmit={onSubmit}
      success={() => ({ icon: 'success', title: editing ? 'Listing saved' : 'Listing created', message: editing ? 'Your changes were saved.' : 'Your listing was created.', rows: [{ label: 'Photos', value: photos.length ? `${photos.length}` : 'None' }, { label: 'Payment terms', value: termsOn ? describeTerms(termsFromForm(terms)) : 'Not set' }] })}
      onDone={dismiss}
      onClose={dismiss}
    />
  );
}

// src/components/testing/LabBookingFlow.jsx
//
// Lab-test request: details -> review -> confirmation. Used from the Testing page
// and from a product page, so both submit exactly what the person selected.
//
// What the backend does (testing.service.ts createRequest, Milestone 5): it validates that
// the agency offers every selected service and creates the request with NO price. The
// laboratory then sends a quotation which the buyer approves or declines (same flow as
// requests made from a product page). NO payment is taken at booking. Testing someone
// else's listing is refused here - that goes through "Request lab test" on the product.
import { useState } from 'react';
import T from '../../theme';
import RequestFlowModal from '../ui/RequestFlowModal';
import { apiBookTesting } from '../../lib/api';
import useRequestId from '../../lib/useRequestId';
import { SampleArrangementFields, NO_ARRANGEMENT, arrangementChosen, arrangementPayload, arrangementText, needsPickup } from './SampleArrangement';

const today = () => new Date().toISOString().slice(0, 10);
const money = (n) => `₨${Number(n).toLocaleString()}`;
const fieldStyle = { width: '100%', padding: '9px 12px', border: `1px solid ${T.border}`, borderRadius: 7, fontSize: 13, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' };
const labelStyle = { fontSize: 12, fontWeight: 600, color: T.muted, display: 'block', marginBottom: 6, letterSpacing: 0.5 };

export default function LabBookingFlow({
  agency,
  product,            // fixed product (booking from a product page): { id, name, ... }
  products,           // selectable own listings (booking from the Testing page)
  productsLoaded = true,
  onClose,
  onDone,
  onLogin,
}) {
  const [services, setServices] = useState(agency.services || []);
  const [productId, setProductId] = useState('');
  const [date, setDate] = useState('');
  const [notes, setNotes] = useState('');
  const [sample, setSample] = useState(NO_ARRANGEMENT);
  const [pickup, setPickup] = useState('');

  const chosenProduct = product || (products || []).find(p => p.id === productId) || null;
  const requestKey = useRequestId(JSON.stringify([agency.id, services, chosenProduct?.id, date, notes, sample, pickup]));

  const toggle = (s, on) => setServices(cs => (on ? [...cs, s] : cs.filter(x => x !== s)));

  const validate = () => {
    if (services.length === 0) return 'Select at least one service.';
    if (date && date < today()) return 'Choose today or a future date.';
    if (!sample.by) return 'Choose who will arrange the sample.';
    if (!arrangementChosen(sample)) return 'Choose how the sample will travel.';
    if (needsPickup(sample) && pickup.trim().length < 3) return 'Enter the address the sample will be collected from.';
    return null;
  };

  const form = (
    <div>
      <div style={{ background: T.surface, borderRadius: 8, padding: '10px 14px', marginBottom: 14 }}>
        <div style={{ fontWeight: 600, fontSize: 13, color: T.green }}>{agency.name} · {agency.city}</div>
        <div style={{ fontSize: 12, color: T.muted }}>{agency.turnaround} turnaround · basic panel from {money(agency.price)}</div>
      </div>
      <fieldset style={{ border: 'none', padding: 0, margin: '0 0 14px' }}>
        <legend style={labelStyle}>SELECT TESTS</legend>
        {(agency.services || []).map(s => (
          <label key={s} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', cursor: 'pointer', fontSize: 13 }}>
            <input type="checkbox" checked={services.includes(s)} onChange={e => toggle(s, e.target.checked)} style={{ width: 14, height: 14 }} /> {s}
          </label>
        ))}
      </fieldset>
      {product ? (
        <div style={{ marginBottom: 14 }}>
          <div style={labelStyle}>PRODUCT TO TEST</div>
          <div style={{ fontSize: 13, fontWeight: 600 }}>{product.name}</div>
        </div>
      ) : (
        <div style={{ marginBottom: 14 }}>
          <label htmlFor="labflow-product" style={labelStyle}>PRODUCT TO TEST (OPTIONAL)</label>
          {productsLoaded && (products || []).length === 0 ? (
            <div style={{ fontSize: 12, color: T.muted }}>You don't have any listed products yet - you can still request testing.</div>
          ) : (
            <select id="labflow-product" value={productId} onChange={e => setProductId(e.target.value)} style={fieldStyle}>
              <option value="">{productsLoaded ? '- No product selected -' : 'Loading your products…'}</option>
              {(products || []).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          )}
        </div>
      )}
      <div style={{ marginBottom: 14 }}>
        <SampleArrangementFields value={sample} onChange={setSample} labName={agency.name} labAddress={agency.sampleAddress} labGps={agency.gps} />
        {needsPickup(sample) && (
          <div style={{ marginTop: 12 }}>
            <label htmlFor="labflow-pickup" style={labelStyle}>COLLECT THE SAMPLE FROM</label>
            <input id="labflow-pickup" maxLength={300} value={pickup} onChange={e => setPickup(e.target.value)} placeholder="Address or warehouse" style={fieldStyle} />
          </div>
        )}
      </div>
      <div style={{ marginBottom: 14 }}>
        <label htmlFor="labflow-date" style={labelStyle}>PREFERRED DATE (OPTIONAL)</label>
        <input id="labflow-date" type="date" value={date} min={today()} onChange={e => setDate(e.target.value)} style={fieldStyle} />
      </div>
      <div style={{ marginBottom: 14 }}>
        <label htmlFor="labflow-notes" style={labelStyle}>NOTES FOR THE LAB (OPTIONAL)</label>
        <textarea id="labflow-notes" rows={2} maxLength={500} value={notes} onChange={e => setNotes(e.target.value)} style={{ ...fieldStyle, resize: 'vertical' }} />
      </div>
      <div style={{ background: '#F1F6F2', borderRadius: 8, padding: '10px 14px', marginBottom: 14, fontSize: 12, color: T.muted }}>
        No price yet: the laboratory will send you a quotation for these {services.length} test{services.length === 1 ? '' : 's'} to approve.
      </div>
    </div>
  );

  const summaryRows = [
    { label: 'Laboratory', value: `${agency.name}, ${agency.city}` },
    { label: 'Tests', value: services.join(', ') },
    { label: 'Product', value: chosenProduct?.name || 'None selected' },
    { label: 'Preferred date', value: date ? new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not specified - the lab will propose one' },
    { label: 'Sample', value: arrangementText(sample.by, sample.method, true) },
    { label: 'Preferred transporter', value: sample.transporterName ? `${sample.transporterName} (not booked)` : undefined },
    { label: 'Collect from', value: needsPickup(sample) ? pickup.trim() : undefined },
    { label: 'Price', value: 'Quoted by the laboratory after you send this request', accent: true },
    notes.trim() ? { label: 'Notes', value: notes.trim() } : null,
  ];

  const submit = () => apiBookTesting({
    agencyId: agency.userId || agency.id,
    productId: chosenProduct?.id,
    servicesRequested: services,
    scheduledDate: date || undefined,
    notes: notes.trim() || undefined,
    sampleLocation: needsPickup(sample) ? pickup.trim() : undefined,
    ...arrangementPayload(sample),
  }, requestKey());

  return (
    <RequestFlowModal
      title={`Request Lab Test - ${agency.name}`}
      stepLabels={['Details', 'Review', 'Sent']}
      form={form}
      canReview={services.length > 0}
      validate={validate}
      reviewTitle="Check your test request"
      reviewNotice="No payment is taken now. The laboratory sends a quotation; nothing is booked until you approve it."
      summaryRows={summaryRows}
      confirmLabel="Send Test Request"
      confirmingLabel="Sending…"
      onSubmit={submit}
      success={(res) => ({
        icon: 'lab',
        title: 'Test request sent',
        reference: res?.requestNumber,
        referenceLabel: 'Reference',
        message: `${agency.name} has been notified. Nothing has been paid.`,
        rows: [
          { label: 'Laboratory', value: agency.name },
          { label: 'Tests', value: services.join(', ') },
          { label: 'Product', value: chosenProduct?.name },
          { label: 'Preferred date', value: date ? new Date(date).toLocaleDateString('en-GB') : undefined },
        ],
        status: 'Requested - awaiting the lab',
        nextSteps: [
          'The lab reviews the request and sends you a quotation (price, validity).',
          'Approve the quotation in the Testing tab of your dashboard; the sample is then collected or delivered as you chose.',
          'When the report is ready you can download it there.',
        ],
      })}
      onClose={onClose}
      onDone={onDone || onClose}
      onLogin={onLogin}
    />
  );
}

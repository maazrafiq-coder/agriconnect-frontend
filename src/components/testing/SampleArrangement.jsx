import { useState, useEffect } from 'react';
import { inputStyle } from '../ui/formStyles';
import { MapLink } from '../ui/LocationPicker';
import T from '../../theme';
import { apiGetTransporters } from '../../lib/api';

const lbl = { fontSize: 13, fontWeight: 600, color: T.text, display: 'block', marginBottom: 6 };
const LONG = {
  'LAB:SELF': 'The laboratory collects the sample itself',
  'LAB:TRANSPORT': 'The laboratory arranges a transport service to collect the sample',
  'REQUESTER:SELF': 'The requester collects the sample and drops it at the laboratory',
  'REQUESTER:TRANSPORT': 'The requester arranges a transport service to the laboratory',
};
const YOU = { 'REQUESTER:SELF': 'You collect the sample and drop it at the laboratory', 'REQUESTER:TRANSPORT': 'You arrange a transport service to the laboratory' };
// null for requests made before this was recorded; `own` = the reader is the requester
export const arrangementText = (by, method, own) => (own && YOU[`${by}:${method}`]) || LONG[`${by}:${method}`] || (by === 'LAB' ? 'The laboratory arranges collection' : null);
export const NO_ARRANGEMENT = { by: '', method: '', transporterId: '', transporterName: '' };
// How the sample travels is decided by whoever arranges it: the laboratory answers later, in its own portal.
export const arrangementChosen = (v) => v.by === 'LAB' || !!(v.by && v.method);
// Someone other than the requester travels to the sample, so an address is needed.
export const needsPickup = (v) => arrangementChosen(v) && !(v.by === 'REQUESTER' && v.method === 'SELF');
export const arrangementPayload = (v) => ({
  sampleArrangedBy: v.by || undefined, sampleMethod: v.method || undefined,
  sampleTransporterId: (v.by === 'REQUESTER' && v.method === 'TRANSPORT' && v.transporterId) || undefined,
});

function Choice({ name, checked, onChange, title, hint }) {
  return (
    <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', border: `2px solid ${checked ? T.green : T.border}`, borderRadius: 10, padding: 12, cursor: 'pointer', fontSize: 13 }}>
      <input type="radio" name={name} checked={checked} onChange={onChange} />
      <span style={{ fontWeight: 600 }}>{title}<span style={{ display: 'block', fontSize: 12, fontWeight: 400, color: T.muted }}>{hint}</span></span>
    </label>
  );
}
const grid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 8 };

// Requester: who arranges the sample and, only when they arrange it themselves, how it travels. Records a choice only - nothing is booked here.
export function SampleArrangementFields({ value, onChange, labName = 'The laboratory', labAddress, labGps }) {
  const [list, setList] = useState(null); const [failed, setFailed] = useState(false);
  const mine = value.by === 'REQUESTER'; const pickTransporter = mine && value.method === 'TRANSPORT';
  useEffect(() => {
    if (!pickTransporter || list) return undefined;
    let live = true; setFailed(false);
    apiGetTransporters({ limit: 100 }).then(d => live && setList(Array.isArray(d) ? d : [])).catch(() => live && setFailed(true));
    return () => { live = false; };
  }, [pickTransporter]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (p) => onChange({ ...value, transporterId: '', transporterName: '', ...p });
  return (
    <div style={{ marginTop: 16 }}>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={lbl}>Who will arrange the sample?</legend>
        <div style={grid}>
          <Choice name="sample-by" checked={value.by === 'LAB'} onChange={() => set({ by: 'LAB', method: '' })} title="Laboratory arranges collection" hint={`${labName} collects the sample. It may add a charge to its quotation.`} />
          <Choice name="sample-by" checked={mine} onChange={() => set({ by: 'REQUESTER', method: '' })} title="I will arrange it" hint="You get the sample collected and dropped at the laboratory." />
        </div>
      </fieldset>
      {mine && (
        <fieldset style={{ border: 0, padding: 0, margin: '12px 0 0' }}>
          <legend style={lbl}>How will the sample travel?</legend>
          <div style={grid}>
            <Choice name="sample-method" checked={value.method === 'SELF'} onChange={() => set({ method: 'SELF' })} title="Self pick-up" hint="You collect it and take it to the laboratory yourself." />
            <Choice name="sample-method" checked={value.method === 'TRANSPORT'} onChange={() => set({ method: 'TRANSPORT' })} title="Request a transport service" hint="You confirm the booking after approving the quotation." />
          </div>
        </fieldset>
      )}
      {pickTransporter && (
        <div style={{ marginTop: 12 }}>
          <label style={lbl} htmlFor="sample-transporter">Preferred transporter (optional)</label>
          <select id="sample-transporter" style={inputStyle} value={value.transporterId} disabled={!list}
            onChange={e => onChange({ ...value, transporterId: e.target.value, transporterName: list.find(t => t.userId === e.target.value)?.companyName || '' })}>
            <option value="">{list || failed ? 'Decide later' : 'Loading transporters…'}</option>
            {(list || []).map(t => <option key={t.userId} value={t.userId}>{t.companyName}{t.isVerified ? ' - Verified' : ''}</option>)}
          </select>
          <p style={{ fontSize: 12, color: T.muted, margin: '4px 0 0' }}>{failed ? 'Transporters could not be loaded. You can choose one later.' : 'Nothing is booked now and the transporter is not contacted.'}</p>
        </div>
      )}
      {mine && value.method && <p style={{ fontSize: 13, color: T.muted, margin: '10px 0 0' }}>Deliver to: {labAddress || `${labName} has not listed a delivery address yet. Confirm it with the laboratory.`} <MapLink gps={labGps} /></p>}
    </div>
  );
}

const TRANSPORT_TEXT = {
  ARRANGING: 'Requested, not booked yet', NEEDS_TRANSPORTER: 'The transporter declined. Another one is needed.', BOOKED: 'Booked',
  PICKED_UP: 'Sample picked up', IN_TRANSIT: 'Sample on the way', DELIVERED: 'Delivered by the transporter',
};
const live = (s) => ['BOOKED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED'].includes(s);
// One consistent line for the buyer, seller and laboratory. `transport` = the linked transport request, once there is one.
export default function SampleArrangement({ by, method, transporter, pickup, deliverTo, deliverGps, own, transport }) {
  const text = arrangementText(by, method, own);
  return (
    <div style={{ fontSize: 13, marginTop: 4, fontWeight: 400, overflowWrap: 'anywhere' }}>
      <div><strong>Sample:</strong> {text || <span style={{ color: T.muted }}>Arrangement not recorded</span>}</div>
      {transport && (
        <div data-testid="sample-transport">
          <strong>Transport:</strong> {TRANSPORT_TEXT[transport.status] || transport.status}{transport.transporter ? ` · ${transport.transporter}` : ''}{transport.requestNumber ? ` · ${transport.requestNumber}` : ''}
          {transport.id && live(transport.status) && <> · <a href={`/track/${transport.id}`} style={{ color: T.green, fontWeight: 600 }}>Track</a></>}
        </div>
      )}
      {method === 'TRANSPORT' && !transport && <div style={{ color: T.muted }}>{transporter ? `Preferred transporter: ${transporter} (not booked)` : 'No transporter booked yet'}</div>}
      {pickup && <div style={{ color: T.muted }}>Collect from: {pickup}</div>}
      {deliverTo && <div style={{ color: T.muted }}>Deliver to: {deliverTo} <MapLink gps={deliverGps} /></div>}
    </div>
  );
}

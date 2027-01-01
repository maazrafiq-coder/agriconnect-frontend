import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { apiTrackShipment } from '../lib/api';
import { adaptTransportRequest } from '../lib/adapters';
import { LoadingState, ErrorState } from '../components/ui';
import { StatusPill } from '../components/TransportRequestCard';
import T from '../theme';

import Icon from '../components/ui/Icon';
const STEPS = [['BOOKED', 'Booked'], ['PICKED_UP', 'Picked up'], ['IN_TRANSIT', 'In transit'], ['DELIVERED', 'Delivered']];

export default function TrackingPage() {
  const { id } = useParams();
  const [r, setR] = useState(null);
  const [state, setState] = useState('loading');
  const load = () => {
    setState('loading');
    apiTrackShipment(id).then(d => { setR(adaptTransportRequest(d)); setState('ready'); }).catch(() => setState('error'));
  };
  useEffect(load, [id]);
  const idx = r ? STEPS.findIndex(([k]) => k === r.status) : -1;
  return (
    <div style={{ maxWidth: 560, margin: '0 auto', padding: '36px 20px' }}>
      <h1 style={{ margin: '0 0 18px', fontSize: 26, fontWeight: 600, color: T.green }}><Icon name="truck" /> Shipment tracking</h1>
      {state === 'loading' && <LoadingState label="Loading shipment…" />}
      {state === 'error' && <ErrorState message="We couldn't find that shipment." onRetry={load} />}
      {state === 'ready' && r && (
        <div style={{ background: T.white, border: `1px solid ${T.border}`, borderRadius: 12, padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 16 }}>{r.from} → {r.to}</div>
              {r.transportOrderRef && <div data-testid="tracking-order" style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>Transport order {r.transportOrderRef}</div>}
              {r.requestRef && <div data-testid="tracking-ref" style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>Request ref {r.requestRef}</div>}
            </div>
            <StatusPill status={r.status} />
          </div>
          {idx >= 0 ? (
            <ol aria-label="Shipment progress" style={{ listStyle: 'none', margin: '0 0 20px', padding: 0 }}>
              {STEPS.map(([k, label], i) => {
                const done = i <= idx;
                const current = i === idx;
                return (
                  <li key={k} aria-current={current ? 'step' : undefined} style={{ display: 'flex', gap: 12, position: 'relative', paddingBottom: i < STEPS.length - 1 ? 18 : 0 }}>
                    {i < STEPS.length - 1 && <span aria-hidden="true" style={{ position: 'absolute', left: 11, top: 24, bottom: 0, width: 2, background: i < idx ? T.teal : T.border }} />}
                    <span aria-hidden="true" style={{ width: 24, height: 24, borderRadius: '50%', flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: done ? T.teal : '#fff', border: `2px solid ${done ? T.teal : T.borderStrong}`, color: '#fff' }}>
                      {done && <Icon name="check" size={13} />}
                    </span>
                    <span style={{ fontSize: 14, fontWeight: current ? 600 : 500, color: done ? T.text : T.muted, paddingTop: 2 }}>
                      {label}{current ? ' (current)' : done ? ' (done)' : ''}
                    </span>
                  </li>
                );
              })}
            </ol>
          ) : <p style={{ color: T.muted, fontSize: 14 }}>This shipment hasn't been booked yet.</p>}
          <div style={{ fontSize: 14, lineHeight: 1.9 }}>
            {r.currentLocation && <div><Icon name="pin" /> Last known location: <strong>{r.currentLocation}</strong></div>}
            {r.eta && r.status !== 'DELIVERED' && <div><Icon name="pending" /> Estimated arrival: <strong>{r.eta}</strong></div>}
            {r.driverName && <div><Icon name="user" /> Driver: {r.driverName}</div>}
            {r.vehicleType && <div><Icon name="truck" /> Vehicle: {r.vehicleType.replace(/_/g, ' ').toLowerCase()}</div>}
            {r.pickedUpAt && <div>Picked up: {r.pickedUpAt}</div>}
            {r.deliveredAt && <div>Delivered: {r.deliveredAt}</div>}
            <div data-testid="tracking-privacy" style={{ marginTop: 10, fontSize: 13, color: T.muted, lineHeight: 1.5 }}>
              For privacy this public page shows only the driver's first name and initial. The full driver name, phone number and vehicle registration are available to the buyer and the transporter after they sign in.
            </div>
            {!r.currentLocation && !r.eta && ['BOOKED'].includes(r.status) && <div style={{ color: T.muted }}>No updates from the driver yet.</div>}
          </div>
        </div>
      )}
    </div>
  );
}

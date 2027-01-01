// Request a warehouse or a transporter from an order (Milestone 4).
//   step 1: pick one from the same lists the Warehouse and Transport pages use
//   step 2: the usual request form, pre-filled from the order (everything editable)
// The request carries the order id, so the order shows it in its details.
// With `sample` instead of `order` it requests transport for a lab test's sample (see testing/SampleTransport.jsx).
import { useEffect, useState } from 'react';
import { Btn, Modal, LoadingState, EmptyState } from '../ui';
import T from '../../theme';
import ConfirmDialog from '../ui/ConfirmDialog';
import { apiGetWarehouses, apiGetTransporters, apiBookTransport } from '../../lib/api';
import { adaptWarehouses, adaptTransporters } from '../../lib/adapters';
import { matchCommodity, orderBooking } from '../../lib/orderLogistics';
import { BookingModal } from '../warehouse/BookingModal';
import CreateTransportRequestFlow from '../transport/CreateTransportRequestFlow';

const input = { width: '100%', padding: '9px 12px', border: `1px solid ${T.border}`, borderRadius: 8, fontSize: 13, fontFamily: 'inherit', boxSizing: 'border-box', marginBottom: 10 };

// kind: 'warehouse' | 'transport'; order: adapted order; onClose(); onChanged(): refresh the order list
export default function OrderLogisticsDialog({ kind, order, sample, onClose, onChanged }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [q, setQ] = useState('');
  const [chosen, setChosen] = useState(null);
  const warehouse = kind === 'warehouse';

  useEffect(() => {
    let live = true;
    (warehouse ? apiGetWarehouses() : sample ? apiGetTransporters({ limit: 100 }) : apiGetTransporters())
      .then(list => { if (live) setItems(warehouse ? adaptWarehouses(list) : adaptTransporters(list)); })
      .catch(e => { if (live) { setItems([]); setError(e?.message || 'Could not load the list. Please try again.'); } });
    return () => { live = false; };
  }, [warehouse]); // eslint-disable-line react-hooks/exhaustive-deps

  const done = () => { onChanged?.(); };

  if (chosen && warehouse) return <BookingModal warehouse={chosen} order={order} onClose={onClose} onDone={done} />;
  if (chosen && sample?.resendId) {
    // The first transporter declined: the same request goes to another one.
    return (
      <ConfirmDialog
        title={`Send to ${chosen.name}`} confirmLabel="Send quote request"
        description={`Ask ${chosen.name} to quote for the sample of ${sample.ref}, with the same pickup and delivery details.`}
        consequences={['Nothing is booked until you accept a quote.']}
        onConfirm={() => apiBookTransport({ requestId: sample.resendId, providerId: chosen.userId })}
        onClose={() => { done(); onClose(); }}
      />
    );
  }
  if (chosen && sample) return <CreateTransportRequestFlow provider={chosen} sample={sample} onClose={onClose} onDone={() => { done(); onClose(); }} />;
  if (chosen) {
    // If the order already has a warehouse, the transporter can deliver to it.
    const b = orderBooking(order);
    const w = b?.warehouse ? { name: b.warehouse.name, city: b.warehouse.city, address: b.warehouse.address } : null;
    return <CreateTransportRequestFlow provider={chosen} order={order} warehouse={w} onClose={onClose} onDone={() => { done(); onClose(); }} />;
  }

  const term = q.trim().toLowerCase();
  const preferred = (i) => !!sample?.preferredId && i.userId === sample.preferredId;
  const shown = (items || []).filter(i => !term || [i.name, i.city, i.province].join(' ').toLowerCase().includes(term))
    .sort((a, b) => preferred(b) - preferred(a));

  return (
    <Modal title={warehouse ? `Request a warehouse - ${order.ref}` : `Request transport - ${(sample || order).ref}`} onClose={onClose} width={560}>
      <p style={{ fontSize: 13, color: T.muted, margin: '0 0 10px' }}>
        {warehouse ? 'Choose a warehouse. The booking form is then filled in from this order, and you can change anything.'
          : 'Choose a transporter. The request form is then filled in from this ' + (sample ? 'test' : 'order') + ', and you can change anything.'}
      </p>
      <label htmlFor="ol-search" style={{ fontSize: 12, fontWeight: 600, color: T.muted, display: 'block', marginBottom: 4 }}>SEARCH</label>
      <input id="ol-search" style={input} value={q} onChange={e => setQ(e.target.value)} placeholder={warehouse ? 'Name or city' : 'Company name'} />
      {items === null && <LoadingState />}
      {error && <div role="alert" style={{ color: T.danger, marginBottom: 8 }}>{error}</div>}
      {items && !error && shown.length === 0 && <EmptyState title={warehouse ? 'No warehouses found' : 'No transporters found'} subtitle="Try a different search." />}
      <div style={{ maxHeight: 360, overflowY: 'auto' }}>
        {shown.map(i => {
          const accepts = warehouse ? !!matchCommodity(i.commodities, order) : true;
          return (
            <div key={i.id} data-testid="logistics-option" style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', border: `1px solid ${T.border}`, borderRadius: 10, padding: '10px 12px', marginBottom: 8 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600 }}>{i.name}{preferred(i) && <span style={{ fontSize: 12, fontWeight: 400, color: T.muted }}> · Preferred</span>}</div>
                <div style={{ fontSize: 12, color: T.muted }}>
                  {warehouse
                    ? `${[i.city, i.province].filter(Boolean).join(', ')} · ${Number(i.available).toLocaleString()} t free · ₨${i.pricePerTon}/ton/month`
                    : `${i.provinces.join(', ') || 'Coverage not listed'} · ${i.price} · ${i.capacity}`}
                </div>
                {warehouse && !accepts && <div style={{ fontSize: 12, color: T.muted }}>Check the commodity: it may not match {order.product || 'this product'}.</div>}
              </div>
              <Btn variant="primary" size="sm" onClick={() => setChosen(i)} aria-label={`Select ${i.name}`}>Select</Btn>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDeepLink } from '../lib/deeplink';
import DeepLinkNotice from '../components/DeepLinkNotice';
import {
  apiGetMyProvider, apiRegisterProvider, apiUpdateMyProvider, apiGetMyTransportRequests,
  apiGetMyProviderClarifications, apiRespondToClarification,
} from '../lib/api';
import { adaptTransportRequests } from '../lib/adapters';
import TransportRequestCard from '../components/TransportRequestCard';
import { Card, Btn, LoadingState, ErrorState, EmptyState, PortalLayout, PanelTitle, StatCard, ActionRequired } from '../components/ui';
import MediaManagerModal from '../components/MediaManager';
import ClarificationThread from '../components/ClarificationThread';
import T from '../theme';
import { inputStyle, labelStyle } from '../components/ui/formStyles';

import Icon from '../components/ui/Icon';
const PROVINCES = ['Punjab', 'Sindh', 'KPK', 'Balochistan'];
const VEHICLE_TYPES = [
  ['SMALL_TRUCK', 'Small Truck'], ['MEDIUM_TRUCK', 'Medium Truck'], ['LARGE_TRUCK', 'Large Truck'],
  ['CONTAINER', 'Container'], ['BULK_CARGO', 'Bulk Cargo'], ['REFRIGERATED', 'Refrigerated'],
];

// ─── REGISTER FORM ───────────────────────────────────────────────────────────
function RegisterProviderForm({ onRegistered, initial, onCancel }) {
  const editing = !!initial;
  const [form, setForm] = useState(initial ? {
    companyName: initial.companyName || '', vehicleTypes: initial.vehicleTypes || [], maxCapacityTons: initial.maxCapacityTons ?? '',
    coverageProvinces: initial.coverageProvinces || [], pricePerKm: initial.pricePerKm ?? '', hasGps: !!initial.hasGps,
    hasInsurance: !!initial.hasInsurance, licenseNumber: initial.licenseNumber || '',
  } : {
    companyName: '', vehicleTypes: [], maxCapacityTons: '', coverageProvinces: ['Punjab'],
    pricePerKm: '', hasGps: false, hasInsurance: false, licenseNumber: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const toggle = (key, val) => {
    setForm(f => ({
      ...f,
      [key]: f[key].includes(val) ? f[key].filter(x => x !== val) : [...f[key], val],
    }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.companyName) return setError('Company name is required.');
    if (!form.vehicleTypes.length) return setError('Select at least one vehicle type.');
    if (!form.coverageProvinces.length) return setError('Select at least one coverage province.');
    if (!form.maxCapacityTons || !form.pricePerKm) return setError('Capacity and price per km are required.');

    setBusy(true);
    try {
      const payload = {
        ...form,
        maxCapacityTons: Number(form.maxCapacityTons),
        pricePerKm: Number(form.pricePerKm),
      };
      if (editing) { if (!payload.licenseNumber) delete payload.licenseNumber; await apiUpdateMyProvider(payload); }
      else await apiRegisterProvider(payload);
      onRegistered();
    } catch (err) {
      setError(err.message || 'Could not register your transport service.');
      setBusy(false);
    }
  };

  return (
    <Card style={{ maxWidth: 560, margin: '0 auto' }}>
      <h3 style={{ margin: '0 0 4px', fontSize: 16, fontWeight: 600, color: T.green }}>{editing ? 'Edit Your Listing' : 'List Your Transport Service'}</h3>
      <p style={{ margin: '0 0 20px', fontSize: 13, color: T.muted }}>
        {editing ? 'Changes to your public listing are saved immediately.' : 'Set up your fleet\'s listing once — buyers and sellers can then request quotes from you.'}
      </p>
      <form onSubmit={submit}>
        <div style={{ marginBottom: 12 }}>
          <label htmlFor="transportproviderdashboard-f1" style={labelStyle}>Company name</label>
          <input id="transportproviderdashboard-f1" style={inputStyle} value={form.companyName} onChange={e => set('companyName', e.target.value)} placeholder="e.g. Pak Logistics Express" />
        </div>
        <div style={{ marginBottom: 12 }}>
          <div style={labelStyle}>Vehicle types</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {VEHICLE_TYPES.map(([v, l]) => (
              <button type="button" key={v} onClick={() => toggle('vehicleTypes', v)}
                style={{
                  padding: '5px 12px', borderRadius: 16, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                  border: `1px solid ${form.vehicleTypes.includes(v) ? T.mid : T.border}`,
                  background: form.vehicleTypes.includes(v) ? '#F1F6F2' : '#fff',
                  color: form.vehicleTypes.includes(v) ? T.mid : T.muted,
                }}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <div style={{ marginBottom: 12 }}>
          <div style={labelStyle}>Coverage provinces</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {PROVINCES.map(p => (
              <button type="button" key={p} onClick={() => toggle('coverageProvinces', p)}
                style={{
                  padding: '5px 12px', borderRadius: 16, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                  border: `1px solid ${form.coverageProvinces.includes(p) ? T.mid : T.border}`,
                  background: form.coverageProvinces.includes(p) ? '#F1F6F2' : '#fff',
                  color: form.coverageProvinces.includes(p) ? T.mid : T.muted,
                }}>
                {p}
              </button>
            ))}
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 10, marginBottom: 12 }}>
          <div>
            <label htmlFor="transportproviderdashboard-f2" style={labelStyle}>Max capacity (tons)</label>
            <input id="transportproviderdashboard-f2" type="number" min="0.1" step="0.1" style={inputStyle} value={form.maxCapacityTons} onChange={e => set('maxCapacityTons', e.target.value)} />
          </div>
          <div>
            <label htmlFor="transportproviderdashboard-f3" style={labelStyle}>Price / km (₨)</label>
            <input id="transportproviderdashboard-f3" type="number" min="0" style={inputStyle} value={form.pricePerKm} onChange={e => set('pricePerKm', e.target.value)} />
          </div>
        </div>
        <div style={{ marginBottom: 12 }}>
          <label htmlFor="transportproviderdashboard-f4" style={labelStyle}>License number (optional)</label>
          <input id="transportproviderdashboard-f4" style={inputStyle} value={form.licenseNumber} onChange={e => set('licenseNumber', e.target.value)} />
        </div>
        <div style={{ display: 'flex', gap: 18, marginBottom: 18 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: T.text, cursor: 'pointer' }}>
            <input type="checkbox" checked={form.hasGps} onChange={e => set('hasGps', e.target.checked)} /> GPS tracking
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: T.text, cursor: 'pointer' }}>
            <input type="checkbox" checked={form.hasInsurance} onChange={e => set('hasInsurance', e.target.checked)} /> Cargo insurance
          </label>
        </div>
        {error && <p style={{ color: T.danger, fontSize: 12, marginBottom: 12 }}>{error}</p>}
        <Btn type="submit" variant="primary" disabled={busy} style={{ width: '100%' }}>{busy ? 'Saving…' : editing ? 'Save Changes' : 'Register Transport Service'}</Btn>
        {editing && <Btn type="button" variant="ghost" onClick={onCancel} style={{ width: '100%', marginTop: 8 }}>Cancel</Btn>}
      </form>
    </Card>
  );
}

// ─── MAIN DASHBOARD ──────────────────────────────────────────────────────────
export default function TransportProviderDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [data, setData] = useState(null);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [shipments, setShipments] = useState([]);
  const [shipmentsState, setShipmentsState] = useState('loading');
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState('shipments');
  const [clarifications, setClarifications] = useState([]);

  // Notification links open the shipment they are about. Older ones name only the shipment, not the tab.
  const deepLink = useDeepLink({
    validTabs: ['shipments', 'review', 'transport'],
    setTab: (t) => setTab(t === 'transport' ? 'shipments' : t),
    lookup: { transport: { ready: !loading && shipmentsState === 'ready', ids: shipments.map(r => r.id) } },
  });

  const loadClarifications = () => {
    apiGetMyProviderClarifications('TRANSPORT_PROFILE')
      .then(d => setClarifications(Array.isArray(d) ? d : []))
      .catch(() => {});
  };

  const handleRespondToClarification = async (id, message, files, reqId) => {
    const saved = await apiRespondToClarification(id, message, files, reqId);
    loadClarifications();
    return saved;
  };

  // Shaped requests (rounds, turn, driver, invoice, disputes) for the shipment cards.
  const loadShipments = () => {
    apiGetMyTransportRequests('provider')
      .then(d => { setShipments(adaptTransportRequests(Array.isArray(d) ? d : [])); setShipmentsState('ready'); })
      .catch(() => setShipmentsState('error'));
  };
  const load = () => {
    setLoading(true);
    apiGetMyProvider()
      .then(d => { setData(d); loadShipments(); })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);
  useEffect(loadClarifications, []);

  if (loading) {
    return <LoadingState label="Loading your transport dashboard…" />;
  }

  if (notFound || !data) {
    return (
      <div style={{ padding: '48px 20px' }}>
        <RegisterProviderForm onRegistered={load} />
      </div>
    );
  }

  const { provider, stats } = data;

  if (editing) {
    return (
      <div style={{ padding: '48px 20px' }}>
        <RegisterProviderForm initial={provider} onCancel={() => setEditing(false)} onRegistered={() => { setEditing(false); load(); }} />
      </div>
    );
  }

  const openClar = clarifications.filter(c => c.status === 'OPEN').length;
  const nav = [
    { id: 'shipments', label: 'Shipments', icon: 'truck', badge: stats.pendingRequests },
    ...(clarifications.length > 0 ? [{ id: 'review', label: 'Listing Review', icon: 'search', badge: openClar }] : []),
  ];
  const activeTab = nav.some(n => n.id === tab) ? tab : 'shipments';

  // Built only from the shipments already loaded: nothing extra is fetched.
  const focusShipment = (id) => { setTab('shipments'); setTimeout(() => document.querySelector(`[data-focus-id="${CSS.escape(String(id))}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50); };
  const attention = shipmentsState !== 'ready' ? [] : shipments.flatMap(r => {
    const route = `${r.from || 'Pickup'} → ${r.to || 'Delivery'}`;
    const item = (kind, icon, text, cta) => ({ key: `${kind}-${r.id}`, icon, text, cta, go: () => focusShipment(r.id) });
    if (r.status === 'REQUESTED') return [item('quote', 'document', `${r.requester || 'A customer'} is waiting for your quote: ${route}`, 'Send quote')];
    if (r.status === 'QUOTED' && r.currentRound && r.currentRound.proposerRole !== 'PROVIDER') return [item('counter', 'message', `${r.requester || 'The requester'} sent a counter-offer: ${route}`, 'Respond')];
    if (r.status === 'BOOKED' && !r.driverName) return [item('driver', 'truck', `Add driver details for ${route}`, 'Add driver')];
    if (r.status === 'DISPUTED') return [item('dispute', 'warning', `Delivery disputed: ${route}`, 'View dispute')];
    return [];
  });

  return (
    <PortalLayout
      title={provider.companyName} icon="truck"
      description={`${(provider.coverageProvinces || []).join(', ')} · ${provider.isVerified ? 'Verified' : 'Pending verification'}`}
      actions={<>
        <Btn variant="outline" size="sm" onClick={() => setEditing(true)}><Icon name="edit" /> Edit listing</Btn>
        <Btn variant="outline" size="sm" onClick={() => setMediaOpen(true)}><Icon name="camera" /> Photos & documents</Btn>
        <Btn variant="ghost" size="sm" onClick={() => navigate('/transport')}>View public listing</Btn>
      </>}
      nav={nav} active={activeTab} onChange={setTab}
      banner={<DeepLinkNotice notice={deepLink.notice} onDismiss={deepLink.dismiss} />}
    >
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 14, marginBottom: 24 }}>
        <StatCard label="Total shipments" value={stats.totalRequests} icon="truck" />
        <StatCard label="In progress" value={stats.pendingRequests} icon="pending" />
        <StatCard label="Delivered" value={stats.deliveredRequests} icon="success" />
        <StatCard label="Rating" value={provider.reviewCount ? `${provider.rating} / 5` : '—'} icon="star" hint={provider.reviewCount ? `${provider.reviewCount} review${provider.reviewCount > 1 ? 's' : ''}` : 'No reviews yet'} />
      </div>

      {activeTab === 'shipments' && shipmentsState === 'ready' && <ActionRequired items={attention} />}

      {activeTab === 'shipments' && (
        <div>
          <PanelTitle>Shipments</PanelTitle>
          {shipmentsState === 'loading' && <LoadingState label="Loading shipments…" />}
          {shipmentsState === 'error' && <ErrorState message="Could not load your shipments." onRetry={loadShipments} />}
          {shipmentsState === 'ready' && shipments.length === 0 && (
            <Card><EmptyState icon="truck" title="No shipments yet" subtitle="They show up here once a customer sends you a request." /></Card>
          )}
          {shipmentsState === 'ready' && shipments.map(r => (
            <div key={r.id} data-focus-id={r.id}><TransportRequestCard r={r} role="PROVIDER" onChanged={() => { loadShipments(); apiGetMyProvider().then(setData).catch(() => {}); }} /></div>
          ))}
        </div>
      )}

      {activeTab === 'review' && (
        <div>
          <PanelTitle>Listing review</PanelTitle>
          <ClarificationThread
            clarifications={clarifications}
            viewerRole="subject"
            onRespond={handleRespondToClarification}
          />
        </div>
      )}

      {mediaOpen && (
        <MediaManagerModal
          mode="listing" entityType="transport" entityId={provider.id}
          title="Fleet Photos & Documents"
          onClose={() => setMediaOpen(false)}
        />
      )}
    </PortalLayout>
  );
}

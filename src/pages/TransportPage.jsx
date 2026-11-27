import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiGetTransporters } from '../lib/api';
import { adaptTransporters } from '../lib/adapters';
import CreateTransportRequestFlow from '../components/transport/CreateTransportRequestFlow';
import { PageHeader, Card, Btn, Stars, LoadingState, ErrorState, EmptyState } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import T from '../theme';
import { inputStyle } from '../components/ui/formStyles';

import { useApprovalGate } from '../context/ApprovalGate';
import Icon from '../components/ui/Icon';
// ─── TRANSPORT PAGE ───────────────────────────────────────────────────────────
export function TransportPage() {
  const navigate = useNavigate();
  const { user, openLogin } = useAuth();
  const gate = useApprovalGate();
  const [transporters, setTransporters] = useState([]);
  const [loadState, setLoadState]       = useState('loading'); // loading | ready | error
  const [selected, setSelected]         = useState(null);
  const [from, setFrom]                 = useState('');
  const [to, setTo]                     = useState('');
  const [search, setSearch]             = useState('');

  const load = () => {
    setLoadState('loading');
    apiGetTransporters(search ? { search } : {})
      .then(data => { setTransporters(adaptTransporters(Array.isArray(data) ? data : [])); setLoadState('ready'); })
      .catch(() => {
        setLoadState('error');
      });
  };

  useEffect(() => {
    const timer = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [search]);

  const openBooking = (t) => {
    if (!user) { openLogin(); return; }
    if (!gate.approved) { gate(null, 'request transport')(); return; }
    setSelected(t);
  };


  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '28px 20px' }}>
      <PageHeader icon="truck" title="Transport providers" description="Request a quote from a transport provider, accept it, and follow the shipment." />
      <div style={{ position: 'relative', maxWidth: 360, marginBottom: 20 }}>
        <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: T.muted, display: 'inline-flex' }}><Icon name="search" /></span>
        <label htmlFor="transport-search" className="ac-sr-only">Search company name</label>
        <input id="transport-search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search company name…"
          style={{ ...inputStyle, padding: '9px 12px 9px 36px' }} />
      </div>

      {/* Route search */}
      <Card style={{ marginBottom: 28 }}>
        <div style={{ fontSize: 15, fontWeight: 600, color: T.green, marginBottom: 12 }}>Describe your route <span style={{ fontWeight: 400, color: T.muted, fontSize: 13 }}>(prefills your quote request)</span></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 12 }}>
          {[['transport-from', 'Pickup city', from, setFrom, 'e.g. Sheikhupura, Punjab'], ['transport-to', 'Delivery city', to, setTo, 'e.g. Karachi, Sindh']].map(([id, label, val, setter, ph]) => (
            <div key={id}>
              <label htmlFor={id} style={{ fontSize: 13, fontWeight: 500, color: T.text, display: 'block', marginBottom: 5 }}>{label}</label>
              <input id={id} value={val} onChange={e => setter(e.target.value)} placeholder={ph} style={inputStyle} />
            </div>
          ))}
        </div>
      </Card>

      {loadState === 'loading' && <LoadingState label="Loading transporters…" />}
      {loadState === 'error' && <ErrorState message="Could not load transport providers." onRetry={load} />}
      {loadState === 'ready' && transporters.length === 0 && <EmptyState icon="truck" title="No transporters found" />}
      {loadState === 'ready' && transporters.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))', gap: 18 }}>
          {transporters.map(t => (
            <Card key={t.id}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 14 }}>
                <div style={{ width: 50, height: 50, borderRadius: 12, background: T.infoBg, color: T.info, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flexShrink: 0 }}><Icon name="truck" /></div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 16, color: T.green }}>{t.name}</div>
                  <Stars rating={t.rating} /><span style={{ fontSize: 12, color: T.muted }}> ({t.reviews})</span>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 8, marginBottom: 12 }}>
                {[['Indicative rate', t.price, T.text], ['Capacity', t.capacity, T.text], ['GPS', t.gps ? 'Available' : 'N/A', t.gps ? T.tealText : T.danger], ['Insurance', t.insurance ? 'Covered' : 'Not covered', t.insurance ? T.tealText : T.danger]].map(([k, v, vc]) => (
                  <div key={k} style={{ background: T.surface, borderRadius: 8, padding: '8px 10px' }}>
                    <div style={{ fontSize: 12, color: T.muted, marginBottom: 2 }}>{k}</div>
                    <div style={{ fontSize: 14, fontWeight: 600, color: vc }}>{v}</div>
                  </div>
                ))}
              </div>
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 12, fontWeight: 500, color: T.muted, marginBottom: 5 }}>Vehicle types</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {(t.vehicles || []).map(v => <span key={v} style={{ background: T.infoBg, color: T.info, fontSize: 12, fontWeight: 500, padding: '2px 9px', borderRadius: 999 }}>{v}</span>)}
                </div>
              </div>
              <div style={{ marginBottom: 14, fontSize: 13, color: T.muted }}><Icon name="route" /> Covers: {(t.provinces || []).join(' · ')}</div>
              {t.isVerified && <div style={{ fontSize: 12, color: T.tealText, fontWeight: 600, marginBottom: 10 }}><Icon name="check" /> Platform Verified</div>}
              <Btn style={{ width: '100%' }} onClick={() => openBooking(t)}>Request a quote</Btn>
            </Card>
          ))}
        </div>
      )}

      {selected && (
        <CreateTransportRequestFlow
          provider={selected}
          initial={{ pickup: from, delivery: to }}
          onClose={() => setSelected(null)}
          onViewRequests={() => { setSelected(null); navigate('/buyer?tab=transport'); }}
        />
      )}
    </div>
  );
}

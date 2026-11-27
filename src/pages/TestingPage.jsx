import { useState, useEffect } from 'react';
import { apiGetAgencies, apiGetMyProducts } from '../lib/api';
import { adaptAgencies, adaptProducts } from '../lib/adapters';
import LabBookingFlow from '../components/testing/LabBookingFlow';
import { PageHeader, Card, Btn, Stars, LoadingState, ErrorState, EmptyState } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import T from '../theme';
import { inputStyle } from '../components/ui/formStyles';

import { useApprovalGate } from '../context/ApprovalGate';
import Icon from '../components/ui/Icon';
// ─── TESTING PAGE ─────────────────────────────────────────────────────────────
export function TestingPage() {
  const { user, openLogin } = useAuth();
  const gate = useApprovalGate();
  const [agencies, setAgencies] = useState([]);
  const [loadState, setLoadState] = useState('loading'); // loading | ready | error
  const [selected, setSelected] = useState(null);
  const [search, setSearch]     = useState('');
  const [myProducts, setMyProducts] = useState([]);
  const [myProductsLoaded, setMyProductsLoaded] = useState(false);

  const load = () => {
    setLoadState('loading');
    apiGetAgencies(search ? { search } : {})
      .then(data => { setAgencies(adaptAgencies(Array.isArray(data) ? data : [])); setLoadState('ready'); })
      .catch(() => {
        setLoadState('error');
      });
  };

  useEffect(() => {
    const timer = setTimeout(load, search ? 300 : 0); // small debounce while typing, instant on first load
    return () => clearTimeout(timer);
  }, [search]);

  // Real listings only — this used to fall back to mock PRODUCTS unconditionally,
  // which meant a real testing booking's "Product to Test" note could end up
  // containing a fabricated product name sent straight to a real agency.
  useEffect(() => {
    if (!user) return;
    apiGetMyProducts()
      .then(data => setMyProducts(adaptProducts(Array.isArray(data) ? data : [])))
      .catch(() => setMyProducts([]))
      .finally(() => setMyProductsLoaded(true));
  }, [user]);

  const openBooking = (a) => {
    if (!user) { openLogin(); return; }
    if (!gate.approved) { gate(null, 'request a lab test')(); return; }
    setSelected(a);
  };

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '28px 20px' }}>
      <PageHeader icon="lab" title="Testing & inspection agencies" description="Certified laboratories for grain quality analysis, moisture testing and export certification." />
      <div style={{ position: 'relative', maxWidth: 360, marginBottom: 24 }}>
        <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: T.muted, display: 'inline-flex' }}><Icon name="search" /></span>
        <label htmlFor="testing-search" className="ac-sr-only">Search lab name</label>
        <input id="testing-search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search lab name…"
          style={{ ...inputStyle, padding: '9px 12px 9px 36px' }} />
      </div>

      {loadState === 'loading' && <LoadingState label="Loading agencies…" />}
      {loadState === 'error' && <ErrorState message="Could not load testing agencies." onRetry={load} />}
      {loadState === 'ready' && agencies.length === 0 && <EmptyState icon="lab" title="No testing agencies found" />}
      {loadState === 'ready' && agencies.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))', gap: 18 }}>
          {agencies.map(a => (
            <Card key={a.id}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 14 }}>
                <div style={{ width: 50, height: 50, borderRadius: 12, background: T.soft, color: T.mid, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flexShrink: 0 }}><Icon name="lab" /></div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 16, color: T.green }}>{a.name}</div>
                  <div style={{ fontSize: 13, color: T.muted }}><Icon name="pin" /> {a.city}, {a.province}</div>
                  <Stars rating={a.rating} /><span style={{ fontSize: 12, color: T.muted }}> ({a.reviews})</span>
                </div>
              </div>
              <div style={{ display: 'flex', marginBottom: 14 }}>
                <div style={{ flex: 1, textAlign: 'center', padding: '8px 0' }}>
                  <div style={{ fontSize: 16, fontWeight: 600, color: T.text }}>₨{a.price.toLocaleString()}</div>
                  <div style={{ fontSize: 12, color: T.muted }}>Basic panel</div>
                </div>
                <div style={{ flex: 1, textAlign: 'center', padding: '8px 0', borderLeft: `1px solid ${T.border}` }}>
                  <div style={{ fontSize: 16, fontWeight: 600, color: T.text }}>{a.turnaround}</div>
                  <div style={{ fontSize: 12, color: T.muted }}>Turnaround</div>
                </div>
              </div>
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 12, fontWeight: 500, color: T.muted, marginBottom: 6 }}>Services</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {(a.services || []).map(s => <span key={s} style={{ background: T.soft, color: T.mid, fontSize: 12, fontWeight: 500, padding: '2px 9px', borderRadius: 999 }}>{s}</span>)}
                </div>
              </div>
              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 12, fontWeight: 500, color: T.muted, marginBottom: 5 }}>Accreditations</div>
                {(a.accred || []).map(ac => <div key={ac} style={{ fontSize: 13, color: T.tealText, fontWeight: 500, marginBottom: 2 }}><Icon name="check" /> {ac}</div>)}
                {a.isVerified && <div style={{ fontSize: 12, color: T.tealText, fontWeight: 600, marginTop: 4 }}><Icon name="check" /> Platform Verified</div>}
              </div>
              <Btn style={{ width: '100%' }} onClick={() => openBooking(a)}>Book testing</Btn>
            </Card>
          ))}
        </div>
      )}

      {selected && (
        <LabBookingFlow
          agency={selected}
          products={myProducts}
          productsLoaded={myProductsLoaded}
          onClose={() => setSelected(null)}
          onLogin={openLogin}
        />
      )}
    </div>
  );
}

import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { apiGetProduct, apiToggleSaveProduct, apiGetSavedProducts } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import LabBookingFlow from '../components/testing/LabBookingFlow';
import MakeOfferFlow from '../components/offers/MakeOfferFlow';
import { adaptProduct, adaptAgencies } from '../lib/adapters';
import { apiGetAgencies } from '../lib/api';
import { Badge, Btn, Card, Stars, SafeImage, Tabs, Modal, MetricPill, ErrorState, LoadingState } from '../components/ui';
import { BADGE_TYPE } from '../components/ui/statusColors';
import T from '../theme';
import { clickable } from '../lib/a11y';

import { useApprovalGate } from '../context/ApprovalGate';
import Icon from '../components/ui/Icon';
export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, openLogin } = useAuth();
  const gate = useApprovalGate();
  const [saved,   setSaved]   = useState(false);
  const [saving,  setSaving]  = useState(false);
  const [saveMsg, setSaveMsg] = useState('');

  const [p,           setP]           = useState(null);
  const [agencies,    setAgencies]    = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [loadError,   setLoadError]   = useState(null);
  const [offerModal,  setOfferModal]  = useState(false);
  const [testModal,   setTestModal]   = useState(false);
  const [bookAgency,  setBookAgency]  = useState(null);
  const [activeImage, setActiveImage] = useState(0);
  const [tab, setTab] = useState('overview');

  const load = () => {
    setLoading(true);
    setLoadError(null);
    Promise.all([
      apiGetProduct(id).then(adaptProduct),
      apiGetAgencies().then(r => adaptAgencies(r || [])).catch(() => []),
    ]).then(([product, agList]) => {
      setP(product);
      setAgencies(agList);
    }).catch(err => {
      // A real "product not found or API failed" must surface as such —
      // silently substituting an unrelated mock product would show the
      // wrong listing (wrong price, wrong seller) without any indication.
        setP(null);
        setLoadError(err?.message || 'This product could not be loaded.');
    }).finally(() => setLoading(false));
  };

  useEffect(load, [id]);

  // Is this listing already in the user's Saved list?
  useEffect(() => {
    setSaved(false);
    if (!user) return;
    apiGetSavedProducts()
      .then(list => setSaved((list || []).some(s => (s.productId || s.product?.id) === id)))
      .catch(() => {});
  }, [id, user]);

  const toggleSave = async () => {
    if (!user) { navigate('/'); return; }
    setSaving(true); setSaveMsg('');
    try {
      const res = await apiToggleSaveProduct(p._raw?.id || p.id);
      setSaved(!!res?.saved);
    } catch (e) { setSaveMsg(e?.message || 'Could not update saved items'); }
    finally { setSaving(false); }
  };

  if (loading) return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '60px 20px' }}>
      <LoadingState label="Loading product…" />
    </div>
  );

  if (loadError || !p) return (
    <div style={{ maxWidth: 700, margin: '0 auto', padding: '60px 20px' }}>
      <ErrorState message={loadError || 'This product could not be found.'} onRetry={load} />
    </div>
  );

  const metrics = [
    { label: 'Moisture',      val: p.metrics.moisture  != null ? `${p.metrics.moisture}%`   : '—', ok: p.metrics.moisture < 14   },
    { label: 'Grain Length',  val: p.metrics.length    != null ? `${p.metrics.length}mm`    : '—', ok: p.metrics.length > 6.5    },
    { label: 'Grain Width',   val: p.metrics.width     != null ? `${p.metrics.width}mm`     : '—', ok: true                       },
    { label: 'Broken %',      val: p.metrics.broken    != null ? `${p.metrics.broken}%`     : '—', ok: p.metrics.broken < 5      },
    { label: 'Purity',        val: p.metrics.purity    != null ? `${p.metrics.purity}%`     : '—', ok: p.metrics.purity > 95     },
    { label: 'Whiteness',     val: p.metrics.whiteness != null ? `${p.metrics.whiteness} WI`: '—', ok: p.metrics.whiteness > 38  },
    { label: 'Chalkiness',    val: p.metrics.chalk     != null ? `${p.metrics.chalk}%`      : '—', ok: p.metrics.chalk < 5       },
    { label: 'Milling Yield', val: p.metrics.milling   != null ? `${p.metrics.milling}%`    : '—', ok: p.metrics.milling > 65    },
  ];


  const fmt = (n) => Number(n).toLocaleString();
  const isOwner = p.sellerId === user?.id;
  const details = [['Harvest date', p.harvest], ['Available quantity', `${fmt(p.qty)} ${p.unit}`], ['Minimum order', `${fmt(p.minOrder)} ${p.unit}`], ['Location', p.location], ['Category', p.cat?.replace(/_/g, ' ')], ['Stage', p.stage], ['Variety', p.variety], ['Packaging', p.packagingType], ['Delivery terms', p.deliveryTerms]].filter(([, v]) => v);
  const sectionTitle = { margin: '0 0 4px', fontSize: 17, fontWeight: 600, color: T.green };

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '24px 20px 56px' }}>
      <nav aria-label="Breadcrumb" style={{ fontSize: 13, color: T.muted, marginBottom: 18, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <Link to="/" style={{ color: T.mid }}>Home</Link><Icon name="chevronRight" size={14} />
        <Link to="/marketplace" style={{ color: T.mid }}>Marketplace</Link><Icon name="chevronRight" size={14} />
        <span aria-current="page" style={{ color: T.text }}>{p.name}</span>
      </nav>

      <div className="ac-split-aside" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 340px', gap: 24, alignItems: 'start' }}>
        {/* ── Main column ── */}
        <div style={{ minWidth: 0 }}>
          <Card style={{ padding: 0, overflow: 'hidden', marginBottom: 20 }}>
            <SafeImage src={p.images?.[activeImage]} alt={p.images?.length ? `${p.name} photo ${activeImage + 1}` : p.name} height={300} iconSize={72} />
            {p.images?.length > 1 && (
              <div style={{ display: 'flex', gap: 8, padding: '12px 24px 0', overflowX: 'auto' }}>
                {p.images.map((url, i) => (
                  <button type="button" key={url} aria-label={`Show image ${i + 1} of ${p.images.length}`} aria-pressed={i === activeImage} onClick={() => setActiveImage(i)}
                    style={{ padding: 0, width: 60, height: 60, borderRadius: 8, cursor: 'pointer', flexShrink: 0, overflow: 'hidden', background: 'none', border: `2px solid ${i === activeImage ? T.green : T.border}` }}><SafeImage src={url} alt="" width={56} height={56} iconSize={20} /></button>
                ))}
              </div>
            )}
            <div style={{ padding: '22px 24px 24px' }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                {p.sellerVerified && <Badge label="Verified seller" icon="verified" type="green" />}
                {p.badge && <Badge label={p.badge} type={BADGE_TYPE[p.badge] || 'gray'} />}
                {p.stage && <Badge label={p.stage} type="gray" />}
              </div>
              <h1 style={{ margin: '0 0 6px', fontSize: 28, fontWeight: 600, color: T.green, letterSpacing: '-0.02em', lineHeight: 1.2 }}>{p.name}</h1>
              <div style={{ fontSize: 14, color: T.muted }}>{[p.variety, p.stage].filter(Boolean).join(' · ')}{p.location && <> · <Icon name="pin" size={14} /> {p.location}</>}</div>
            </div>
          </Card>

          <Tabs
            tabs={[['overview', 'Overview'], ['quality', 'Quality & documents'], ['seller', 'Seller']]}
            active={tab} onChange={setTab}
          />

          {tab === 'overview' && (
            <>
              {p.desc && (
                <Card style={{ marginBottom: 20 }}>
                  <h2 style={sectionTitle}>Description</h2>
                  <p style={{ margin: '8px 0 0', fontSize: 15, color: T.text, lineHeight: 1.7 }}>{p.desc}</p>
                </Card>
              )}
              <Card>
                <h2 style={{ ...sectionTitle, marginBottom: 14 }}>Listing details</h2>
                <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 0 }}>
                  {details.map(([k, v]) => (
                    <div key={k} style={{ padding: '12px 0', borderBottom: `1px solid ${T.border}`, paddingRight: 16 }}>
                      <dt style={{ fontSize: 13, color: T.muted }}>{k}</dt>
                      <dd style={{ margin: '2px 0 0', fontSize: 15, fontWeight: 500, color: T.text }}>{v}</dd>
                    </div>
                  ))}
                </dl>
              </Card>
            </>
          )}

          {tab === 'quality' && (
            <>
              <Card style={{ marginBottom: 20 }}>
                <h2 style={sectionTitle}>Quality specifications</h2>
                <p style={{ margin: '0 0 14px', fontSize: 13, color: T.muted }}>Declared by the seller. Request a laboratory test for independent verification.</p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(160px,1fr))', gap: 12 }}>
                  {metrics.map(m => <MetricPill key={m.label} {...m} />)}
                </div>
              </Card>
              <Card>
                <h2 style={sectionTitle}>Certificates & documents</h2>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                  {p.certs.length > 0
                    ? p.certs.map(c => <Badge key={c} label={c} icon="fileCheck" type="green" />)
                    : <span style={{ color: T.muted, fontSize: 14 }}>No certificates have been uploaded for this listing yet.</span>}
                </div>
              </Card>
            </>
          )}

          {tab === 'seller' && (
            <Card>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
                <div aria-hidden="true" style={{ width: 52, height: 52, borderRadius: '50%', background: T.green, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, fontWeight: 600, flexShrink: 0 }}>{(p.seller || 'S')[0]}</div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 17 }}>{p.seller}</div>
                  {p.sellerVerified
                    ? <div style={{ fontSize: 13, color: T.tealText, fontWeight: 500 }}><Icon name="verified" size={14} /> Verified seller</div>
                    : <div style={{ fontSize: 13, color: T.muted }}>Verification pending</div>}
                </div>
              </div>
              <div style={{ marginBottom: 6 }}><Stars rating={p.sellerRating} /><span style={{ fontSize: 13, color: T.muted, marginLeft: 6 }}>({p.sellerReviews} reviews)</span></div>
              <div style={{ fontSize: 14, color: T.muted, margin: '8px 0 16px' }}><Icon name="pin" size={15} /> {p.sellerCity || p.location}</div>
              <Btn variant="secondary" onClick={() => navigate(`/seller/${p.sellerId}`)}>View seller profile</Btn>
            </Card>
          )}
        </div>

        {/* ── Buyer actions ── */}
        <aside aria-label="Pricing and actions" style={{ position: 'sticky', top: 88 }}>
          <Card style={{ marginBottom: 16 }}>
            <div className="ac-num" style={{ fontSize: 32, fontWeight: 600, color: T.green, letterSpacing: '-0.02em' }}>₨{fmt(p.price)}<span style={{ fontSize: 15, fontWeight: 500, color: T.muted }}> / {p.unit}</span></div>
            <div style={{ fontSize: 14, color: T.muted, margin: '2px 0 14px' }}>Minimum order {fmt(p.minOrder)} {p.unit}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', background: T.surface, borderRadius: T.radius, fontSize: 14, marginBottom: 16 }}>
              <Icon name="package" size="md" color={T.mid} /> <span><strong>{fmt(p.qty)} {p.unit}</strong> available</span>
              {p.qty < 100 && <span style={{ marginLeft: 'auto', fontSize: 13, color: T.warnText, fontWeight: 600 }}>Limited stock</span>}
            </div>
            <Btn size="lg" style={{ width: '100%', marginBottom: 10 }} onClick={gate(() => setOfferModal(true), 'make an offer')}><Icon name="message" size="md" /> Make an offer</Btn>
            <Btn variant="secondary" style={{ width: '100%', marginBottom: 10 }} onClick={gate(() => setTestModal(true), 'request a lab test')}><Icon name="lab" size="md" /> Request lab test</Btn>
            <Btn variant="secondary" style={{ width: '100%', marginBottom: isOwner ? 0 : 10 }} onClick={() => navigate('/transport')}><Icon name="truck" size="md" /> Arrange transport</Btn>
            {!isOwner && (
              <Btn variant="quiet" style={{ width: '100%' }} disabled={saving} onClick={toggleSave} aria-pressed={saved}>
                <Icon name="heart" size="md" fill={saved ? T.danger : 'none'} color={saved ? T.danger : undefined} /> {saved ? 'Saved — click to remove' : 'Save for later'}
              </Btn>
            )}
            {saveMsg && <div role="alert" style={{ fontSize: 13, color: T.dangerText, marginTop: 8 }}>{saveMsg}</div>}
          </Card>
          <Card style={{ padding: 16 }}>
            <div style={{ fontSize: 13, color: T.muted, marginBottom: 4 }}>Sold by</div>
            <div style={{ fontWeight: 600 }}>{p.seller}</div>
            {p.sellerVerified && <div style={{ fontSize: 13, color: T.tealText }}><Icon name="verified" size={14} /> Verified seller</div>}
          </Card>
        </aside>
      </div>

      {/* ── OFFER FLOW (form → review incl. payment terms → success) ── */}
      {offerModal && <MakeOfferFlow product={p} onClose={() => setOfferModal(false)} />}

      {/* ── TESTING MODAL — pick agency ── */}
      {testModal && !bookAgency && (
        <Modal title="Request Lab Testing" onClose={() => setTestModal(false)}>
          <p style={{ color: T.muted, fontSize: 13, marginBottom: 16 }}>Select a certified testing agency to verify this product's quality metrics.</p>
          {agencies.slice(0, 3).map(a => (
            <div key={a.id} {...clickable(() => setBookAgency(a))} style={{ border: `2px solid ${T.border}`, borderRadius: 10, padding: 14, marginBottom: 10, cursor: 'pointer' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13, color: T.green }}>{a.name}</div>
                  <div style={{ fontSize: 12, color: T.muted }}><Icon name="pin" />{a.city} · <Icon name="star" /> {a.rating}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 15, fontWeight: 600, color: T.goldText }}>₨{a.price.toLocaleString()}</div>
                  <div style={{ fontSize: 12, color: T.muted }}>{a.turnaround}</div>
                </div>
              </div>
            </div>
          ))}
          <Btn variant="secondary" style={{ width: '100%' }} onClick={() => { setTestModal(false); navigate('/testing'); }}>Browse All Agencies</Btn>
        </Modal>
      )}

      {/* ── TESTING — details → review → confirmation (no payment is taken) ── */}
      {testModal && bookAgency && (
        <LabBookingFlow
          agency={bookAgency}
          product={{ id: p._raw?.id || p.id, name: p.name }}
          onClose={() => { setTestModal(false); setBookAgency(null); }}
          onLogin={openLogin}
        />
      )}
    </div>
  );
}

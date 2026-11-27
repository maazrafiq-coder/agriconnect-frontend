import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ProductCard from '../components/ProductCard';
import Footer from '../components/Footer';
import { Btn, LoadingState, ErrorState, EmptyState } from '../components/ui';
import Icon from '../components/ui/Icon';
import { apiGetProducts, apiGetPublicStats } from '../lib/api';
import { adaptProducts } from '../lib/adapters';
import T from '../theme';

const wrap = { maxWidth: 1200, margin: '0 auto', padding: '0 20px' };
const h2 = { margin: 0, fontSize: 26, fontWeight: 600, color: T.green, letterSpacing: '-0.02em' };

const CATEGORIES = [['Rice', 'rice'], ['Paddy', 'paddy'], ['Maize', 'maize'], ['Wheat', 'wheat'], ['Pulses', 'pulses'], ['Oil Seeds', 'oil-seeds']];

const TRUST = [
  ['verified', 'Verified sellers', 'Sellers are reviewed and approved by AgriConnect before they can trade.'],
  ['lab', 'Independent quality testing', 'Book certified laboratories and attach reports to your listing or order.'],
  ['handshake', 'Transparent trading', 'Offers, counter-offers and agreed terms are recorded in one place.'],
  ['warehouse', 'Logistics & storage', 'Arrange transport and warehousing, with digital receipts, from the same account.'],
];

const STEPS = [
  ['search', 'List or browse', 'Sellers publish detailed listings with quality specifications. Buyers filter by variety, stage, location and price.'],
  ['handshake', 'Negotiate terms', 'Make offers and counter-offers. Price, quantity and payment terms are agreed on the record.'],
  ['lab', 'Verify quality', 'Book a certified laboratory for moisture, grain size and broken percentage. Reports attach to the order.'],
  ['truck', 'Arrange delivery', 'Request quotes from transport providers, accept one, and follow the shipment to delivery.'],
];

const SERVICES = [
  ['store', 'Marketplace', 'Browse verified commodity listings across rice, paddy, wheat, maize and more.', '/marketplace', 'Browse marketplace'],
  ['lab', 'Laboratory testing', 'Moisture, grain length, broken percentage, whiteness and milling yield analysis.', '/testing', 'Find a laboratory'],
  ['truck', 'Transport', 'Request quotes from transport providers for your route and track each shipment.', '/transport', 'Find transporters'],
  ['warehouse', 'Warehousing', 'Store commodities in listed warehouses and receive Digital Warehouse Receipts.', '/warehouse', 'Browse warehouses'],
];

export default function HomePage() {
  const navigate = useNavigate();
  const { openRegister } = useAuth();
  const [search, setSearch] = useState('');
  const [featured, setFeatured] = useState([]);
  const [stats, setStats] = useState(null);
  const [featuredState, setFeaturedState] = useState('loading'); // loading | ready | error

  const loadFeatured = () => {
    setFeaturedState('loading');
    apiGetProducts({ limit: 4, sortBy: 'featured' })
      .then(res => { setFeatured(adaptProducts(res.data || [])); setFeaturedState('ready'); })
      .catch(() => setFeaturedState('error')); // never substitute sample data for a failed request
  };

  useEffect(() => { loadFeatured(); apiGetPublicStats().then(setStats).catch(() => setStats(null)); }, []);

  const goSearch = () => navigate(`/marketplace?q=${encodeURIComponent(search)}`);
  const statItems = stats
    ? [[stats.verifiedSellers, 'Verified sellers'], [stats.activeListings, 'Active listings'], [stats.completedOrders, 'Completed orders'], [stats.verifiedWarehouses, 'Verified warehouses']].filter(([v]) => v > 0)
    : [];

  return (
    <div>
      {/* A. HERO */}
      <section aria-labelledby="hero-title" style={{ background: T.green, color: '#fff' }}>
        <div style={{ ...wrap, padding: '64px 20px 56px', display: 'grid', gridTemplateColumns: 'minmax(0,1.25fr) minmax(0,1fr)', gap: 48, alignItems: 'center' }} className="ac-split-aside">
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, letterSpacing: '0.06em', color: '#E4D49D', textTransform: 'uppercase', marginBottom: 14 }}>Pakistan's agricultural commodities marketplace</div>
            <h1 id="hero-title" style={{ fontSize: 'clamp(30px,4.2vw,46px)', fontWeight: 600, lineHeight: 1.12, letterSpacing: '-0.025em', margin: '0 0 16px', color: '#fff' }}>
              Trade agricultural commodities with verified counterparties
            </h1>
            <p style={{ fontSize: 16, lineHeight: 1.65, color: T.mint, margin: '0 0 28px', maxWidth: 560 }}>
              Find verified sellers, agree terms, test quality, and arrange transport and storage — all in one platform built for buyers, millers, traders and exporters.
            </p>

            <form role="search" onSubmit={e => { e.preventDefault(); goSearch(); }} style={{ display: 'flex', gap: 8, background: '#fff', borderRadius: 10, padding: 6, maxWidth: 560, marginBottom: 20 }}>
              <label htmlFor="home-search" className="ac-sr-only">Search the marketplace</label>
              <span style={{ display: 'flex', alignItems: 'center', paddingLeft: 10, color: T.muted }}><Icon name="search" size="lg" /></span>
              <input id="home-search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search variety, seller or location"
                style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', fontSize: 15, fontFamily: 'inherit', background: 'transparent', color: T.text, padding: '10px 6px' }} />
              <Btn type="submit" variant="primary">Search</Btn>
            </form>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 26 }}>
              <Btn variant="gold" size="lg" onClick={() => navigate('/marketplace')}>Browse marketplace</Btn>
              <Btn size="lg" variant="secondary" onClick={openRegister} style={{ background: 'transparent', color: '#fff', borderColor: 'rgba(255,255,255,0.45)' }}>Create an account</Btn>
            </div>

            <div style={{ display: 'flex', gap: '6px 18px', flexWrap: 'wrap', fontSize: 13 }}>
              <span style={{ color: 'rgba(255,255,255,0.65)' }}>Popular:</span>
              {CATEGORIES.map(([label, slug]) => (
                <Link key={slug} to={`/marketplace?category=${slug}`} style={{ color: '#fff', textDecoration: 'underline', textUnderlineOffset: 3, textDecorationColor: 'rgba(255,255,255,0.35)' }}>{label}</Link>
              ))}
            </div>
          </div>

          {/* Platform summary — no figures, just what the platform covers */}
          <div style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.16)', borderRadius: T.radiusLg, padding: 8 }}>
            {[['store', 'Marketplace', 'Verified commodity listings', '/marketplace'], ['lab', 'Laboratory testing', 'Independent quality reports', '/testing'], ['truck', 'Transport', 'Quotes and shipment tracking', '/transport'], ['warehouse', 'Warehousing', 'Digital Warehouse Receipts', '/warehouse']].map(([ic, t, d, to], i) => (
              <Link key={to} to={to} className="ac-hero-row" style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 16px', borderRadius: 8, textDecoration: 'none', color: '#fff', borderTop: i ? '1px solid rgba(255,255,255,0.1)' : 'none' }}>
                <span aria-hidden="true" style={{ width: 40, height: 40, borderRadius: 8, background: 'rgba(255,255,255,0.1)', color: '#E4D49D', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name={ic} size="lg" /></span>
                <span style={{ flex: 1 }}>
                  <span style={{ display: 'block', fontWeight: 600, fontSize: 15 }}>{t}</span>
                  <span style={{ display: 'block', fontSize: 13, color: T.mint }}>{d}</span>
                </span>
                <Icon name="chevronRight" size="md" color={T.mint} />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Live platform figures (only real numbers from the API; hidden when unavailable) */}
      {statItems.length > 0 && (
        <section aria-label="Platform figures" style={{ background: '#fff', borderBottom: `1px solid ${T.border}` }}>
          <div style={{ ...wrap, padding: '22px 20px', display: 'grid', gridTemplateColumns: `repeat(${statItems.length}, minmax(0,1fr))`, gap: 16 }} className="ac-grid-4">
            {statItems.map(([v, l]) => (
              <div key={l} style={{ textAlign: 'center' }}>
                <div className="ac-num" style={{ fontSize: 26, fontWeight: 600, color: T.green }}>{Number(v).toLocaleString()}</div>
                <div style={{ fontSize: 13, color: T.muted }}>{l}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* C. TRUST */}
      <section aria-labelledby="trust-title" style={{ ...wrap, padding: '56px 20px 8px' }}>
        <h2 id="trust-title" className="ac-sr-only">Why AgriConnect</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(230px,1fr))', gap: 24 }}>
          {TRUST.map(([ic, t, d]) => (
            <div key={t}>
              <div aria-hidden="true" style={{ width: 40, height: 40, borderRadius: 8, background: T.soft, color: T.green, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}><Icon name={ic} size="lg" /></div>
              <h3 style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 600, color: T.text }}>{t}</h3>
              <p style={{ margin: 0, fontSize: 14, color: T.muted, lineHeight: 1.6 }}>{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* D. FEATURED LISTINGS */}
      <section aria-labelledby="featured-title" style={{ ...wrap, padding: '56px 20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h2 id="featured-title" style={h2}>Featured listings</h2>
            <p style={{ margin: '4px 0 0', color: T.muted, fontSize: 14 }}>Current listings from the marketplace</p>
          </div>
          <Btn variant="secondary" onClick={() => navigate('/marketplace')}>View all listings <Icon name="arrowRight" size={16} /></Btn>
        </div>
        {featuredState === 'loading' && <LoadingState label="Loading featured listings…" />}
        {featuredState === 'error' && <ErrorState message="Could not load featured listings from the server." onRetry={loadFeatured} />}
        {featuredState === 'ready' && featured.length === 0 && (
          <EmptyState icon="wheat" title="No featured listings yet" subtitle="Check back soon, or browse the full marketplace." />
        )}
        {featuredState === 'ready' && featured.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))', gap: 18 }}>
            {featured.map(p => <ProductCard key={p.id} product={p} />)}
          </div>
        )}
      </section>

      {/* E. HOW IT WORKS */}
      <section aria-labelledby="how-title" style={{ background: '#fff', borderTop: `1px solid ${T.border}`, borderBottom: `1px solid ${T.border}` }}>
        <div style={{ ...wrap, padding: '56px 20px' }}>
          <div style={{ marginBottom: 32 }}>
            <h2 id="how-title" style={h2}>How AgriConnect works</h2>
            <p style={{ margin: '4px 0 0', color: T.muted, fontSize: 14 }}>From listing to delivery in four steps</p>
          </div>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(230px,1fr))', gap: 28 }}>
            {STEPS.map(([ic, t, d], i) => (
              <li key={t}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                  <span style={{ width: 30, height: 30, borderRadius: '50%', background: T.green, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 600 }}>{i + 1}</span>
                  <Icon name={ic} size="lg" color={T.mid} />
                </div>
                <h3 style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 600 }}>{t}</h3>
                <p style={{ margin: 0, fontSize: 14, color: T.muted, lineHeight: 1.6 }}>{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* F. SERVICES */}
      <section aria-labelledby="services-title" style={{ ...wrap, padding: '56px 20px' }}>
        <div style={{ marginBottom: 28 }}>
          <h2 id="services-title" style={h2}>Platform services</h2>
          <p style={{ margin: '4px 0 0', color: T.muted, fontSize: 14 }}>Everything around the trade, under one account</p>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 18 }}>
          {SERVICES.map(([ic, t, d, to, cta]) => (
            <Link key={t} to={to} className="ac-card-click" style={{ display: 'flex', flexDirection: 'column', background: '#fff', border: `1px solid ${T.border}`, borderRadius: T.radiusLg, padding: 22, textDecoration: 'none', color: T.text, boxShadow: T.shadow }}>
              <span aria-hidden="true" style={{ width: 44, height: 44, borderRadius: 10, background: T.soft, color: T.green, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}><Icon name={ic} size="xl" /></span>
              <h3 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 600, color: T.green }}>{t}</h3>
              <p style={{ margin: '0 0 16px', fontSize: 14, color: T.muted, lineHeight: 1.6, flex: 1 }}>{d}</p>
              <span style={{ fontSize: 14, fontWeight: 600, color: T.mid }}>{cta} <Icon name="arrowRight" size={15} /></span>
            </Link>
          ))}
        </div>
      </section>

      {/* G. REGISTER CTA */}
      <section aria-labelledby="cta-title" style={{ ...wrap, paddingBottom: 64 }}>
        <div style={{ background: T.soft, border: `1px solid ${T.successBorder}`, borderRadius: 16, padding: '40px 28px', textAlign: 'center' }}>
          <h2 id="cta-title" style={{ ...h2, marginBottom: 8 }}>Start trading on AgriConnect</h2>
          <p style={{ margin: '0 0 24px', color: '#4B5850', fontSize: 15 }}>Registration is free for buyers and sellers. Accounts are reviewed before trading is enabled.</p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Btn size="lg" onClick={openRegister}>Register as seller</Btn>
            <Btn size="lg" variant="secondary" onClick={openRegister}>Register as buyer</Btn>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

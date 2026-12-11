import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import { Btn, Card, ErrorState, EmptyState } from '../components/ui';
import { apiGetProducts, apiGetStageOptions, apiGetCategories, apiGetCities, apiGetBuyerUnits } from '../lib/api';
import { adaptProducts } from '../lib/adapters';
import useDebouncedValue from '../lib/useDebouncedValue';
import { buildMarketplaceParams, QUALITY_SPEC_FILTERS_SUPPORTED } from '../lib/marketplaceFilters';
import { formatUnit } from '../lib/units';
import T from '../theme';

import Icon from '../components/ui/Icon';
export default function MarketplacePage() {
  const [searchParams] = useSearchParams();
  const PAGE_SIZE = 20;
  const [searchInput,  setSearchInput]  = useState(searchParams.get('q') || '');
  const search = useDebouncedValue(searchInput);      // typed text -> API only after a pause
  const setSearch = setSearchInput;
  const [cat,          setCat]          = useState(searchParams.get('category') || 'All');
  const [province,     setProvince]     = useState('All');
  const [city,         setCity]         = useState('All');
  const [cities,       setCities]       = useState([]);
  const [stage,        setStage]        = useState('All');
  const [stageOptions, setStageOptions] = useState(null);   // [{value,label,count}] from the server; null until loaded (or if it failed)
  useEffect(() => {
    let live = true;
    apiGetStageOptions(cat).then(o => { if (live && Array.isArray(o)) setStageOptions(o); }).catch(() => {});
    return () => { live = false; };
  }, [cat]);
  // A stage chosen for one category may not exist in another: don't keep filtering by it.
  useEffect(() => {
    if (stage !== 'All' && stageOptions && !stageOptions.some(o => o.value === stage)) setStage('All');
  }, [stageOptions]); // eslint-disable-line react-hooks/exhaustive-deps
  const [minPriceInput, setMinPrice]     = useState('');
  const minPrice = useDebouncedValue(minPriceInput);
  const [maxPriceInput, setMaxPrice]     = useState('');
  const maxPrice = useDebouncedValue(maxPriceInput);
  const [varietyInput, setVariety]      = useState('');
  const variety = useDebouncedValue(varietyInput);
  const [moistureInput, setMaxMoisture] = useState('');
  const maxMoisture = useDebouncedValue(moistureInput);
  const [lengthInput,  setMinLength]    = useState('');
  const minGrainLength = useDebouncedValue(lengthInput);
  const [brokenInput,  setMaxBroken]    = useState('');
  const maxBroken = useDebouncedValue(brokenInput);
  const [minQtyInput, setMinQty] = useState('');
  const minQty = useDebouncedValue(minQtyInput);
  // Buyer's preferred display unit, remembered between visits (Milestone 2B).
  const [displayUnit, setDisplayUnitState] = useState(() => { try { return localStorage.getItem('ac_display_unit') || ''; } catch { return ''; } });
  const [buyerUnits, setBuyerUnits] = useState([]);
  const setDisplayUnit = (u) => {
    setDisplayUnitState(u);
    try { u ? localStorage.setItem('ac_display_unit', u) : localStorage.removeItem('ac_display_unit'); } catch { /* storage unavailable */ }
  };
  const [sortBy,       setSortBy]       = useState('featured');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [products,     setProducts]     = useState([]);
  const [total,        setTotal]        = useState(0);
  const [page,         setPage]         = useState(1);
  const [loadingMore,  setLoadingMore]  = useState(false);
  const [filtersOpen,  setFiltersOpen]  = useState(false); // mobile only
  const [categories,   setCategories]   = useState([
    { slug: 'rice', name: 'Rice' }, { slug: 'paddy', name: 'Paddy' }, { slug: 'wheat', name: 'Wheat' },
    { slug: 'maize', name: 'Maize' }, { slug: 'pulses', name: 'Pulses' }, { slug: 'oil-seeds', name: 'Oil Seeds' },
  ]); // sensible fallback shown instantly, replaced once the real list loads

  useEffect(() => {
    apiGetCategories().then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    apiGetBuyerUnits(cat !== 'All' ? cat : undefined)
      .then(list => {
        const units = Array.isArray(list) ? list : [];
        setBuyerUnits(units);
        // A remembered unit that is not offered here would make the API reject the request.
        setDisplayUnitState(cur => (cur && !units.some(u => u.name.toLowerCase() === cur.toLowerCase()) ? '' : cur));
      })
      .catch(() => { setBuyerUnits([]); setDisplayUnitState(''); });
  }, [cat]);

  useEffect(() => {
    apiGetCities(province !== 'All' ? province : undefined).then(setCities).catch(() => setCities([]));
    setCity('All'); // previously-selected city may not exist in the new province
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [province]);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState(null);

  // Fetch from API whenever filters change
  const buildParams = (pg) => buildMarketplaceParams(
    { search, cat, province, city, stage, minPrice, maxPrice, minQty: displayUnit ? minQty : '', displayUnit, verifiedOnly, sortBy, variety, maxMoisture, minGrainLength, maxBroken },
    pg, PAGE_SIZE, { specFilters: QUALITY_SPEC_FILTERS_SUPPORTED });

  const loadMore = () => {
    const next = page + 1;
    setLoadingMore(true);
    apiGetProducts(buildParams(next))
      .then(res => { setProducts(prev => [...prev, ...adaptProducts(res.data || [])]); setPage(next); })
      .catch(e => setError(e?.message || 'Could not load more products.'))
      .finally(() => setLoadingMore(false));
  };

  const fetchProducts = () => {
    setLoading(true);
    setError(null);
    setPage(1);
    const params = buildParams(1);

    apiGetProducts(params)
      .then(res => {
        setProducts(adaptProducts(res.data || []));
        setTotal(res.meta?.total ?? 0);
      })
      .catch(e => {
          setProducts([]);
          setTotal(0);
          setError(e?.message || 'Could not load products from the server.');
      })
      .finally(() => setLoading(false));
  };

  useEffect(fetchProducts, [search, cat, province, city, stage, minPrice, maxPrice, minQty, displayUnit, sortBy, verifiedOnly, variety, maxMoisture, minGrainLength, maxBroken]);

  const clear = () => {
    setSearch(''); setCat('All'); setProvince('All'); setCity('All');
    setStage('All'); setMinPrice(''); setMaxPrice(''); setMinQty(''); setVerifiedOnly(false);
    setVariety(''); setMaxMoisture(''); setMinLength(''); setMaxBroken('');
  };

  const inputStyle = {
    width: '100%', minHeight: 40, padding: '9px 12px',
    border: `1px solid ${T.borderStrong}`, borderRadius: T.radius, background: '#fff',
    fontSize: 14, outline: 'none', fontFamily: 'inherit', color: T.text,
  };
  const lbl = { fontSize: 12, fontWeight: 600, color: T.muted, display: 'block', marginBottom: 6 };
  const group = { marginBottom: 18 };

  // Server list (with counts) when loaded; the static list is only a fallback.
  const FALLBACK_STAGES = [['PADDY', 'Paddy'], ['BROWN_RICE', 'Brown rice'], ['MILLED_WHITE', 'Milled white'], ['WHITE_RICE', 'White rice'], ['PARBOILED', 'Parboiled']];
  const STAGES = [['All', 'All stages'], ...(stageOptions
    ? stageOptions.map(o => [o.value, `${o.label} (${o.count})`])
    : FALLBACK_STAGES)];
  const catName = (slug) => categories.find(c => c.slug === slug)?.name || slug;
  const stageName = (s) => (STAGES.find(([v]) => v === s)?.[1] || s).replace(/ \(\d+\)$/, '');

  // Chips for every active filter so the current state is always visible and removable.
  const active = [
    searchInput && ['Search: ' + searchInput, () => setSearch('')],
    cat !== 'All' && ['Category: ' + catName(cat), () => setCat('All')],
    stage !== 'All' && ['Stage: ' + stageName(stage), () => setStage('All')],
    province !== 'All' && ['Province: ' + province, () => setProvince('All')],
    city !== 'All' && ['City: ' + city, () => setCity('All')],
    minPriceInput && ['Min ₨' + minPriceInput, () => setMinPrice('')],
    maxPriceInput && ['Max ₨' + maxPriceInput, () => setMaxPrice('')],
    (displayUnit && minQtyInput) && ['Min qty ' + minQtyInput + (displayUnit ? ' ' + formatUnit(displayUnit) : ''), () => setMinQty('')],
    varietyInput && ['Variety: ' + varietyInput, () => setVariety('')],
    moistureInput && ['Moisture ≤ ' + moistureInput + '%', () => setMaxMoisture('')],
    lengthInput && ['Grain length ≥ ' + lengthInput + ' mm', () => setMinLength('')],
    brokenInput && ['Broken ≤ ' + brokenInput + '%', () => setMaxBroken('')],
    verifiedOnly && ['Verified sellers', () => setVerifiedOnly(false)],
  ].filter(Boolean);

  const chip = (selected) => ({
    padding: '7px 14px', borderRadius: 999, fontSize: 14, fontWeight: selected ? 600 : 500, cursor: 'pointer', whiteSpace: 'nowrap', fontFamily: 'inherit',
    border: `1px solid ${selected ? T.green : T.borderStrong}`, background: selected ? T.green : '#fff', color: selected ? '#fff' : T.text,
  });

  const filterPanel = (
    <Card style={{ padding: 18 }}>
      {!(stageOptions && stageOptions.length === 0) && <div style={{ ...group }}>
        <label htmlFor="marketplacepage-f2b" style={lbl}>Stage</label>
        <select id="marketplacepage-f2b" value={stage} onChange={e => setStage(e.target.value)} style={inputStyle}>
          {STAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>}
      <div style={group}>
        <label htmlFor="marketplacepage-f2" style={lbl}>Province</label>
        <select id="marketplacepage-f2" value={province} onChange={e => setProvince(e.target.value)} style={inputStyle}>
          {['All', 'Punjab', 'Sindh', 'KPK', 'Balochistan'].map(p => <option key={p}>{p}</option>)}
        </select>
      </div>
      <div style={group}>
        <label htmlFor="marketplacepage-f3" style={lbl}>City</label>
        <select id="marketplacepage-f3" value={city} onChange={e => setCity(e.target.value)} style={inputStyle}>
          <option value="All">All cities</option>
          {cities.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
        </select>
      </div>
      {buyerUnits.length > 0 && (
        <div style={group}>
          <label htmlFor="marketplacepage-unit" style={lbl}>Show quantities and prices in</label>
          <select id="marketplacepage-unit" value={displayUnit} onChange={e => setDisplayUnit(e.target.value)} style={inputStyle}>
            <option value="">Seller's own unit</option>
            {buyerUnits.map(u => <option key={u.id} value={u.name}>{formatUnit(u.name)}</option>)}
          </select>
        </div>
      )}
      <div style={group}>
        <div style={lbl} id="marketplacepage-price-label">Price (₨ per {displayUnit ? formatUnit(displayUnit) : 'unit'})</div>
        <div role="group" aria-labelledby="marketplacepage-price-label" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <input id="marketplacepage-fmin" aria-label="Minimum price" value={minPriceInput} onChange={e => setMinPrice(e.target.value)} placeholder="Min" type="number" min="0" inputMode="numeric" style={inputStyle} />
          <input id="marketplacepage-f4" aria-label="Maximum price" value={maxPriceInput} onChange={e => setMaxPrice(e.target.value)} placeholder="Max" type="number" min="0" inputMode="numeric" style={inputStyle} />
        </div>
      </div>
      {displayUnit && (
        <div style={group}>
          <label htmlFor="marketplacepage-minqty" style={lbl}>Minimum quantity ({formatUnit(displayUnit)})</label>
          <input id="marketplacepage-minqty" value={minQtyInput} onChange={e => setMinQty(e.target.value)} type="number" min="0" inputMode="decimal" placeholder="e.g. 100" style={inputStyle} />
        </div>
      )}
      <fieldset style={{ border: 0, padding: 0, margin: '0 0 18px' }}>
        <legend style={{ ...lbl, marginBottom: 10 }}>Quality specifications</legend>
        <div style={{ ...group, marginBottom: 12 }}>
          <label htmlFor="marketplacepage-variety" style={lbl}>Variety</label>
          <input id="marketplacepage-variety" value={varietyInput} onChange={e => setVariety(e.target.value)} placeholder="e.g. 1121 Basmati" style={inputStyle} />
        </div>
        {QUALITY_SPEC_FILTERS_SUPPORTED && [
          ['moisture', 'Max moisture (%)', moistureInput, setMaxMoisture, 'e.g. 13', '0.1', 100],
          ['broken', 'Max broken (%)', brokenInput, setMaxBroken, 'e.g. 5', '0.1', 100],
          ['length', 'Min grain length (mm)', lengthInput, setMinLength, 'e.g. 7', '0.1', undefined],
        ].map(([id, label, val, set, ph, step, max]) => (
          <div key={id} style={{ marginBottom: 12 }}>
            <label htmlFor={`marketplacepage-${id}`} style={lbl}>{label}</label>
            <input id={`marketplacepage-${id}`} value={val} onChange={e => set(e.target.value)} type="number" min="0" max={max} step={step} inputMode="decimal" placeholder={ph} style={inputStyle} />
          </div>
        ))}
      </fieldset>
      <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, cursor: 'pointer', marginBottom: 6, minHeight: 32 }}>
        <input type="checkbox" checked={verifiedOnly} onChange={e => setVerifiedOnly(e.target.checked)} style={{ width: 18, height: 18, accentColor: T.green }} />
        Verified sellers only
      </label>
      {active.length > 0 && (
        <Btn variant="quiet" size="sm" onClick={clear} style={{ marginTop: 10, color: T.dangerText }}><Icon name="close" size={14} /> Clear all filters</Btn>
      )}
    </Card>
  );

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '28px 20px 48px' }}>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 600, color: T.green, letterSpacing: '-0.02em' }}>Marketplace</h1>
        <p style={{ margin: '4px 0 0', color: T.muted, fontSize: 14 }}>Browse verified agricultural commodity listings</p>
      </div>

      {/* Search + sort */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
        <div style={{ position: 'relative', flex: '1 1 320px' }}>
          <span aria-hidden="true" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: T.muted, display: 'flex' }}><Icon name="search" size="md" /></span>
          <label htmlFor="marketplacepage-f1" className="ac-sr-only">Search listings</label>
          <input id="marketplacepage-f1" value={searchInput} onChange={e => setSearch(e.target.value)} placeholder="Search by variety, seller or category" style={{ ...inputStyle, paddingLeft: 38, minHeight: 44 }} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <label htmlFor="marketplacepage-sort" style={{ fontSize: 13, color: T.muted }}>Sort by</label>
          <select id="marketplacepage-sort" value={sortBy} onChange={e => setSortBy(e.target.value)} style={{ ...inputStyle, width: 'auto', minHeight: 44 }}>
            <option value="featured">Featured</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
            <option value="newest">Newest</option>
          </select>
        </div>
        <Btn variant="secondary" className="ac-filter-toggle" style={{ minHeight: 44 }} aria-expanded={filtersOpen} onClick={() => setFiltersOpen(o => !o)}>
          <Icon name="sliders" size="md" /> Filters{active.length ? ` (${active.length})` : ''}
        </Btn>
      </div>

      {/* Category navigation */}
      <div role="group" aria-label="Category" style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 6, marginBottom: 14 }}>
        <button type="button" aria-pressed={cat === 'All'} onClick={() => setCat('All')} style={chip(cat === 'All')}>All categories</button>
        {categories.map(c => (
          <button key={c.slug} type="button" aria-pressed={cat === c.slug} onClick={() => setCat(c.slug)} style={chip(cat === c.slug)}>{c.name}</button>
        ))}
      </div>

      {active.length > 0 && (
        <div aria-label="Active filters" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
          {active.map(([label, remove]) => (
            <button key={label} type="button" onClick={remove} aria-label={`Remove filter ${label}`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 6, border: `1px solid ${T.successBorder}`, background: T.soft, color: T.tealText, fontSize: 13, fontWeight: 500, cursor: 'pointer', fontFamily: 'inherit' }}>
              {label} <Icon name="close" size={13} />
            </button>
          ))}
        </div>
      )}

      <div className="ac-market-layout">
        <aside className={`ac-filters${filtersOpen ? ' is-open' : ''}`} aria-label="Filters" style={{ position: 'sticky', top: 88, alignSelf: 'start' }}>
          {filterPanel}
        </aside>

        <section aria-label="Results" style={{ minWidth: 0 }}>
          <div role="status" aria-live="polite" style={{ fontSize: 14, color: T.muted, marginBottom: 14 }}>
            {loading ? 'Loading listings…' : error ? '' : <><strong style={{ color: T.text }}>{total}</strong> {total === 1 ? 'listing' : 'listings'} found</>}
          </div>

          {loading ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(250px,1fr))', gap: 18 }}>
              {[1, 2, 3, 4, 5, 6].map(i => (
                <div key={i} aria-hidden="true" style={{ background: T.white, borderRadius: T.radiusLg, border: `1px solid ${T.border}`, height: 340, animation: 'pulse 1.5s infinite' }}>
                  <div style={{ height: 150, background: T.surface, borderRadius: `${T.radiusLg}px ${T.radiusLg}px 0 0` }} />
                  <div style={{ padding: 16 }}>
                    {[80, 60, 40].map((w, j) => <div key={j} style={{ height: 12, background: T.surface, borderRadius: 6, marginBottom: 10, width: `${w}%` }} />)}
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <ErrorState message={error} onRetry={fetchProducts} />
          ) : products.length === 0 ? (
            <Card><EmptyState icon="search" title="No listings match these filters" subtitle="Try removing a filter or searching with different terms." />
              {active.length > 0 && <div style={{ textAlign: 'center', paddingBottom: 12 }}><Btn variant="secondary" onClick={clear}>Clear all filters</Btn></div>}
            </Card>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(250px,1fr))', gap: 18 }}>
              {products.map(p => <ProductCard key={p.id} product={p} />)}
            </div>
          )}

          {!loading && !error && products.length > 0 && (
            <div style={{ textAlign: 'center', marginTop: 28 }}>
              <div style={{ fontSize: 13, color: T.muted, marginBottom: 10 }}>Showing {products.length} of {total}</div>
              {products.length < total && (
                <Btn variant="secondary" onClick={loadMore} disabled={loadingMore}>{loadingMore ? 'Loading…' : 'Load more listings'}</Btn>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

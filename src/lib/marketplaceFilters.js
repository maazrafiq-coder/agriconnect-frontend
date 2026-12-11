// GET /products (ProductQueryDto) supports `variety` today. It does NOT yet
// support moisture / grain length / broken %, and the server silently drops
// unknown params, so those inputs stay hidden until the backend patch
// (backend_quality_filters.patch) is deployed. Then flip this to true.
export const QUALITY_SPEC_FILTERS_SUPPORTED = true;

// Query-string names for the quality filters. Kept in ONE place.
export const QUALITY_PARAMS = {
  variety: 'variety',
  maxMoisture: 'maxMoisture',
  minGrainLength: 'minGrainLength',
  maxBroken: 'maxBroken',
};

const num = (v) => {
  if (v === null || v === undefined || String(v).trim() === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};

// Pure: turns the filter state into API params, omitting anything unset.
export function buildMarketplaceParams(f, page, limit, { specFilters = QUALITY_SPEC_FILTERS_SUPPORTED } = {}) {
  const p = {};
  const put = (k, v) => { if (v !== undefined && v !== '' && v !== false) p[k] = v; };
  put('search', f.search?.trim());
  if (f.cat && f.cat !== 'All') p.category = f.cat;
  if (f.province && f.province !== 'All') p.province = f.province;
  if (f.city && f.city !== 'All') p.city = f.city;
  if (f.stage && f.stage !== 'All') p.stage = f.stage;
  put('minPrice', num(f.minPrice));
  put('maxPrice', num(f.maxPrice));
  put('displayUnit', f.displayUnit?.trim());
  put('minQty', num(f.minQty));
  put('verifiedOnly', f.verifiedOnly ? true : undefined);
  if (f.sortBy && f.sortBy !== 'featured') p.sortBy = f.sortBy;
  put(QUALITY_PARAMS.variety, f.variety?.trim());
  if (specFilters) {
    put(QUALITY_PARAMS.maxMoisture, num(f.maxMoisture));
    put(QUALITY_PARAMS.minGrainLength, num(f.minGrainLength));
    put(QUALITY_PARAMS.maxBroken, num(f.maxBroken));
  }
  p.page = page; p.limit = limit;
  return p;
}

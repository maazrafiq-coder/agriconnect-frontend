import { describe, it, expect } from 'vitest';
import { buildMarketplaceParams, QUALITY_PARAMS } from './marketplaceFilters';

const none = { search: '', cat: 'All', province: 'All', city: 'All', stage: 'All', minPrice: '', maxPrice: '', verifiedOnly: false, sortBy: 'featured', variety: '', maxMoisture: '', minGrainLength: '', maxBroken: '' };

describe('buildMarketplaceParams', () => {
  it('sends only paging when nothing is filtered', () => {
    expect(buildMarketplaceParams(none, 1, 20)).toEqual({ page: 1, limit: 20 });
  });
  it('does not send spec filters the backend does not support yet', () => {
    const p = buildMarketplaceParams({ ...none, variety: '1121', maxMoisture: '13', minGrainLength: '7', maxBroken: '5' }, 1, 20);
    expect(p).toEqual({ variety: '1121', page: 1, limit: 20 });
  });
  it('maps every active filter, including the quality specs once supported', () => {
    const p = buildMarketplaceParams({ ...none, search: ' basmati ', cat: 'rice', province: 'Punjab', city: 'Lahore', stage: 'PADDY', minPrice: '1000', maxPrice: '4000', verifiedOnly: true, sortBy: 'newest', variety: '1121', maxMoisture: '13', minGrainLength: '7.2', maxBroken: '5' }, 2, 20, { specFilters: true });
    expect(p).toEqual({ search: 'basmati', category: 'rice', province: 'Punjab', city: 'Lahore', stage: 'PADDY', minPrice: 1000, maxPrice: 4000, verifiedOnly: true, sortBy: 'newest', [QUALITY_PARAMS.variety]: '1121', [QUALITY_PARAMS.maxMoisture]: 13, [QUALITY_PARAMS.minGrainLength]: 7.2, [QUALITY_PARAMS.maxBroken]: 5, page: 2, limit: 20 });
  });
  it('drops blank, negative and non-numeric numbers instead of sending them', () => {
    const p = buildMarketplaceParams({ ...none, maxMoisture: '-1', maxBroken: 'abc', minGrainLength: '  ' }, 1, 20, { specFilters: true });
    expect(p).toEqual({ page: 1, limit: 20 });
  });
});

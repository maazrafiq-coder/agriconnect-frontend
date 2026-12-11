import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { stubApi } from '../../test/stubApi';

const m = vi.hoisted(() => ({ crops: vi.fn(), cats: vi.fn(), units: vi.fn() }));
vi.mock('../../lib/api', async (orig) => stubApi(await orig(), {
  apiGetQualityCrops: m.crops, apiGetCategories: m.cats, apiGetUnits: m.units,
  apiGetCities: vi.fn(() => Promise.resolve([])),
}));
import { NewListingModal } from './NewListingModal';

describe('NewListingModal stage for other crops', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.cats.mockResolvedValue([{ slug: 'rice', name: 'Rice' }, { slug: 'cotton', name: 'Cotton' }]);
    m.units.mockResolvedValue([{ name: 'kg' }]);
    m.crops.mockResolvedValue([{ id: 'c1', name: 'Cotton', categorySlug: 'cotton', stages: [{ id: 's1', name: 'Seed cotton' }, { id: 's2', name: 'Lint' }] }]);
  });

  it('offers the crop\'s stages only once a category with catalogue stages is chosen', async () => {
    const u = userEvent.setup();
    render(<NewListingModal onClose={() => {}} />);
    expect(screen.queryByLabelText(/STAGE \(OPTIONAL\)/)).toBeNull();           // rice: milling stage is used instead
    await u.selectOptions(await screen.findByLabelText(/CATEGORY/i), 'cotton');
    expect(await screen.findByRole('option', { name: 'Seed cotton' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Lint' })).toBeInTheDocument();
  });
});

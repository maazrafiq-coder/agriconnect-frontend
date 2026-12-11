import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { stubApi } from '../test/stubApi';

const mocks = vi.hoisted(() => ({ products: vi.fn(), stages: vi.fn() }));
vi.mock('../lib/api', async (orig) => stubApi(await orig(), { apiGetProducts: mocks.products, apiGetStageOptions: mocks.stages }));
import MarketplacePage from './MarketplacePage';

describe('MarketplacePage stage filter (Milestone 7)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.products.mockResolvedValue({ data: [], meta: { total: 0 } });
    mocks.stages.mockResolvedValue([
      { value: 'PADDY', label: 'Paddy', count: 3 }, { value: 'BROWN_RICE', label: 'Brown rice', count: 0 },
    ]);
  });

  it('offers the stages from the server with their listing counts', async () => {
    render(<MemoryRouter><MarketplacePage /></MemoryRouter>);
    expect(await screen.findByRole('option', { name: 'Paddy (3)' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Brown rice (0)' })).toBeInTheDocument();
  });

  it('sends the chosen stage to the product search', async () => {
    const u = userEvent.setup();
    render(<MemoryRouter><MarketplacePage /></MemoryRouter>);
    await screen.findByRole('option', { name: 'Paddy (3)' });
    await u.selectOptions(screen.getByLabelText('Stage'), 'PADDY');
    await waitFor(() => expect(mocks.products).toHaveBeenLastCalledWith(expect.objectContaining({ stage: 'PADDY' })));
  });

  it('still works with the built-in list when the options call fails', async () => {
    mocks.stages.mockRejectedValue(new Error('offline'));
    render(<MemoryRouter><MarketplacePage /></MemoryRouter>);
    expect(await screen.findByRole('option', { name: 'Parboiled' })).toBeInTheDocument();
  });
});

describe('MarketplacePage stage filter for other crops', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.products.mockResolvedValue({ data: [], meta: { total: 0 } });
  });

  it('shows the catalogue stages of the chosen category', async () => {
    mocks.stages.mockResolvedValue([{ value: 'Seed cotton', label: 'Seed cotton', count: 2 }, { value: 'Lint', label: 'Lint', count: 0 }]);
    render(<MemoryRouter><MarketplacePage /></MemoryRouter>);
    expect(await screen.findByRole('option', { name: 'Seed cotton (2)' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Parboiled/ })).toBeNull();
  });

  it('hides the Stage filter for a category that has no stages', async () => {
    mocks.stages.mockResolvedValue([]);
    render(<MemoryRouter><MarketplacePage /></MemoryRouter>);
    await waitFor(() => expect(mocks.stages).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByLabelText('Stage')).toBeNull());
  });
});

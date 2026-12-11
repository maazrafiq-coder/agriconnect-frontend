import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { stubApi } from '../test/stubApi';

vi.mock('../lib/api', async (orig) => stubApi(await orig(), { apiGetProducts: vi.fn(() => Promise.resolve({ data: [], meta: { total: 0 } })) }));
import MarketplacePage from './MarketplacePage';

describe('MarketplacePage quality filters (backend supports them)', () => {
  it('shows the variety, moisture, broken and grain length filters', () => {
    render(<MemoryRouter><MarketplacePage /></MemoryRouter>);
    expect(screen.getByLabelText('Variety')).toBeInTheDocument();
    expect(screen.getByLabelText(/Max moisture/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Max broken/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Min grain length/)).toBeInTheDocument();
  });
});

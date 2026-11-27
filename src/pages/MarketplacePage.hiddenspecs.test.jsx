import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { stubApi } from '../test/stubApi';

vi.mock('../lib/api', async (orig) => stubApi(await orig(), { apiGetProducts: vi.fn(() => Promise.resolve({ data: [], meta: { total: 0 } })) }));
import MarketplacePage from './MarketplacePage';

describe('MarketplacePage quality filters while the backend lacks spec filters', () => {
  it('shows the variety filter but hides moisture / broken / grain length', () => {
    render(<MemoryRouter><MarketplacePage /></MemoryRouter>);
    expect(screen.getByLabelText('Variety')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Max moisture/)).toBeNull();
    expect(screen.queryByLabelText(/Max broken/)).toBeNull();
    expect(screen.queryByLabelText(/Min grain length/)).toBeNull();
  });
});

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { stubApi } from '../test/stubApi';

vi.mock('../lib/api', async (orig) => {
  const actual = await orig();
  return stubApi(actual, { apiGetProducts: vi.fn(() => Promise.resolve({ data: [], meta: { total: 0 } })) });
});
vi.mock('../lib/marketplaceFilters', async (orig) => ({ ...(await orig()), QUALITY_SPEC_FILTERS_SUPPORTED: true }));
import * as api from '../lib/api';
import MarketplacePage from './MarketplacePage';

const last = () => api.apiGetProducts.mock.calls.at(-1)[0];

describe('MarketplacePage filters', () => {
  beforeEach(() => { vi.useFakeTimers(); api.apiGetProducts.mockClear(); });
  afterEach(() => vi.useRealTimers());

  it('debounces typing: one request after the pause, not one per keystroke', async () => {
    render(<MemoryRouter><MarketplacePage /></MemoryRouter>);
    await act(async () => { await vi.advanceTimersByTimeAsync(400); });
    const before = api.apiGetProducts.mock.calls.length;
    const box = screen.getByLabelText('Search listings');
    for (const v of ['b', 'ba', 'bas', 'basm']) fireEvent.change(box, { target: { value: v } });
    await act(async () => { await vi.advanceTimersByTimeAsync(200); });
    expect(api.apiGetProducts.mock.calls.length).toBe(before);
    await act(async () => { await vi.advanceTimersByTimeAsync(400); });
    expect(api.apiGetProducts.mock.calls.length).toBe(before + 1);
    expect(last().search).toBe('basm');
  });

  it('sends variety, moisture, grain length and broken filters and shows removable chips', async () => {
    render(<MemoryRouter><MarketplacePage /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Variety'), { target: { value: '1121 Basmati' } });
    fireEvent.change(screen.getByLabelText('Minimum price'), { target: { value: '1500' } });
    fireEvent.change(screen.getByLabelText(/Max moisture/), { target: { value: '13' } });
    fireEvent.change(screen.getByLabelText(/Min grain length/), { target: { value: '7' } });
    fireEvent.change(screen.getByLabelText(/Max broken/), { target: { value: '4' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(500); });
    expect(last()).toMatchObject({ variety: '1121 Basmati', minPrice: 1500, maxMoisture: 13, minGrainLength: 7, maxBroken: 4 });
    fireEvent.click(screen.getByRole('button', { name: /Remove filter Moisture/ }));
    await act(async () => { await vi.advanceTimersByTimeAsync(500); });
    expect(last().maxMoisture).toBeUndefined();
  });
});

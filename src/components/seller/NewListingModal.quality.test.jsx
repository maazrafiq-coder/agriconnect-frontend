import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('../../lib/api', async (importOriginal) => {
  const actual = await importOriginal();
  const { stubApi } = await import('../../test/stubApi');
  return stubApi(actual, {
    apiGetUnits: vi.fn(() => Promise.resolve([{ id: 'u1', name: 'kg' }])),
    apiGetCities: vi.fn(() => Promise.resolve([{ id: 'c1', name: 'Lahore', province: 'Punjab' }])),
    apiGetCategories: vi.fn(() => Promise.resolve([{ slug: 'rice', name: 'Rice' }])),
    apiCreateProduct: vi.fn(() => Promise.resolve({ id: 'p-new' })),
    apiUpdateProduct: vi.fn(() => Promise.resolve({ id: 'p-1' })),
  });
});
import * as api from '../../lib/api';
import { NewListingModal, qualityValue, qualityError } from './NewListingModal';

async function open(props = {}) {
  render(<NewListingModal onClose={vi.fn()} onCreated={vi.fn()} onSaved={vi.fn()} {...props} />);
  await waitFor(() => expect(api.apiGetUnits).toHaveBeenCalled());
  await screen.findByRole('option', { name: 'Kg' });
}
async function fillValid(user) {
  await user.selectOptions(screen.getByLabelText('UNIT'), 'kg');
  await user.type(screen.getByLabelText(/PRODUCT NAME/), 'Super Basmati');
  await user.type(screen.getByLabelText(/QUANTITY/), '10000');
  await user.type(screen.getByLabelText(/MIN\. ORDER/), '500');
  await user.type(screen.getByLabelText(/ASKING PRICE/), '400');
  await user.selectOptions(await screen.findByLabelText(/CITY/), 'Lahore');
  await user.type(screen.getByLabelText('VARIETY'), '1121 Basmati');
}
beforeEach(() => vi.clearAllMocks());

describe('NewListingModal - rice quality KPIs', () => {
  it('helpers: blank is "not provided", zero is a real value, ranges are checked', () => {
    expect(qualityValue('')).toBeUndefined();
    expect(qualityValue('0')).toBe(0);
    expect(qualityValue('2.5')).toBe(2.5);
    expect(qualityError('101', 100)).toMatch(/0 to 100/);
    expect(qualityError('-1', 100)).toMatch(/0 to 100/);
    expect(qualityError('', 100)).toBe('');
  });

  it('shows grain width, whiteness, chalkiness and milling yield fields', async () => {
    await open();
    for (const label of ['Grain Width (mm)', 'Whiteness index', 'Chalkiness %', 'Milling yield %']) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
  });

  it('sends the four values, keeping 0, and leaves blank ones out', async () => {
    const user = userEvent.setup();
    await open();
    await fillValid(user);
    await user.type(screen.getByLabelText('Grain Width (mm)'), '2.1');
    await user.type(screen.getByLabelText('Whiteness index'), '41');
    await user.type(screen.getByLabelText('Chalkiness %'), '0');
    await user.click(screen.getByRole('button', { name: 'Review' }));
    await user.click(await screen.findByRole('button', { name: 'Create listing' }));
    await waitFor(() => expect(api.apiCreateProduct).toHaveBeenCalled());
    const rd = api.apiCreateProduct.mock.calls[0][0].riceDetails;
    expect(rd).toMatchObject({ variety: '1121 Basmati', grainWidthMm: 2.1, whitenessIndex: 41, chalkinessPct: 0 });
    expect(rd.millingYieldPct).toBeUndefined();
  });

  it('prefills the saved values when editing', async () => {
    await open({ listing: { id: 'p-1', category: 'rice', name: 'X', quantity: 1, unit: 'kg', askingPrice: 1, minOrderQty: 1, locationCity: 'Lahore',
      _raw: { id: 'p-1', category: 'rice', riceDetails: { variety: 'V', stage: 'MILLED_WHITE', grainWidthMm: 1.9, millingYieldPct: 0, whitenessIndex: 40, chalkinessPct: 3 } } } });
    expect(screen.getByLabelText('Grain Width (mm)')).toHaveValue(1.9);
    expect(screen.getByLabelText('Milling yield %')).toHaveValue(0);
  });

  it('rejects out-of-range values before sending', async () => {
    const user = userEvent.setup();
    await open();
    await fillValid(user);
    await user.type(screen.getByLabelText('Chalkiness %'), '150');
    expect(screen.getAllByRole('alert').some(a => /0 to 100/.test(a.textContent))).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Review' }));
    const create = screen.queryByRole('button', { name: 'Create listing' });
    if (create) await user.click(create);
    expect(api.apiCreateProduct).not.toHaveBeenCalled();
  });
});

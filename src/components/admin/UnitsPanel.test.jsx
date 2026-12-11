import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const U = (o) => ({ isActive: true, sellerSelectable: true, buyerSelectable: true, productCount: 0, categoryId: null, ...o });
const seed = () => [
  U({ id: 'kg', name: 'kg', symbol: 'kg', dimension: 'WEIGHT', isBase: true, factorToBase: 1 }),
  U({ id: 'mnd', name: 'Maunds', symbol: 'md', dimension: 'WEIGHT', factorToBase: 40, productCount: 3 }),
  U({ id: 'ton', name: 'Tons', dimension: 'WEIGHT', factorToBase: 1000 }),
  U({ id: 'bal', name: 'Bales' }),
];

vi.mock('../../lib/api', async (importOriginal) => {
  const actual = await importOriginal();
  const { stubApi } = await import('../../test/stubApi');
  return stubApi(actual, {
    apiAdminGetUnits: vi.fn(() => Promise.resolve([])),
    apiAdminGetCategories: vi.fn(() => Promise.resolve([])),
    apiAdminCreateUnit: vi.fn((d) => Promise.resolve({ id: 'new', isActive: true, sellerSelectable: true, buyerSelectable: true, ...d })),
    apiAdminUpdateUnit: vi.fn((id, d) => Promise.resolve({ id, ...d })),
    apiAdminMakeBaseUnit: vi.fn(() => Promise.resolve({})),
    apiAdminDeactivateUnit: vi.fn(() => Promise.resolve({})),
  });
});
import * as api from '../../lib/api';
import { UnitsPanel } from './UnitsPanel';

const card = (name) => screen.getAllByText((_, el) => el.tagName === 'SPAN' && el.firstChild?.textContent === name)[0].closest('div[style]').parentElement;

beforeEach(() => { vi.clearAllMocks(); api.apiAdminGetUnits.mockResolvedValue(seed()); });

describe('Admin UnitsPanel (Milestone 2A)', () => {
  it('shows each unit with its conversion, base marker, availability and listing count', async () => {
    render(<UnitsPanel />);
    expect(await screen.findByText('1 Maunds = 40 Kg')).toBeInTheDocument();
    expect(screen.getByText('1 Tons = 1000 Kg')).toBeInTheDocument();
    expect(screen.getByText('Base unit of WEIGHT')).toBeInTheDocument();
    expect(screen.getByText('Not convertible — no conversion set')).toBeInTheDocument();
    expect(screen.getByText('3 listings')).toBeInTheDocument();
    expect(screen.getByText('Base')).toBeInTheDocument();
  });

  it('conversion check converts 10,000 Kg using the stored factors', async () => {
    render(<UnitsPanel />);
    await screen.findByText('1 Maunds = 40 Kg');
    // from defaults to the base (Kg); pick Maunds as the target
    await userEvent.selectOptions(screen.getByLabelText('Convert to'), 'Maunds');
    expect(screen.getByTestId('converter-result')).toHaveTextContent('250 Maunds');
  });

  it('adds a unit by relationship ("1 Quintal = 100 Kg") and sends the relationship, not a hardcoded factor', async () => {
    const user = userEvent.setup();
    render(<UnitsPanel />);
    await screen.findByText('1 Maunds = 40 Kg');
    await user.click(screen.getByRole('button', { name: '+ Add Unit' }));
    await user.type(screen.getByLabelText('UNIT NAME *'), 'Quintal');
    await user.selectOptions(screen.getByLabelText('MEASURES'), 'WEIGHT');
    await user.type(screen.getByLabelText('Conversion quantity'), '100');
    expect(screen.getByTestId('factor-preview')).toHaveTextContent('= 100 Kg per Quintal');
    await user.click(screen.getByRole('button', { name: 'Create Unit' }));
    await waitFor(() => expect(api.apiAdminCreateUnit).toHaveBeenCalled());
    expect(api.apiAdminCreateUnit.mock.calls[0][0]).toMatchObject({
      name: 'Quintal', dimension: 'WEIGHT', relativeToUnitId: 'kg', relativeQuantity: 100, sellerSelectable: true, buyerSelectable: true,
    });
    expect(api.apiAdminCreateUnit.mock.calls[0][0].isBase).toBeUndefined();
  });

  it('validates before calling the server (name, positive factor)', async () => {
    const user = userEvent.setup();
    render(<UnitsPanel />);
    await screen.findByText('1 Maunds = 40 Kg');
    await user.click(screen.getByRole('button', { name: '+ Add Unit' }));
    await user.click(screen.getByRole('button', { name: 'Create Unit' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Unit name is required');
    await user.type(screen.getByLabelText('UNIT NAME *'), 'Bag');
    await user.selectOptions(screen.getByLabelText('MEASURES'), 'WEIGHT');
    await user.type(screen.getByLabelText('Conversion quantity'), '0');
    await user.click(screen.getByRole('button', { name: 'Create Unit' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('greater than zero');
    expect(api.apiAdminCreateUnit).not.toHaveBeenCalled();
  });

  it('creating a new dimension offers "base unit" and sends isBase', async () => {
    const user = userEvent.setup();
    render(<UnitsPanel />);
    await screen.findByText('1 Maunds = 40 Kg');
    await user.click(screen.getByRole('button', { name: '+ Add Unit' }));
    await user.type(screen.getByLabelText('UNIT NAME *'), 'Litre');
    await user.selectOptions(screen.getByLabelText('MEASURES'), '__new');
    await user.type(screen.getByLabelText('New dimension name'), 'volume');
    await user.click(screen.getByLabelText(/This is the base unit/));
    await user.click(screen.getByRole('button', { name: 'Create Unit' }));
    await waitFor(() => expect(api.apiAdminCreateUnit).toHaveBeenCalled());
    expect(api.apiAdminCreateUnit.mock.calls[0][0]).toMatchObject({ name: 'Litre', dimension: 'VOLUME', isBase: true });
  });

  it('edits the Maund factor (e.g. 37.3242) through the relationship to the base', async () => {
    const user = userEvent.setup();
    render(<UnitsPanel />);
    await screen.findByText('1 Maunds = 40 Kg');
    const maundCard = card('Maunds');
    await user.click(within(maundCard).getByRole('button', { name: 'Edit' }));
    const qty = screen.getByLabelText('Conversion quantity');
    expect(qty).toHaveValue(40);
    await user.clear(qty);
    await user.type(qty, '37.3242');
    await user.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() => expect(api.apiAdminUpdateUnit).toHaveBeenCalled());
    expect(api.apiAdminUpdateUnit.mock.calls[0][0]).toBe('mnd');
    expect(api.apiAdminUpdateUnit.mock.calls[0][1]).toMatchObject({ dimension: 'WEIGHT', relativeToUnitId: 'kg', relativeQuantity: 37.3242 });
  });

  it('does not resend conversion when only availability changed', async () => {
    const user = userEvent.setup();
    render(<UnitsPanel />);
    await screen.findByText('1 Tons = 1000 Kg');
    await user.click(within(card('Tons')).getByRole('button', { name: 'Edit' }));
    await user.click(screen.getByLabelText('Available to buyers'));
    await user.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() => expect(api.apiAdminUpdateUnit).toHaveBeenCalled());
    const body = api.apiAdminUpdateUnit.mock.calls[0][1];
    expect(body).toMatchObject({ buyerSelectable: false, sellerSelectable: true });
    expect(body.relativeToUnitId).toBeUndefined();
    expect(body.dimension).toBeUndefined();
  });

  it('the base unit is fixed in the editor and has no "Make base" action', async () => {
    const user = userEvent.setup();
    render(<UnitsPanel />);
    await screen.findByText('Base unit of WEIGHT');
    expect(within(card('Kg')).queryByRole('button', { name: 'Make base' })).toBeNull();
    await user.click(within(card('Kg')).getByRole('button', { name: 'Edit' }));
    expect(screen.getByText(/always 1/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Conversion quantity')).toBeNull();
  });

  it('"Make base" asks for confirmation, calls the API and reloads the factors', async () => {
    const user = userEvent.setup();
    render(<UnitsPanel />);
    await screen.findByText('1 Maunds = 40 Kg');
    await user.click(within(card('Maunds')).getByRole('button', { name: 'Make base' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Make base' }));
    await waitFor(() => expect(api.apiAdminMakeBaseUnit).toHaveBeenCalledWith('mnd'));
    expect(api.apiAdminGetUnits.mock.calls.length).toBeGreaterThanOrEqual(2); // reloaded
  });

  it('shows the server error (e.g. circular / second base) inside the dialog', async () => {
    const user = userEvent.setup();
    api.apiAdminCreateUnit.mockRejectedValueOnce(new Error('WEIGHT already has a base unit ("kg")'));
    render(<UnitsPanel />);
    await screen.findByText('1 Maunds = 40 Kg');
    await user.click(screen.getByRole('button', { name: '+ Add Unit' }));
    await user.type(screen.getByLabelText('UNIT NAME *'), 'Gram');
    await user.selectOptions(screen.getByLabelText('MEASURES'), 'WEIGHT');
    await user.type(screen.getByLabelText('Conversion quantity'), '0.001');
    await user.click(screen.getByRole('button', { name: 'Create Unit' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('already has a base unit');
  });

  it('shows a retryable error when units cannot be loaded', async () => {
    api.apiAdminGetUnits.mockRejectedValueOnce(new Error('Network down'));
    render(<UnitsPanel />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Network down');
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('1 Maunds = 40 Kg')).toBeInTheDocument();
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('../../lib/api', async (importOriginal) => {
  const actual = await importOriginal();
  const { stubApi } = await import('../../test/stubApi');
  return stubApi(actual, {
    apiGetUnits: vi.fn(() => Promise.resolve([
      { id: 'u1', name: 'kg' }, { id: 'u2', name: 'Maunds' }, { id: 'u3', name: '40kg bags' },
    ])),
    apiGetCities: vi.fn(() => Promise.resolve([{ id: 'c1', name: 'Lahore', province: 'Punjab' }])),
    apiGetCategories: vi.fn(() => Promise.resolve([{ slug: 'rice', name: 'Rice' }])),
    apiCreateProduct: vi.fn(() => Promise.resolve({ id: 'p-new' })),
    apiUpdateProduct: vi.fn(() => Promise.resolve({ id: 'p-1' })),
    apiUploadProductMedia: vi.fn(() => Promise.resolve([{ id: 'm-new-1', isPrimary: true }])),
    apiDeleteProductMedia: vi.fn(() => Promise.resolve({ message: 'Removed' })),
    apiSetProductMediaPrimary: vi.fn(() => Promise.resolve({})),
  });
});

import * as api from '../../lib/api';
import { NewListingModal } from './NewListingModal';

const png = (name = 'a.png', size = 1000) => new File([new Uint8Array(size)], name, { type: 'image/png' });

async function open(props = {}) {
  const utils = render(<NewListingModal onClose={vi.fn()} onCreated={vi.fn()} onSaved={vi.fn()} {...props} />);
  await waitFor(() => expect(api.apiGetUnits).toHaveBeenCalled());
  await screen.findByRole('option', { name: 'Kg' });
  return utils;
}

async function fillValid(user) {
  await user.selectOptions(screen.getByLabelText('UNIT'), 'kg');
  await user.type(screen.getByLabelText(/PRODUCT NAME/), 'Super Basmati');
  await user.type(screen.getByLabelText(/QUANTITY/), '10000');
  await user.type(screen.getByLabelText(/MIN\. ORDER/), '500');
  await user.type(screen.getByLabelText(/ASKING PRICE/), '400');
  await user.selectOptions(await screen.findByLabelText(/CITY/), 'Lahore');
}

beforeEach(() => vi.clearAllMocks());

describe('NewListingModal — unit display (Milestone 1B)', () => {
  it('shows the selected unit on quantity, minimum order and rate, for any unit', async () => {
    const user = userEvent.setup();
    await open();
    await user.selectOptions(screen.getByLabelText('UNIT'), 'kg');
    expect(screen.getByTestId('newlistingmodal-f4-unit')).toHaveTextContent('Kg');
    expect(screen.getByTestId('newlistingmodal-f6-unit')).toHaveTextContent('Kg');
    expect(screen.getByTestId('newlistingmodal-f7-unit')).toHaveTextContent('/ Kg');
    expect(screen.getByText(/ASKING PRICE \(₨ \/ Kg\)/)).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('UNIT'), 'Maunds');
    expect(screen.getByTestId('newlistingmodal-f4-unit')).toHaveTextContent('Maunds');
    expect(screen.getByTestId('newlistingmodal-f7-unit')).toHaveTextContent('/ Maunds');
  });

  it('review step reads "Rs 400 / Kg" and "Minimum Order: 500 Kg"', async () => {
    const user = userEvent.setup();
    await open();
    await fillValid(user);
    await user.click(screen.getByRole('button', { name: 'Review' }));
    expect(await screen.findByText(/10,000 Kg at .*400 \/ Kg/)).toBeInTheDocument();
    expect(screen.getByText('Minimum Order: 500 Kg')).toBeInTheDocument();
  });
});

describe('NewListingModal — photos (Milestone 1A)', () => {
  it('previews chosen photos, rejects wrong type / oversize, and allows remove', async () => {
    const user = userEvent.setup();
    await open();
    const input = screen.getByLabelText('Add product photos');
    await user.upload(input, [png('one.png'), png('two.png')]);
    expect(screen.getAllByRole('img', { name: /Product photo/ })).toHaveLength(2);
    expect(screen.getByText('Cover')).toBeInTheDocument();

    // fireEvent bypasses the input's accept filter, like a hostile drag/drop would
    fireEvent.change(input, { target: { files: [new File(['x'], 'doc.pdf', { type: 'application/pdf' })] } });
    expect(await screen.findByRole('alert')).toHaveTextContent(/not a JPG, PNG or WebP/);
    fireEvent.change(input, { target: { files: [png('big.png', 6 * 1024 * 1024)] } });
    expect(await screen.findByRole('alert')).toHaveTextContent(/larger than 5 MB/);
    expect(screen.getAllByRole('img', { name: /Product photo/ })).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Remove photo 2' }));
    expect(screen.getAllByRole('img', { name: /Product photo/ })).toHaveLength(1);
  });

  it('caps a listing at 10 photos', async () => {
    const user = userEvent.setup();
    await open();
    await user.upload(screen.getByLabelText('Add product photos'), Array.from({ length: 12 }, (_, i) => png(`p${i}.png`)));
    expect(screen.getAllByRole('img', { name: /Product photo/ })).toHaveLength(10);
    expect(screen.getByRole('alert')).toHaveTextContent(/at most 10/);
  });

  it('uploads the photos only after the seller confirms, and makes a later photo the cover when chosen', async () => {
    const user = userEvent.setup();
    api.apiUploadProductMedia.mockResolvedValue([{ id: 'm1', isPrimary: true }, { id: 'm2', isPrimary: false }]);
    await open();
    await fillValid(user);
    await user.upload(screen.getByLabelText('Add product photos'), [png('one.png'), png('two.png')]);
    await user.click(screen.getByRole('button', { name: 'Make photo 2 the cover' }));
    await user.click(screen.getByRole('button', { name: 'Review' }));
    expect(api.apiCreateProduct).not.toHaveBeenCalled();
    expect(api.apiUploadProductMedia).not.toHaveBeenCalled();

    await user.click(await screen.findByRole('button', { name: 'Create listing' }));
    await waitFor(() => expect(api.apiUploadProductMedia).toHaveBeenCalledTimes(1));
    const [productId, files, type] = api.apiUploadProductMedia.mock.calls[0];
    expect(productId).toBe('p-new');
    expect(files.map(f => f.name)).toEqual(['two.png', 'one.png']); // cover first
    expect(type).toBe('image');
    // server marked the first uploaded (two.png, id m1) primary already -> no extra call
    expect(api.apiSetProductMediaPrimary).not.toHaveBeenCalled();
    expect(await screen.findByText('Listing created')).toBeInTheDocument();
  });

  it('a failed photo upload never creates the listing twice on retry', async () => {
    const user = userEvent.setup();
    api.apiUploadProductMedia.mockRejectedValueOnce(Object.assign(new Error('Storage unavailable'), { status: 500 }));
    await open();
    await fillValid(user);
    await user.upload(screen.getByLabelText('Add product photos'), [png('one.png')]);
    await user.click(screen.getByRole('button', { name: 'Review' }));
    await user.click(await screen.findByRole('button', { name: 'Create listing' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/listing was created, but the photos could not/);
    await user.click(screen.getByRole('button', { name: 'Create listing' }));
    expect(await screen.findByText('Listing created')).toBeInTheDocument();
    expect(api.apiCreateProduct).toHaveBeenCalledTimes(1);
    expect(api.apiUploadProductMedia).toHaveBeenCalledTimes(2);
  });
});

describe('NewListingModal — editing shows and manages existing photos', () => {
  const listing = {
    _raw: {
      id: 'p-1', category: 'rice', name: 'Basmati', quantity: 100, unit: 'kg', askingPrice: 400, minOrderQty: 10,
      locationCity: 'Lahore', locationProvince: 'Punjab', status: 'ACTIVE',
      media: [
        { id: 'm-b', type: 'image', url: 'https://x/b.jpg', isPrimary: false, sortOrder: 1 },
        { id: 'm-a', type: 'image', url: 'https://x/a.jpg', isPrimary: true, sortOrder: 0 },
        { id: 'm-d', type: 'document', url: 'https://x/d.pdf' },
      ],
    },
  };

  it('lists every existing photo (cover first), not documents; removal deletes only on save', async () => {
    const user = userEvent.setup();
    render(<NewListingModal listing={listing} onClose={vi.fn()} onCreated={vi.fn()} onSaved={vi.fn()} />);
    const photos = await screen.findAllByRole('img', { name: /Product photo/ });
    expect(photos).toHaveLength(2);
    expect(photos[0]).toHaveAttribute('src', 'https://x/a.jpg');
    expect(screen.getByTestId('newlistingmodal-f4-unit')).toHaveTextContent('Kg');

    await user.click(screen.getByRole('button', { name: 'Remove photo 2' }));
    expect(api.apiDeleteProductMedia).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Review' }));
    await user.click(await screen.findByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(api.apiDeleteProductMedia).toHaveBeenCalledWith('m-b'));
    expect(api.apiDeleteProductMedia).toHaveBeenCalledTimes(1);
    expect(api.apiUpdateProduct).toHaveBeenCalledTimes(1);
  });

  it('replacing a photo deletes the old one and uploads the new one as the cover', async () => {
    const user = userEvent.setup();
    api.apiUploadProductMedia.mockResolvedValue([{ id: 'm-new', isPrimary: false }]);
    render(<NewListingModal listing={listing} onClose={vi.fn()} onCreated={vi.fn()} onSaved={vi.fn()} />);
    await screen.findAllByRole('img', { name: /Product photo/ });
    await user.click(screen.getByRole('button', { name: 'Replace photo 1' }));
    fireEvent.change(screen.getByLabelText('Replace product photo'), { target: { files: [png('new.png')] } });
    expect(await screen.findByText('New')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Review' }));
    await user.click(await screen.findByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(api.apiSetProductMediaPrimary).toHaveBeenCalledWith('m-new'));
    expect(api.apiDeleteProductMedia).toHaveBeenCalledWith('m-a');
    expect(api.apiUploadProductMedia.mock.calls[0][1].map(f => f.name)).toEqual(['new.png']);
  });
});

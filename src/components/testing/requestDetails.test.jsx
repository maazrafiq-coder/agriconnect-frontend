import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

const api = vi.hoisted(() => ({ apiGetAgencyProfile: vi.fn(), apiGetTransporterProfile: vi.fn() }));
vi.mock('../../lib/api', async (orig) => ({ ...(await orig()), ...api }));
import TestRequestDetails, { quotationText, reportText } from './TestRequestDetails';
import BuyerQuoteActions from './BuyerQuoteActions';
import ProviderProfilePage from '../../pages/ProviderProfilePage';
import { adaptTestingRequest } from '../../lib/adapters';

const raw = {
  id: 'uuid-1', requestNumber: 'TST-2026-000001', status: 'ASSIGNED', createdAt: '2026-12-01T06:00:00Z', scheduledDate: '2026-12-20T06:00:00Z', sampleArrangedBy: 'REQUESTER', sampleMethod: 'TRANSPORT',
  agency: { name: 'Demo Lab', city: 'Lahore' }, productSnapshot: { name: 'Basmati', variety: 'Super Kernel', category: 'rice', listedQuantity: 1200, unit: 'kg' },
  quotes: [{ version: 1, status: 'SUPERSEDED', total: 3000 }, { version: 2, status: 'APPROVED', total: 2400 }],
  parties: { seller: { name: 'Ali Farms', profileId: 's1' }, laboratory: { name: 'Demo Lab', profileId: 'lab1' }, transporter: { name: 'Fast Movers', profileId: 't1', preferred: true } },
};
const show = (over = {}) => render(<MemoryRouter><TestRequestDetails t={adaptTestingRequest({ ...raw, ...over })} /></MemoryRouter>);
beforeEach(() => vi.clearAllMocks());

describe('buyer test request details', () => {
  it('links each party to their profile and shows dates, quotation and report', () => {
    show();
    expect(screen.getByRole('link', { name: 'Ali Farms' })).toHaveAttribute('href', '/seller/s1');
    expect(screen.getByRole('link', { name: 'Demo Lab' })).toHaveAttribute('href', '/lab/lab1');
    expect(screen.getByRole('link', { name: 'Fast Movers' })).toHaveAttribute('href', '/transporter/t1');
    expect(screen.getByText(/preferred, not booked/)).toBeInTheDocument();
    expect(screen.getByText('Requested on').nextSibling).toHaveTextContent(/2026/);
    expect(screen.getByText('Expected test date').nextSibling).toHaveTextContent(/20 Dec|Dec 20/);
    expect(screen.getByText('Quotation').nextSibling).toHaveTextContent('Version 2 · ₨2,400 · approved');
    expect(screen.getByText('Report').nextSibling).toHaveTextContent('Not available yet');
  });
  it('shows a plain name, never a broken link, when there is no public profile', () => {
    show({ parties: { seller: { name: 'Sara', profileId: null }, laboratory: { name: 'Demo Lab', profileId: null }, transporter: null } });
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('Sara')).toBeInTheDocument(); expect(screen.getByText('Not chosen yet')).toBeInTheDocument();
  });
  it('leaves the transporter out for self pick-up and says when no seller is linked', () => {
    show({ sampleMethod: 'SELF', scheduledDate: null, parties: { ...raw.parties, seller: null, transporter: null } });
    expect(screen.queryByText('Transporter')).toBeNull();
    expect(screen.getByText('Not linked to a seller')).toBeInTheDocument(); expect(screen.getByText('Not set')).toBeInTheDocument();
  });
  it('works with a response that has no parties yet', () => {
    show({ parties: undefined, sellerId: 's1' });
    expect(screen.getByText('Seller', { selector: 'span' })).toBeInTheDocument(); expect(screen.queryByRole('link')).toBeNull();
  });
  it('words quotation and report states', () => {
    const t = (o) => adaptTestingRequest({ ...raw, quotes: [], ...o });
    expect(quotationText(t({ status: 'AWAITING_SELLER' }))).toMatch(/once the seller confirms/);
    expect(quotationText(t({ status: 'REQUESTED' }))).toBe('Not received yet');
    expect(quotationText(t({ status: 'CANCELLED' }))).toBe('None');
    expect(quotationText(t({ status: 'QUOTE_EXPIRED', quotes: [{ version: 1, status: 'EXPIRED', total: 10 }] }))).toMatch(/expired \(not active\)/);
    expect(reportText(t({ status: 'COMPLETED' }))).toBe('Final report available');
    expect(reportText(t({ status: 'COMPLETED', reports: [{ version: 3 }] }))).toMatch(/version 3/);
    expect(reportText(t({ status: 'IN_PROGRESS', reportFileKey: 'k' }))).toBe('Not available yet');
  });
  it('shows product details, and no internal id when no listing is linked', () => {
    expect(adaptTestingRequest(raw)).toMatchObject({ product: 'Basmati', productInfo: 'Super Kernel · rice · 1,200 kg' });
    expect(adaptTestingRequest({ ...raw, productSnapshot: null, productId: 'uuid-9' }).product).toBe('No listing linked');
  });
  it('the approved message follows who arranges the sample', () => {
    const quotes = [{ version: 1, status: 'APPROVED', total: 2400, lines: [], otherCharges: 0 }];
    const { rerender } = render(<BuyerQuoteActions request={adaptTestingRequest({ ...raw, quotes })} />);
    expect(screen.getByText(/get the sample to the laboratory/)).toBeInTheDocument();
    rerender(<BuyerQuoteActions request={adaptTestingRequest({ ...raw, quotes, sampleArrangedBy: 'LAB' })} />);
    expect(screen.getByText(/laboratory will arrange sample collection/)).toBeInTheDocument();
  });
});

describe('ProviderProfilePage', () => {
  const page = (path) => render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/lab/:id" element={<ProviderProfilePage kind="lab" />} /><Route path="/transporter/:id" element={<ProviderProfilePage kind="transporter" />} /></Routes></MemoryRouter>);
  it('shows a laboratory', async () => {
    api.apiGetAgencyProfile.mockResolvedValue({ userId: 'lab1', name: 'Demo Lab', city: 'Lahore', province: 'Punjab', services: ['Moisture'], accreditations: [], coverageAreas: [], basePrice: '1000', turnaroundHours: 48, isVerified: true, createdAt: '2026-01-01' });
    page('/lab/lab1');
    expect(await screen.findByRole('heading', { name: 'Demo Lab' })).toBeInTheDocument();
    expect(api.apiGetAgencyProfile).toHaveBeenCalledWith('lab1');
    expect(screen.getByText('Moisture')).toBeInTheDocument(); expect(screen.getByText('No reviews yet')).toBeInTheDocument();
  });
  it('shows a transporter', async () => {
    api.apiGetTransporterProfile.mockResolvedValue({ userId: 't1', companyName: 'Fast Movers', vehicleTypes: ['SMALL_TRUCK'], coverageProvinces: ['Punjab'], pricePerKm: '10', maxCapacityTons: 5, createdAt: '2026-01-01' });
    page('/transporter/t1');
    expect(await screen.findByRole('heading', { name: 'Fast Movers' })).toBeInTheDocument(); expect(screen.getByText('Small Truck')).toBeInTheDocument();
  });
  it('explains a missing profile, and offers a retry only for other failures', async () => {
    api.apiGetAgencyProfile.mockRejectedValue(Object.assign(new Error('x'), { status: 404 }));
    const { unmount } = page('/lab/gone');
    expect(await screen.findByText('Profile not available')).toBeInTheDocument(); expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument(); unmount();
    api.apiGetAgencyProfile.mockRejectedValueOnce(new Error('down')).mockResolvedValue({ name: 'Demo Lab', basePrice: 1, turnaroundHours: 1, createdAt: '2026-01-01' });
    page('/lab/lab1');
    await userEvent.setup().click(await screen.findByRole('button', { name: /retry|try again/i }));
    expect(await screen.findByRole('heading', { name: 'Demo Lab' })).toBeInTheDocument();
  });
});

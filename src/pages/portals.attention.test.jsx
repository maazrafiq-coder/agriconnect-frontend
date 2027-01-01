import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { stubApi } from '../test/stubApi';

const auth = vi.hoisted(() => ({ user: { id: 'u1', role: 'testing_agency', name: 'Lab' }, logout: vi.fn(), openLogin: vi.fn(), openRegister: vi.fn() }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));

const lab = {
  agency: { id: 'a1', name: 'Punjab Rice Lab', city: 'Lahore', province: 'Punjab', isVerified: true, rating: 0, reviewCount: 0 },
  stats: { totalRequests: 3, pendingRequests: 2, completedRequests: 1 },
  recentRequests: [
    { id: 'r1', status: 'REQUESTED', requestNumber: 'TST-2026-000001', servicesRequested: ['Purity Analysis'], fee: 5000, requester: { profile: { fullName: 'Karim Foods', city: 'Lahore' } } },
    { id: 'r2', status: 'IN_PROGRESS', requestNumber: 'TST-2026-000002', servicesRequested: ['Aflatoxin'], fee: 7000, requester: { profile: { fullName: 'Bilal' } } },
    { id: 'r3', status: 'COMPLETED', requestNumber: 'TST-2026-000003', servicesRequested: ['Full Panel'], fee: 9000, requester: { profile: { fullName: 'Ali' } } },
  ],
};
const fleet = { provider: { id: 'p1', companyName: 'Ravi Movers', coverageProvinces: ['Punjab'], isVerified: true }, stats: { totalRequests: 2, pendingRequests: 2, deliveredRequests: 0 } };
const shipments = [{ id: 't1', status: 'BOOKED', pickupCity: 'Okara', deliveryCity: 'Karachi' }, { id: 't2', status: 'BOOKED', pickupCity: 'Multan', deliveryCity: 'Lahore' }];
vi.mock('../lib/api', async (orig) => stubApi(await orig(), { apiGetMyAgency: vi.fn(() => Promise.resolve(lab)), apiGetMyProvider: vi.fn(() => Promise.resolve(fleet)), apiGetMyTransportRequests: vi.fn(() => Promise.resolve(shipments)) }));
import TestingAgencyDashboard from './TestingAgencyDashboard';
import TransportProviderDashboard from './TransportProviderDashboard';
import { AdminOverviewSection } from '../components/admin/AdminOverviewSection';

describe('Action required in the operational portals', () => {
  it('lab: lists new and in-progress requests, but not completed ones', async () => {
    render(<MemoryRouter><TestingAgencyDashboard /></MemoryRouter>);
    const panel = await screen.findByRole('region', { name: 'Action required' });
    expect(within(panel).getByText(/New test request TST-2026-000001 from Karim Foods/)).toBeInTheDocument();
    expect(within(panel).getByText(/In Progress: Aflatoxin \(TST-2026-000002\)/)).toBeInTheDocument();
    expect(within(panel).queryByText(/TST-2026-000003/)).toBeNull();
  });

  it('admin: summarises KYC, listings and disputes waiting for a decision', () => {
    render(<AdminOverviewSection
      setSection={vi.fn()} setKycFilter={vi.fn()} users={[]} summary={{ pendingUsers: [] }} orders={[{ id: 'o1', status: 'DISPUTED' }]} loading={false}
      setListingDetail={vi.fn()} setDisputeModal={vi.fn()} pendingKyc={3} pendingListings={[{ id: 'l1', type: 'product', name: 'Rice', label: 'Listing' }]} disputedOrders={1}
      statCards={[]} />);
    const panel = screen.getByRole('region', { name: 'Action required' });
    expect(within(panel).getByText('3 accounts waiting for KYC review')).toBeInTheDocument();
    expect(within(panel).getByText('1 listing waiting for approval')).toBeInTheDocument();
    expect(within(panel).getByText('1 disputed order needs a decision')).toBeInTheDocument();
  });

  it('admin: lists service work that AgriConnect must decide, and opens the right section', () => {
    const setSection = vi.fn();
    render(<AdminOverviewSection
      services={{ waiting: { institutions: 2, qualityCases: 1, complaints: 0 }, running: { activeLoans: 4, liveAuctions: 3 } }}
      setSection={setSection} setKycFilter={vi.fn()} users={[]} summary={{ pendingUsers: [] }} orders={[]} loading={false}
      setListingDetail={vi.fn()} setDisputeModal={vi.fn()} pendingKyc={0} pendingListings={[]} disputedOrders={0} statCards={[]} />);
    const panel = screen.getByRole('region', { name: 'Action required' });
    expect(within(panel).getByText('2 banks or insurance companies are waiting for approval')).toBeInTheDocument();
    expect(within(panel).queryByText(/complaint/)).toBeNull();
    const row = within(panel).getByText('1 auction quality case needs a decision');
    expect(row).toBeInTheDocument();
    fireEvent.click(within(panel).getAllByRole('button', { name: /Open/ })[1]);
    expect(setSection).toHaveBeenCalledWith('auctions');
    expect(within(screen.getByRole('region', { name: 'Services' })).getByText('Active loans')).toBeInTheDocument();
  });
});

describe('Transporter notification links', () => {
  const open = (url) => render(<MemoryRouter initialEntries={[url]}><TransportProviderDashboard /></MemoryRouter>);
  const scrolled = vi.fn();
  it.each(['/transport-portal?tab=shipments&type=transport&id=t2', '/transport-portal?type=transport&id=t2'])('brings the shipment into view: %s', async (url) => {
    scrolled.mockClear();
    Element.prototype.scrollIntoView = function () { scrolled(this.getAttribute('data-focus-id')); };
    open(url);
    await vi.waitFor(() => expect(scrolled).toHaveBeenCalledWith('t2'));
    expect(screen.queryByText(/no longer available/)).toBeNull();
  });
  it('says so when the shipment is not theirs', async () => {
    open('/transport-portal?tab=shipments&type=transport&id=other');
    expect(await screen.findByText(/no longer available/)).toBeInTheDocument();
  });
});

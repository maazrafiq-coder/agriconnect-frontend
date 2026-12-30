import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({ apiGetTransporters: vi.fn(), apiGetWarehouses: vi.fn(), apiCreateTransportRequest: vi.fn(), apiBookTransport: vi.fn() }));
vi.mock('../../lib/api', async (orig) => ({ ...(await orig()), ...api }));
import SampleTransport from './SampleTransport';
import SampleArrangement from './SampleArrangement';
import TransportRequestCard from '../TransportRequestCard';
import { adaptTransportRequest } from '../../lib/adapters';
import { resolveNotificationTarget } from '../../lib/deeplink';

const test = { id: 't1', ref: 'TST-2026-000001', product: 'Basmati', status: 'assigned', by: 'REQUESTER', method: 'TRANSPORT', transport: null, preferredId: 'u2', pickup: 'Godown 4, Lahore', deliverTo: '12 Estate, Multan Road', labCity: 'Lahore', scheduledAt: null };
const show = (over = {}, props = {}) => { const fn = { onChanged: vi.fn(), onOpen: vi.fn() }; render(<SampleTransport test={{ ...test, ...over }} viewer="REQUESTER" {...fn} {...props} />); return { u: userEvent.setup(), ...fn }; };
const truck = (n) => ({ id: `p${n}`, userId: `u${n}`, companyName: `Mover ${n}`, vehicleTypes: ['PICKUP'], coverageProvinces: [], pricePerKm: 10, maxCapacityTons: 2 });

beforeEach(() => {
  vi.clearAllMocks();
  api.apiGetTransporters.mockResolvedValue([truck(1), truck(2)]);
  api.apiCreateTransportRequest.mockResolvedValue({ id: 'r1', requestNumber: 'TRQ-1' });
  api.apiBookTransport.mockResolvedValue({ id: 'r1' });
});

describe('SampleTransport', () => {
  it('shows nothing before approval, for self pick-up, or to the party not responsible', () => {
    for (const [over, props] of [[{ status: 'quoted' }], [{ method: 'SELF' }], [{ by: 'LAB' }], [{}, { viewer: 'LAB' }], [{ status: 'sample_collected' }]]) {
      const { container, unmount } = render(<SampleTransport test={{ ...test, ...over }} viewer="REQUESTER" onOpen={() => {}} {...props} />);
      expect(container).toBeEmptyDOMElement(); unmount();
    }
  });

  it('lists the preferred transporter first, prefills the form, and sends only after the review is confirmed', async () => {
    const { u, onChanged } = show();
    await u.click(screen.getByRole('button', { name: 'Request sample transport' }));
    const options = await screen.findAllByTestId('logistics-option');
    expect(options[0]).toHaveTextContent('Mover 2 · Preferred');
    await u.click(within(options[0]).getByRole('button'));
    expect(screen.getByLabelText('PICKUP LOCATION')).toHaveValue('Godown 4, Lahore');
    expect(screen.getByLabelText('PICKUP CITY')).toHaveValue('Lahore');
    expect(screen.getByLabelText('DELIVERY CITY')).toHaveValue('Lahore');
    await u.click(screen.getByRole('button', { name: /Review/ }));
    expect(api.apiCreateTransportRequest).not.toHaveBeenCalled();
    await u.click(screen.getByRole('button', { name: 'Send quote request' }));
    expect(api.apiCreateTransportRequest.mock.calls[0][0]).toMatchObject({ testingRequestId: 't1', providerId: 'u2', pickupCity: 'Lahore', deliveryLocation: '12 Estate, Multan Road', deliveryCity: 'Lahore', orderId: undefined });
    await u.click(await screen.findByRole('button', { name: 'Done' }));
    expect(onChanged).toHaveBeenCalled();
  });

  it('asks for a city it cannot work out', async () => {
    const { u } = show({ pickup: 'Godown 4' });
    await u.click(screen.getByRole('button', { name: 'Request sample transport' }));
    await u.click((await screen.findAllByRole('button', { name: /Select Mover/ }))[0]);
    await u.click(screen.getByRole('button', { name: /Review/ }));
    expect(screen.getByRole('alert')).toHaveTextContent(/pickup and delivery cities/);
  });

  it('after a decline, sends the same request to another transporter once confirmed', async () => {
    const { u } = show({ transport: { id: 'r1', status: 'NEEDS_TRANSPORTER' } });
    await u.click(screen.getByRole('button', { name: 'Choose another transporter' }));
    await u.click(await screen.findByRole('button', { name: 'Select Mover 1' }));
    expect(api.apiBookTransport).not.toHaveBeenCalled();
    await u.click(screen.getByRole('button', { name: 'Send quote request' }));
    expect(api.apiBookTransport).toHaveBeenCalledWith({ requestId: 'r1', providerId: 'u1' });
    expect(api.apiCreateTransportRequest).not.toHaveBeenCalled();
  });

  it('an active booking opens in Transport, cannot be duplicated, and is flagged when the test is cancelled', async () => {
    const { u, onOpen } = show({ status: 'CANCELLED', transport: { id: 'r1', status: 'BOOKED' } });
    expect(screen.queryByRole('button', { name: /Request sample transport/ })).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent(/still open/);
    await u.click(screen.getByRole('button', { name: 'View transport' }));
    expect(onOpen).toHaveBeenCalledWith('r1');
  });
});

describe('sample transport elsewhere', () => {
  it('the summary shows progress and a tracking link only once booked', () => {
    const { rerender } = render(<SampleArrangement by="LAB" method="TRANSPORT" transporter="Old choice" transport={{ id: 'r1', requestNumber: 'TRQ-1', status: 'ARRANGING', transporter: 'Mover 1' }} />);
    expect(screen.getByTestId('sample-transport')).toHaveTextContent('Transport: Requested, not booked yet · Mover 1 · TRQ-1');
    expect(screen.queryByRole('link')).toBeNull(); expect(screen.queryByText(/Old choice/)).toBeNull();
    rerender(<SampleArrangement by="LAB" method="TRANSPORT" transport={{ id: 'r1', status: 'BOOKED', transporter: 'Mover 1' }} />);
    expect(screen.getByRole('link', { name: 'Track' })).toHaveAttribute('href', '/track/r1');
    rerender(<SampleArrangement by="LAB" method="TRANSPORT" transport={{ status: 'BOOKED', transporter: 'Mover 1' }} />); // seller: no reference or link
    expect(screen.queryByRole('link')).toBeNull();
  });
  it('the transporter sees which test and laboratory the sample is for', () => {
    render(<TransportRequestCard role="PROVIDER" r={adaptTransportRequest({ id: 'r1', status: 'REQUESTED', pickupCity: 'Lahore', deliveryCity: 'Lahore', sampleTest: { requestNumber: 'TST-1', product: 'Basmati', laboratory: 'Demo Lab' } })} />);
    expect(screen.getByTestId('sample-test')).toHaveTextContent('Laboratory sample TST-1 · Basmati · for Demo Lab');
  });
  it('transport notifications open the lab portal for a laboratory and stay on the buyer page for buyers', () => {
    const n = { data: { route: '/buyer', tab: 'transport', entityType: 'transport', entityId: 'r1' } };
    expect(resolveNotificationTarget(n, { role: 'testing_agency' })).toBe('/testing-portal?tab=transport&type=transport&id=r1');
    expect(resolveNotificationTarget(n, { role: 'buyer' })).toBe('/buyer?tab=transport&type=transport&id=r1');
  });
});

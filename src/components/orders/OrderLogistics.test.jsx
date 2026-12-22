import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({
  apiAcceptOrder: vi.fn(), apiDeclineOrder: vi.fn(), apiUpdateOrderStatus: vi.fn(),
  apiGetWarehouses: vi.fn(), apiGetTransporters: vi.fn(), apiBookStorage: vi.fn(), apiCreateTransportRequest: vi.fn(), apiGetOrderActivity: vi.fn().mockResolvedValue({ events: [] }),
}));
vi.mock('../../lib/api', () => api);
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ openLogin: vi.fn() }) }));
import OrderActions from '../OrderActions';
import OrderDetail from './OrderDetail';
import { adaptOrder } from '../../lib/adapters';
import {
  logisticsActionKeys, orderQuantityTons, matchCommodity, bookingPrefill, transportPrefill, warehouseLocation,
} from '../../lib/orderLogistics';

const raw = (status = 'CONFIRMED', extra = {}) => ({
  id: 'order-1', orderNumber: 'ORD-2026-000007', status, totalAmount: 500000, quantity: 5000, paymentStatus: 'UNPAID', createdAt: '2026-12-19T09:00:00.000Z',
  offer: { product: { name: 'Basmati 1121', unit: 'kg', category: 'Rice' } },
  seller: { profile: { fullName: 'Seller Co', city: 'Sheikhupura' } }, buyer: { profile: { fullName: 'Buyer Co', city: 'Karachi' } }, ...extra,
});
const wh = { id: 'w1', name: 'Allied Store', city: 'Lahore', province: 'Punjab', address: '12 Canal Rd', available: 900, pricePerTon: 1200, minDuration: 30, commodities: ['Rice', 'Wheat'], ratesByCommodity: {}, insuranceAvailable: false };
const rawWh = { id: 'w1', name: 'Allied Store', city: 'Lahore', province: 'Punjab', address: '12 Canal Rd', totalCapacityTons: 1000, availableCapacityTons: 900, pricePerTonMonth: 1200, minDurationDays: 30, commoditiesAccepted: ['Rice', 'Wheat'] };
const rawTr = { id: 't1', userId: 'tu1', companyName: 'Swift Haulage', vehicleTypes: ['TRUCK'], coverageProvinces: ['Punjab'], pricePerKm: 90, maxCapacityTons: 20 };
beforeEach(() => { vi.clearAllMocks(); api.apiGetWarehouses.mockResolvedValue([rawWh]); api.apiGetTransporters.mockResolvedValue([rawTr]); });

describe('order logistics helpers', () => {
  it('offers requests only on accepted, open orders, and never twice', () => {
    expect(logisticsActionKeys(adaptOrder(raw('CONFIRMED')))).toEqual(['warehouse', 'transport']);
    expect(logisticsActionKeys(adaptOrder(raw('IN_TRANSIT')))).toEqual(['warehouse', 'transport']);
    for (const st of ['PENDING', 'CANCELLED', 'DISPUTED', 'DELIVERED', 'COMPLETED']) expect(logisticsActionKeys(adaptOrder(raw(st)))).toEqual([]);
    expect(logisticsActionKeys(adaptOrder(raw('CONFIRMED', { transportRequest: { id: 't' } })))).toEqual(['warehouse']);
    expect(logisticsActionKeys(adaptOrder(raw('CONFIRMED', { storageBookings: [{ id: 'b' }] })))).toEqual(['transport']);
  });
  it('converts only tons and kg to tons', () => {
    expect(orderQuantityTons({ qtyNum: 5000, unit: 'Kg' })).toBe('5');
    expect(orderQuantityTons({ qtyNum: 12.5, unit: 'Tons' })).toBe('12.5');
    expect(orderQuantityTons({ qtyNum: 100, unit: 'Maunds' })).toBe('');
    expect(orderQuantityTons({ qtyNum: 0, unit: 'kg' })).toBe('');
  });
  it('matches the warehouse commodity by category or product name', () => {
    const o = adaptOrder(raw());
    expect(matchCommodity(['Wheat', 'Rice'], o)).toBe('Rice');
    expect(matchCommodity(['Wheat'], o)).toBe('');
  });
  it('prefills the booking and transport forms', () => {
    const o = adaptOrder(raw());
    expect(bookingPrefill(o, wh)).toMatchObject({ commodity: 'Rice', variety: 'Basmati 1121', qty: '5', duration: '30', notes: 'For order ORD-2026-000007' });
    expect(transportPrefill(o)).toMatchObject({ pickup: 'Sheikhupura', delivery: 'Karachi', commodity: 'Basmati 1121', weight: '5' });
    expect(transportPrefill(o, { warehouse: wh, deliverTo: 'warehouse' }).delivery).toBe('Lahore, Allied Store - 12 Canal Rd');
    expect(warehouseLocation(wh).split(',')[0]).toBe('Lahore');
  });
});

describe('request buttons on an order', () => {
  it('both parties see them on an accepted order; none while awaiting acceptance', () => {
    const { unmount } = render(<OrderActions order={adaptOrder(raw('CONFIRMED'))} role="buyer" layout="stack" />);
    expect(screen.getByRole('button', { name: 'Request warehouse' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Request transport' })).toBeInTheDocument();
    unmount();
    render(<OrderActions order={adaptOrder(raw('PENDING'))} role="buyer" layout="stack" />);
    expect(screen.queryByRole('button', { name: /request/i })).toBeNull();
  });
});

describe('request a warehouse from an order', () => {
  it('lists warehouses, prefills the form from the order, and sends the order id', async () => {
    api.apiBookStorage.mockResolvedValue({ booking: { bookingReference: 'WHB-2026-000009' } });
    const onChanged = vi.fn();
    render(<OrderActions order={adaptOrder(raw('CONFIRMED'))} role="buyer" layout="stack" onChanged={onChanged} />);
    await userEvent.click(screen.getByRole('button', { name: 'Request warehouse' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Select Allied Store' }));
    // prefilled, editable
    expect(screen.getByLabelText(/quantity/i)).toHaveValue(5);
    expect(screen.getByLabelText(/variety/i)).toHaveValue('Basmati 1121');
    expect(screen.getByLabelText(/duration/i)).toHaveValue(30);
    await userEvent.click(screen.getByRole('button', { name: /review booking/i }));
    expect(screen.getByText('ORD-2026-000007')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /send booking request/i }));
    await waitFor(() => expect(api.apiBookStorage).toHaveBeenCalledTimes(1));
    expect(api.apiBookStorage.mock.calls[0][0]).toMatchObject({ warehouseId: 'w1', orderId: 'order-1', commodity: 'Rice', quantityTons: 5 });
    expect(await screen.findByText('WHB-2026-000009')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onChanged).toHaveBeenCalled();
  });

  it('shows a load failure instead of an empty list', async () => {
    api.apiGetWarehouses.mockRejectedValue(new Error('Network down'));
    render(<OrderActions order={adaptOrder(raw('CONFIRMED'))} role="seller" layout="stack" />);
    await userEvent.click(screen.getByRole('button', { name: 'Request warehouse' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Network down');
  });
});

describe('request transport from an order', () => {
  it('prefills from the order and sends the order id', async () => {
    api.apiCreateTransportRequest.mockResolvedValue({ id: 'tr1', requestNumber: 'TRQ-2026-000004' });
    render(<OrderActions order={adaptOrder(raw('CONFIRMED'))} role="buyer" layout="stack" />);
    await userEvent.click(screen.getByRole('button', { name: 'Request transport' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Select Swift Haulage' }));
    expect(screen.getByLabelText(/pickup location/i)).toHaveValue('Sheikhupura');
    expect(screen.getByLabelText(/delivery location/i)).toHaveValue('Karachi');
    expect(screen.getByLabelText(/weight/i)).toHaveValue(5);
    expect(screen.getByLabelText(/^commodity/i)).toHaveValue('Basmati 1121');
    await userEvent.click(screen.getByRole('button', { name: /review/i }));
    await userEvent.click(await screen.findByRole('button', { name: /send quote request/i }));
    await waitFor(() => expect(api.apiCreateTransportRequest).toHaveBeenCalledTimes(1));
    expect(api.apiCreateTransportRequest.mock.calls[0][0]).toMatchObject({ orderId: 'order-1', pickupCity: 'Sheikhupura', deliveryCity: 'Karachi', cargoWeightTons: 5 });
  });

  it('offers the order\'s warehouse as the delivery location', async () => {
    const booking = { id: 'b1', bookingReference: 'WHB-2026-000009', status: 'REQUESTED', warehouse: { name: 'Allied Store', city: 'Lahore', address: '12 Canal Rd' } };
    render(<OrderActions order={adaptOrder(raw('CONFIRMED', { storageBookings: [booking] }))} role="seller" layout="stack" />);
    await userEvent.click(screen.getByRole('button', { name: 'Request transport' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Select Swift Haulage' }));
    await userEvent.click(screen.getByLabelText(/Deliver to Allied Store/));
    expect(screen.getByLabelText(/delivery location/i)).toHaveValue('Lahore, Allied Store - 12 Canal Rd');
    await userEvent.click(screen.getByLabelText(/Deliver to the buyer/));
    expect(screen.getByLabelText(/delivery location/i)).toHaveValue('Karachi');
  });
});

describe('order details', () => {
  it('shows the linked booking and transport request', () => {
    const o = adaptOrder(raw('CONFIRMED', {
      storageBookings: [{ id: 'b1', bookingReference: 'WHB-2026-000009', status: 'ACCEPTED', warehouse: { name: 'Allied Store', city: 'Lahore' } }],
      transportRequest: { id: 't1', requestNumber: 'TRQ-2026-000004', status: 'REQUESTED' },
    }));
    render(<OrderDetail order={o} role="buyer" invoices={[]} />);
    const box = screen.getByTestId('order-logistics');
    expect(box).toHaveTextContent('Allied Store');
    expect(box).toHaveTextContent('WHB-2026-000009');
    expect(box).toHaveTextContent('Accepted - deliver the goods');
    expect(box).toHaveTextContent('TRQ-2026-000004');
  });
  it('says nothing is requested yet', () => {
    render(<OrderDetail order={adaptOrder(raw('CONFIRMED'))} role="buyer" invoices={[]} />);
    expect(screen.getByText(/Nothing requested yet/)).toBeInTheDocument();
  });
});

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { stubApi } from '../test/stubApi';

const auth = vi.hoisted(() => ({ user: null, logout: vi.fn(), openLogin: vi.fn(), openRegister: vi.fn() }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../lib/api', async (orig) => stubApi(await orig()));
import * as api from '../lib/api';
import AuctionsPage from './AuctionsPage';
import AuctionPage from './AuctionPage';
import MyAuctionsTab from '../components/auctions/MyAuctionsTab';
import LabCertificatesTab from '../components/auctions/LabCertificatesTab';
import BankDepositsTab from '../components/auctions/BankDepositsTab';
import AuctionReleases from '../components/auctions/AuctionReleases';
import QualityCaseModal from '../components/auctions/QualityCaseModal';
import AdminAuctions from '../components/admin/AdminAuctions';
import { resolveNotificationTarget } from '../lib/deeplink';
import { timeLeft } from '../lib/auctions';
import { adaptOrder } from '../lib/adapters';
import OrderActions from '../components/OrderActions';
import OrderDetail from '../components/orders/OrderDetail';

const soon = (min) => new Date(Date.now() + min * 60000).toISOString();
const live = (o = {}) => ({ id: 'a1', version: 5, status: 'LIVE', startsAt: soon(-10), closesAt: soon(30), serverTime: new Date().toISOString(), extensionCount: 0, bestPrice: 105000, bestBidder: 2, nextPrice: 106000, bids: 3, bidders: 2, participants: 4, uncoveredQuantity: 0, reserveMet: false, leaders: [{ bidder: 2, price: 105000, quantity: 10 }], recent: [{ seq: 3, bidder: 2, price: 105000, quantity: 10, at: soon(-1), voided: false }], ...o });
const me = (o = {}) => ({ isCreator: false, eligible: true, suspended: null, joined: true, bidder: 1, blocked: null, bid: null, depositRequired: 0, deposits: [], awards: [], ...o });
const certificate = { id: 'c1', certificateNumber: 'LQC-1', labName: 'Good Lab', labAccreditations: ['ISO 17025'], variety: 'Super Basmati', certifiedTons: 10, sampledAt: '2027-01-01', validUntil: '2027-02-01', status: 'VALID', results: [{ metricId: 'm1', name: 'Moisture', unit: '%', value: '12' }] };
const auction = (o = {}) => ({ id: 'a1', auctionNumber: 'AUC-1', type: 'SELLER', status: 'LIVE', title: 'Super Basmati lot', cropId: 'rice', cropName: 'Rice', variety: 'Super Basmati', unit: 'Tons', quantity: 10, openingPrice: 100000, increment: 1000, allowPartial: false, startsAt: soon(-10), closesAt: soon(30), deliveryBy: '2027-03-01', transportBy: 'BUYER', paymentTermsText: '100% advance', limitPrice: null, extensionWindowSec: 300, extensionSec: 300, maxExtensions: 10,
  tolerances: [{ metricId: 'm1', name: 'Moisture', unit: '%', direction: 'HIGHER', limit: 0.5 }], inspectionDays: 3, participantDeposit: null, rules: { publishedRules: 'A bid is binding.' }, certificate, live: live(o.liveState), events: [], me: me(), ...o });

let sources;
class FakeSource { constructor(url) { this.url = url; this.on = {}; sources.push(this); } addEventListener(t, f) { this.on[t] = f; } close() { this.closed = true; } send(s) { act(() => this.on.state({ data: JSON.stringify(s) })); } fail() { act(() => this.on.error({})); } }
beforeEach(() => { vi.clearAllMocks(); sources = []; vi.stubGlobal('EventSource', FakeSource); auth.user = { id: 'u1', role: 'buyer' }; });
afterEach(() => { vi.unstubAllGlobals(); });
const page = (a = auction()) => { api.apiGetAuction.mockResolvedValue(a); return render(<MemoryRouter initialEntries={['/auctions/a1']}><Routes><Route path="/auctions/:id" element={<AuctionPage />} /></Routes></MemoryRouter>); };
const wrap = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('auction list', () => {
  it('says so while the service is off', async () => {
    api.apiGetAuctions.mockResolvedValue({ enabled: false, data: [], meta: {} });
    wrap(<AuctionsPage />);
    expect(await screen.findByText('Auctions are not open yet')).toBeInTheDocument();
  });
  it('shows live auctions and asks the server for another phase', async () => {
    const user = userEvent.setup();
    api.apiGetAuctions.mockResolvedValue({ enabled: true, data: [{ ...auction(), bestPrice: 105000, bidders: 2 }], meta: { totalPages: 1 } });
    wrap(<AuctionsPage />);
    expect(await screen.findByText('₨105,000 per Tons')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Finished' }));
    await waitFor(() => expect(api.apiGetAuctions).toHaveBeenLastCalledWith(expect.objectContaining({ phase: 'FINISHED' })));
  });
});

describe('live auction', () => {
  it('a guest can watch but is asked to log in; the reserve price is only "not met"', async () => {
    auth.user = null;
    const user = userEvent.setup();
    page(auction({ me: null }));
    expect(await screen.findByText('Not met yet')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Your price/)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(auth.openLogin).toHaveBeenCalled();
  });
  it('shows bids as they arrive, ignores older news, and tells a bidder they were outbid', async () => {
    page(auction({ me: me({ bidder: 2, bid: { id: 'b1', price: 105000, quantity: 10 } }) }));
    expect(await screen.findByText('You are winning')).toBeInTheDocument();
    sources[0].send(live({ version: 6, bestPrice: 110000, bestBidder: 3, nextPrice: 111000, leaders: [{ bidder: 3, price: 110000, quantity: 10 }] }));
    expect(screen.getByText('You have been outbid')).toBeInTheDocument();
    expect(screen.getAllByText('₨110,000').length).toBeGreaterThan(0);
    sources[0].send(live({ version: 4, bestPrice: 1, bestBidder: 1 }));
    expect(screen.queryByText('₨1')).toBeNull();
    expect(screen.getByText(/Live updates on/)).toBeInTheDocument();
  });
  it('keeps updating by asking when the live connection fails', async () => {
    api.apiGetAuctionLive.mockResolvedValue(live({ version: 9, bestPrice: 120000 }));
    page();
    await screen.findByText(/Connecting/);
    sources[0].fail();
    expect(await screen.findByText(/Updating every 5 seconds/)).toBeInTheDocument();
    expect(screen.getByText('₨120,000')).toBeInTheDocument();
  });
  it('requires accepting the rules before joining', async () => {
    const user = userEvent.setup();
    api.apiJoinAuction.mockResolvedValue(auction());
    page(auction({ me: me({ joined: false, bidder: null }) }));
    await user.click(await screen.findByRole('button', { name: 'Take part' }));
    const accept = screen.getByRole('button', { name: 'Accept and take part' });
    expect(accept).toBeDisabled();
    await user.click(screen.getByLabelText(/every bid is binding/));
    await user.click(accept);
    expect(await screen.findByLabelText(/Your price per Tons/)).toBeInTheDocument();
  });
  it('checks the price, asks for confirmation, and keeps the same key when a failed bid is repeated', async () => {
    const user = userEvent.setup();
    page();
    const price = await screen.findByLabelText(/Your price per Tons/);
    await user.type(price, '105500');
    await user.click(screen.getByRole('button', { name: 'Review bid' }));
    expect(screen.getByRole('alert')).toHaveTextContent('at least ₨106,000');
    await user.clear(price); await user.type(price, '107000');
    await user.click(screen.getByRole('button', { name: 'Review bid' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('₨1,070,000')).toBeInTheDocument();
    expect(api.apiPlaceBid).not.toHaveBeenCalled();
    api.apiPlaceBid.mockRejectedValueOnce(new Error('Your bid must be at least 108000.')).mockResolvedValue({ bid: {}, auction: auction({ me: me({ bid: { id: 'b9', price: 107000, quantity: 10 } }) }) });
    await user.click(within(dialog).getByRole('button', { name: 'Place bid' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('at least 108000');
    await user.click(within(dialog).getByRole('button', { name: 'Place bid' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const [first, second] = api.apiPlaceBid.mock.calls;
    expect(first.slice(0, 2)).toEqual(['a1', { price: 107000, quantity: 10 }]);
    expect(first[2]).toBeTruthy(); expect(second[2]).toBe(first[2]);
  });
  it('no bidding for the owner, a barred person, the wrong account type or before the deposit is confirmed', async () => {
    const states = [[me({ isCreator: true }), /This is your auction/], [me({ suspended: 'Did not pay' }), /Did not pay/], [me({ eligible: false }), /cannot bid/], [me({ depositRequired: 5000, deposits: [{ id: 'd', status: 'REPORTED', depositNumber: 'DEP-1', reference: 'x' }] }), /once the bank confirms/]];
    for (const [m, text] of states) {
      const { unmount } = page(auction({ me: m }));
      expect(await screen.findByText(text)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Review bid' })).toBeNull();
      unmount();
    }
    expect(sources.every((s) => s.closed)).toBe(true);
  });
  it('reads the page again when the auction closes', async () => {
    page();
    await screen.findByText(/Closes in/);
    api.apiGetAuction.mockResolvedValue(auction({ status: 'AWARDED', liveState: { version: 7, status: 'AWARDED' }, me: me({ awards: [{ id: 'w1', awardNumber: 'AWD-1', status: 'CONFIRMED', quantity: 10, price: 105000, amount: 1050000 }] }) }));
    sources[0].send(live({ version: 7, status: 'AWARDED' }));
    expect(await screen.findByText('You won')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Review bid' })).toBeNull();
  });
  it('procurement: the buyer cannot choose more than needed, then accepts with a reason', async () => {
    const user = userEvent.setup();
    const offer = (id, bidder, quantity) => ({ id, bidder, price: 120000, quantity, amount: 120000 * quantity, acceptsPartial: false, certificate, from: { city: 'Lahore' }, problem: null });
    api.apiGetAuctionOffers.mockResolvedValue([offer('o1', 1, 6), offer('o2', 2, 8)]);
    api.apiAwardAuction.mockResolvedValue(null);
    page(auction({ type: 'PROCUREMENT', status: 'CLOSED', liveState: { status: 'CLOSED' }, decideBy: soon(60), me: me({ isCreator: true }) }));
    await user.click(await screen.findByLabelText('Choose the offer of bidder 1'));
    await user.click(screen.getByLabelText('Choose the offer of bidder 2'));
    expect(screen.getByText(/but chose 14 Tons/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Accept chosen offers' })).toBeDisabled();
    await user.click(screen.getByLabelText('Choose the offer of bidder 2'));
    await user.click(screen.getByRole('button', { name: 'Accept chosen offers' }));
    await user.type(screen.getByLabelText(/Why you chose/), 'Best quality');
    await user.click(screen.getByRole('button', { name: 'Accept offers' }));
    await waitFor(() => expect(api.apiAwardAuction).toHaveBeenCalledWith('a1', [{ bidId: 'o1', quantity: 6 }], 'Best quality'));
  });
});

describe('creating an auction', () => {
  const metric = { id: 'm1', name: 'Moisture', unit: '%', valueType: 'QUANTITATIVE', required: true };
  const options = (certificates) => ({ enabled: true, crops: [{ id: 'rice', name: 'Rice', stages: [], metrics: [metric] }], units: [{ name: 'Tons' }], depositBank: null, defaults: { minDurationMinutes: 30, maxDurationDays: 14, extensionWindowSec: 300, extensionSec: 300, maxExtensions: 10, inspectionDays: 3 }, receipts: [{ id: 'r1', receiptNumber: 'DWR-1', commodity: 'Rice', availableTons: 10, warehouse: { name: 'Store', city: 'Lahore' }, certificates }] });
  beforeEach(() => { auth.user = { id: 's1', role: 'farmer' }; api.apiAuctionDashboard.mockResolvedValue({ enabled: true, totals: {}, created: [], participated: [], awards: [], cases: [] }); api.apiMyCertificates.mockResolvedValue({ certificates: [], requests: [] }); });

  it('goods without a valid certificate lead to a test request, not an auction', async () => {
    const user = userEvent.setup();
    api.apiAuctionFormOptions.mockResolvedValue(options([{ ...certificate, cropId: 'rice', problem: 'Certificate LQC-1 was revoked.' }]));
    api.apiGetCertificateLabs.mockResolvedValue([{ agencyId: 'lab1', name: 'Good Lab', city: 'Lahore', turnaroundHours: 24, accreditations: [], metrics: [metric] }]);
    api.apiRequestLotTest.mockResolvedValue({ requestNumber: 'LAB-1' });
    wrap(<MyAuctionsTab />);
    await user.click(await screen.findByRole('button', { name: 'Sell by auction' }));
    await user.selectOptions(await screen.findByLabelText('Stored goods'), 'r1');
    expect(screen.getByText('Certificate LQC-1 was revoked.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Laboratory certificate')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Request a test' }));
    await user.selectOptions(await screen.findByLabelText('Laboratory'), 'lab1');
    await user.click(screen.getByRole('button', { name: 'Review' }));
    await user.click(screen.getByRole('button', { name: 'Send request' }));
    expect(await screen.findByText(/LAB-1/)).toBeInTheDocument();
    expect(api.apiRequestLotTest.mock.calls[0][0]).toMatchObject({ receiptId: 'r1', cropId: 'rice', agencyId: 'lab1', metricIds: ['m1'] });
  });
  it('requires a limit for each measurement, then sends one auction for approval even after a failure', async () => {
    const user = userEvent.setup();
    api.apiAuctionFormOptions.mockResolvedValue(options([{ ...certificate, cropId: 'rice', problem: null }]));
    api.apiCreateAuction.mockResolvedValue({ id: 'a1', title: 'New crop rice', quantity: 10 });
    api.apiSubmitAuction.mockRejectedValueOnce(new Error('Connection lost')).mockResolvedValue({ auctionNumber: 'AUC-9' });
    wrap(<MyAuctionsTab />);
    await user.click(await screen.findByRole('button', { name: 'Sell by auction' }));
    await user.selectOptions(await screen.findByLabelText('Stored goods'), 'r1'); // its only certificate is chosen too
    for (const [label, v] of [['Auction title', 'New crop rice'], ['Quantity to sell', '10'], ['Opening price (₨)', '100000'], ['Smallest increase (₨)', '1000']]) await user.type(screen.getByLabelText(label), v);
    await user.type(screen.getByLabelText('Expected delivery date'), new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10));
    await user.click(screen.getByRole('button', { name: 'Review' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Choose the unit.'); // never guessed: kg and tons differ a thousandfold
    await user.selectOptions(screen.getByLabelText('Unit'), 'Tons');
    await user.click(screen.getByRole('button', { name: 'Review' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter the accepted difference for Moisture.');
    await user.type(screen.getByLabelText(/Accepted difference for Moisture/), '0.5');
    await user.click(screen.getByRole('button', { name: 'Review' }));
    expect(screen.getByText('Up to 0.5% higher')).toBeInTheDocument();
    expect(screen.getByText('₨1,000,000')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Send for approval' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Connection lost');
    await user.click(screen.getByRole('button', { name: 'Send for approval' }));
    expect(await screen.findByText('Sent for approval')).toBeInTheDocument();
    expect(api.apiCreateAuction).toHaveBeenCalledTimes(1);
    expect(api.apiCreateAuction.mock.calls[0][0]).toMatchObject({ type: 'SELLER', receiptId: 'r1', certificateId: 'c1', cropId: 'rice', quantity: 10, tolerances: [{ metricId: 'm1', direction: 'HIGHER', limit: 0.5 }], paymentTerms: { type: 'FULL_ADVANCE' } });
  });
  it('adds a chosen rice scan after sending, and says so if that fails without repeating the auction', async () => {
    const user = userEvent.setup();
    api.apiAuctionFormOptions.mockResolvedValue(options([{ ...certificate, cropId: 'rice', problem: null }]));
    api.apiMyRiceScans.mockResolvedValue({ data: [{ id: 'sc1', scanNumber: 'RSC-1', status: 'COMPLETED', createdAt: '2027-01-01' }, { id: 'sc2', scanNumber: 'RSC-2', status: 'FAILED', createdAt: '2027-01-01' }] });
    api.apiCreateAuction.mockResolvedValue({ id: 'a1', title: 'New crop rice', quantity: 10 }); api.apiSubmitAuction.mockResolvedValue({ auctionNumber: 'AUC-9' });
    api.apiLinkRiceScan.mockRejectedValue(new Error('x'));
    wrap(<MyAuctionsTab />);
    await user.click(await screen.findByRole('button', { name: 'Sell by auction' }));
    await user.selectOptions(await screen.findByLabelText('Stored goods'), 'r1');
    expect(screen.getByText(/does not replace the laboratory certificate/)).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /RSC-2/ })).toBeNull();
    await user.selectOptions(screen.getByLabelText('Rice photo analysis (optional)'), 'sc1');
    for (const [label, v] of [['Auction title', 'New crop rice'], ['Quantity to sell', '10'], ['Opening price (₨)', '100000'], ['Smallest increase (₨)', '1000'], ['Expected delivery date', new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10)]]) await user.type(screen.getByLabelText(label), v);
    await user.selectOptions(screen.getByLabelText('Unit'), 'Tons'); await user.type(screen.getByLabelText(/Accepted difference for Moisture/), '0.5');
    await user.click(screen.getByRole('button', { name: 'Review' })); expect(screen.getByText('RSC-1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Send for approval' }));
    expect(await screen.findByText(/could not be added/)).toBeInTheDocument();
    expect(api.apiLinkRiceScan).toHaveBeenCalledWith('sc1', { auctionId: 'a1' }); expect(api.apiSubmitAuction).toHaveBeenCalledTimes(1);
  });
});

describe('after the auction', () => {
  const kase = (o = {}) => ({ id: 'q1', caseNumber: 'QCS-1', status: 'UNDER_REVIEW', side: 'ADMIN', award: { id: 'w1', awardNumber: 'AWD-1', amount: 1000000, title: 'Rice' }, buyer: 'B', seller: 'S', tolerances: auction().tolerances, comparison: { labName: 'Lab 2', rows: [{ metricId: 'm1', name: 'Moisture', unit: '%', certified: '12', found: '14', status: 'BEYOND' }] }, beyondTolerance: true, verificationBeyond: null, adjustment: null, evidence: [], events: [], ...o });
  it('an administrator can cancel an award only when the latest laboratory result is beyond the limits', async () => {
    const user = userEvent.setup();
    api.apiGetQualityCase.mockResolvedValue(kase());
    const { unmount } = wrap(<QualityCaseModal id="q1" onClose={() => {}} />);
    await user.click(await screen.findByRole('button', { name: 'Decide' }));
    expect(screen.getByRole('option', { name: /Cancel the award/ })).toBeInTheDocument();
    unmount();
    api.apiGetQualityCase.mockResolvedValue(kase({ verificationBeyond: false }));
    wrap(<QualityCaseModal id="q1" onClose={() => {}} />);
    await user.click(await screen.findByRole('button', { name: 'Decide' }));
    expect(screen.queryByRole('option', { name: /Cancel the award/ })).toBeNull();
  });
  it('the seller sees both results and can answer; the buyer’s test cannot be opened by the seller', async () => {
    api.apiGetQualityCase.mockResolvedValue(kase({ side: 'SELLER', status: 'DISCREPANCY', inspection: { id: null, mine: false, status: 'COMPLETED', lab: 'Lab 2' } }));
    wrap(<QualityCaseModal id="q1" onClose={() => {}} />);
    expect(await screen.findByText('14%')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Answer the finding' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Open test request' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Decide' })).toBeNull();
  });
  it('the laboratory must confirm that it took the sample itself', async () => {
    const user = userEvent.setup();
    api.apiLabCertificates.mockResolvedValue({ maxDays: 60, certificates: [], requests: [{ id: 't1', requestNumber: 'LAB-1', status: 'COMPLETED', lotTons: 10, certified: false, receipt: { receiptNumber: 'DWR-1', commodity: 'Rice', variety: 'Super Basmati', warehouse: { name: 'Store' } } }] });
    api.apiIssueCertificate.mockResolvedValue({ certificateNumber: 'LQC-7' });
    wrap(<LabCertificatesTab />);
    await user.click(await screen.findByRole('button', { name: 'Issue certificate for LAB-1' }));
    await user.type(screen.getByLabelText('Sample taken on'), '2026-12-30');
    await user.click(screen.getByRole('button', { name: 'Issue certificate' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Confirm that your laboratory took the sample');
    await user.click(screen.getByLabelText(/took this sample itself/));
    await user.click(screen.getByRole('button', { name: 'Issue certificate' }));
    expect(await screen.findByText('LQC-7')).toBeInTheDocument();
  });
  it('bank staff who only prepare entries cannot confirm deposits', async () => {
    api.apiBankDeposits.mockResolvedValue([{ id: 'd1', depositNumber: 'DEP-1', auction: { auctionNumber: 'AUC-1' }, payer: 'Ali', amount: 5000, reference: 'R', status: 'REPORTED' }]);
    const { rerender } = wrap(<BankDepositsTab decider={false} />);
    expect(await screen.findByText('DEP-1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Payment received' })).toBeNull();
    rerender(<MemoryRouter><BankDepositsTab decider /></MemoryRouter>);
    expect(screen.getByRole('button', { name: 'Payment received' })).toBeInTheDocument();
  });
  it('the warehouse requests a release for the award, without seeing a price', async () => {
    const user = userEvent.setup();
    api.apiWarehouseAuctionReleases.mockResolvedValue([{ awardId: 'w1', awardNumber: 'AWD-1', bookingId: 'b1', receiptNumber: 'DWR-1', commodity: 'Rice', warehouse: 'Store', buyer: 'Ali Mills', tons: 10 }]);
    api.apiRequestGateOut.mockResolvedValue({});
    wrap(<AuctionReleases />);
    await user.click(await screen.findByRole('button', { name: 'Request gate-out for AWD-1' }));
    expect(document.body.textContent).not.toContain('₨');
    await user.click(screen.getByRole('button', { name: 'Send request' }));
    expect(api.apiRequestGateOut).toHaveBeenCalledWith('b1', { quantityTons: 10, auctionAwardId: 'w1' });
  });
  it('administrators see what waits for approval and can bar a participant', async () => {
    const user = userEvent.setup();
    api.apiAdminAuctions.mockResolvedValue({ data: [{ ...auction({ status: 'SUBMITTED' }), creatorName: 'Ali Khan' }], counts: { SUBMITTED: 1 }, awarded: { count: 0, amount: 0 }, openCases: 0 });
    api.apiAdminQualityCases.mockResolvedValue([]); api.apiAdminAuctionSuspensions.mockResolvedValue([]);
    api.apiAdminAuction.mockResolvedValue({ ...auction({ status: 'SUBMITTED' }), creator: { name: 'Ali Khan' }, receipt: null, participants: [{ id: 'p1', userId: 'u9', number: 1, name: 'Bilal', role: 'BUYER', joinedAt: soon(-5) }], bids: [], events: [], deposits: [], awards: [] });
    wrap(<AdminAuctions />);
    await user.click(await screen.findByRole('button', { name: 'Review' }));
    await user.click(await screen.findByRole('button', { name: 'Approve' }));
    await user.click(within(screen.getAllByRole('dialog').at(-1)).getByRole('button', { name: 'Approve' }));
    expect(api.apiAdminReviewAuction).toHaveBeenCalledWith('a1', 'APPROVE');
    await user.click(await screen.findByRole('button', { name: 'Bar from auctions' }));
    const d = within(screen.getAllByRole('dialog').at(-1));
    await user.type(d.getByLabelText(/Reason/), 'Did not pay');
    await user.click(d.getByRole('button', { name: 'Bar from auctions' }));
    expect(api.apiAdminSuspendBidder).toHaveBeenCalledWith('u9', 'Did not pay');
  });
});

describe('orders from an auction', () => {
  const raw = (o) => adaptOrder({ id: 'o1', status: 'CONFIRMED', totalAmount: 1200000, quantity: 10, offer: { product: { name: 'Rice', unit: 'Tons' } }, ...o });
  it('cannot be cancelled by the parties, unlike other orders', () => {
    const { unmount } = wrap(<OrderActions order={raw()} role="buyer" />);
    expect(screen.getByRole('button', { name: 'Cancel order' })).toBeInTheDocument();
    unmount();
    for (const role of ['buyer', 'seller']) { const v = wrap(<OrderActions order={raw({ auctionAward: { id: 'w1', awardNumber: 'AWD-1', cases: [] } })} role={role} />); expect(screen.queryByRole('button', { name: 'Cancel order' })).toBeNull(); expect(screen.getByRole('button', { name: 'Raise dispute' })).toBeInTheDocument(); v.unmount(); }
  });
  it('show the reduction agreed after an inspection', () => {
    wrap(<OrderDetail order={raw({ auctionAward: { id: 'w1', awardNumber: 'AWD-1', cases: [{ adjustmentAmount: '50000' }] } })} role="buyer" />);
    expect(screen.getByText(/Now due: ₨1,150,000/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'AWD-1' })).toHaveAttribute('href', '/buyer?tab=auctions&type=award&id=w1');
  });
});

describe('small things', () => {
  it('notification links open the auction for any role, and never another site', () => {
    expect(resolveNotificationTarget({ data: { route: '/auctions/0b9c-1' } }, { role: 'farmer' })).toBe('/auctions/0b9c-1');
    expect(resolveNotificationTarget({ data: { route: '/auctions/../admin' } }, { role: 'farmer' })).not.toContain('admin');
  });
  it('formats the time left', () => { expect([timeLeft(0), timeLeft(65000), timeLeft(3725000), timeLeft(90000000)]).toEqual(['0:00', '1:05', '1:02:05', '1 day 1 h']); });
});

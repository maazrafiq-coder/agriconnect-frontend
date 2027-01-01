import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { stubApi } from '../test/stubApi';

const auth = vi.hoisted(() => ({ user: null, logout: vi.fn(), openLogin: vi.fn(), openRegister: vi.fn() }));
const photo = vi.hoisted(() => ({ measure: vi.fn(), load: vi.fn(), send: vi.fn() }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../lib/api', async (orig) => stubApi(await orig()));
// jsdom has no canvas or workers; the measuring itself is tested in riceEngine.test.js
vi.mock('../lib/riceScan', async (orig) => ({ ...(await orig()), loadPhoto: photo.load, measurePhoto: photo.measure, photoToSend: photo.send }));
import * as api from '../lib/api';
import { grainCsv, markProblem } from '../lib/riceScan';
import { ApprovalGateProvider } from '../context/ApprovalGate';
import RiceAnalyzerPage from './RiceAnalyzerPage';
import RicePanel from '../components/rice/RicePanel';
import AdminDashboard from './AdminDashboard';
import AdminRice from '../components/admin/AdminRice';

const INDICATIVE = /Indicative only\. Not a laboratory certificate/;
const results = { typicalLengthMm: 7.2, avgLengthMm: 7.1, avgWidthMm: 1.8, lwRatio: 3.9, wholePct: 90, headBrokenPct: 4, brokenPct: 6, headRicePct: 94, b1Pct: 3, b2Pct: 2, b3Pct: 1, grainCount: 100, touching: 5, cut: 2, counts: { whole: 90, headBroken: 4, b1: 3, b2: 2, b3: 1 }, sizes: { extraLongPct: 80, longPct: 20, mediumPct: 0, shortPct: 0 } };
const scan = (o = {}) => ({ id: 's1', scanNumber: 'RSC-2027-000001', sampleType: 'MILLED_RICE', sampleReference: 'Bag 4', variety: 'Super', moisturePct: 12, status: 'COMPLETED', createdAt: '2027-01-01T08:00:00Z', completedAt: '2027-01-01T08:01:00Z', results, measuring: { ok: true, reason: null }, assessment: { variety: { name: 'Super Kernel Basmati', confidence: 'Medium', alternatives: [] }, chalkyPct: 2, damagedPct: 1, scoreBasis: ['Damaged -2'], otherVarieties: [] }, score: 88, grade: 'B — Export Standard', links: [], grains: [[7.2, 1.8], [3, 1.8]], hasImage: true, imageExpiresAt: '2027-04-01T08:00:00Z', imageDeletedAt: null, failureReason: null, ...o });
const mine = (o = {}) => ({ data: [], meta: { total: 0, page: 1, totalPages: 1 }, enabled: true, dailyLimit: 10, usedToday: 0, imageRetentionDays: 90, ...o });
const wrap = (ui, at = '/rice-analyzer') => render(<MemoryRouter initialEntries={[at]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><ApprovalGateProvider>{ui}</ApprovalGateProvider></MemoryRouter>);
const file = new File(['x'], 'rice.jpg', { type: 'image/jpeg' });
const grains = Array(100).fill([7.2, 1.8]);

beforeEach(() => {
  vi.clearAllMocks(); auth.user = { id: 'u1', role: 'farmer', kycStatus: 'APPROVED', status: 'APPROVED' };
  api.apiRiceInfo.mockResolvedValue({ enabled: true, dailyLimit: 10, imageRetentionDays: 90 });
  api.apiMyRiceScans.mockResolvedValue(mine()); api.apiRiceLinkOptions.mockResolvedValue({ products: [{ id: 'p1', name: 'Super rice' }], auctions: [{ id: 'a1', name: 'AUC-1' }] });
  photo.load.mockResolvedValue({ width: 1000, height: 800, url: 'data:,', canvas: {} }); photo.send.mockResolvedValue(file);
  photo.measure.mockResolvedValue({ ok: true, grains, typicalLengthMm: 7.2, touching: 3, cut: 1, pxPerMm: 9.6 });
});

async function toScale(user) {
  await user.upload(await screen.findByLabelText('Photo or scan'), file);
  await screen.findByAltText('Chosen sample');
  await user.click(screen.getByRole('button', { name: 'Next: set the scale' }));
}

describe('new scan', () => {
  it('measures only after the scale is confirmed, asks for consent, sends once and shows the result', async () => {
    const user = userEvent.setup(); wrap(<RiceAnalyzerPage />);
    await toScale(user);
    await user.click(screen.getByRole('button', { name: 'Measure the grains' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/centimetre marks/);
    expect(photo.measure).not.toHaveBeenCalled();
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Measure the grains' }));
    expect(await screen.findByText('100 grains measured')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next: review' }));
    expect(screen.getByText(/Anthropic, an artificial intelligence company outside Pakistan/)).toHaveTextContent(/90 days/);
    const send = screen.getByRole('button', { name: 'Analyse this photo' });
    expect(send).toBeDisabled();
    await user.click(screen.getByRole('checkbox'));
    api.apiCreateRiceScan.mockResolvedValue(scan());
    await user.dblClick(send);
    expect(await screen.findByText('88 of 100')).toBeInTheDocument();
    expect(api.apiCreateRiceScan).toHaveBeenCalledTimes(1);
    const [data, sent, key] = api.apiCreateRiceScan.mock.calls[0];
    expect(data).toMatchObject({ sampleType: 'MILLED_RICE', consent: 'true' });
    expect(JSON.parse(data.measurement)).toMatchObject({ ok: true, pxPerMm: 9.6 });
    expect(sent).toBe(file); expect(key).toBeTruthy();
    expect(screen.getAllByText(INDICATIVE).length).toBeGreaterThan(0);
  });

  it('keeps the same request key when a failed send is tried again', async () => {
    const user = userEvent.setup(); wrap(<RiceAnalyzerPage />);
    await toScale(user);
    await user.click(screen.getByRole('button', { name: 'My photo has no ruler' }));
    expect(screen.getByText(/no sizes, broken grains, score or grade/)).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox'));
    api.apiCreateRiceScan.mockRejectedValueOnce(Object.assign(new Error('Service is down'), { status: 503 })).mockResolvedValueOnce(scan({ results: null, score: null, grade: null, measuring: { ok: false, reason: 'There was no ruler in the photo.' }, grains: [] }));
    await user.click(screen.getByRole('button', { name: 'Analyse this photo' }));
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: 'Analyse this photo' }));
    expect(await screen.findByText(/No score or grade/)).toBeInTheDocument();
    expect(screen.queryByText('Average length')).not.toBeInTheDocument();
    const calls = api.apiCreateRiceScan.mock.calls; expect(calls[0][2]).toBe(calls[1][2]);
    expect(JSON.parse(calls[0][0].measurement).ok).toBe(false);
  });

  it('says why grains could not be measured and lets the person go on without sizes', async () => {
    const user = userEvent.setup(); wrap(<RiceAnalyzerPage />);
    await toScale(user);
    photo.measure.mockResolvedValue({ ok: false, reason: 'Too many grains touch each other.', grains: [], touching: 90, cut: 0 });
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Measure the grains' }));
    expect(await screen.findByText('Too many grains touch each other.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next: review' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continue without sizes' }));
    expect(screen.getByRole('button', { name: 'Analyse this photo' })).toBeDisabled();
  });

  it('moves ruler points with the keyboard and asks for the scale to be checked again', async () => {
    const user = userEvent.setup(); wrap(<RiceAnalyzerPage />);
    await toScale(user);
    await user.click(screen.getByRole('checkbox'));
    screen.getByRole('button', { name: /First ruler point/ }).focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });

  // Safari does not focus a button that is pressed, and leaving the previous point must not end the new drag.
  it('drags a point straight after another one was used', async () => {
    const user = userEvent.setup(); wrap(<RiceAnalyzerPage />);
    await toScale(user);
    const [a, b] = [screen.getByRole('button', { name: /First ruler point/ }), screen.getByRole('button', { name: /Second ruler point/ })];
    fireEvent.focus(a); fireEvent.click(screen.getByRole('checkbox')); expect(screen.getByRole('checkbox')).toBeChecked();
    fireEvent.pointerDown(b); fireEvent.blur(a); fireEvent.pointerMove(b);
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    fireEvent.pointerUp(b); fireEvent.click(screen.getByRole('checkbox')); fireEvent.pointerMove(b);
    expect(screen.getByRole('checkbox')).toBeChecked();
  });

  it('shows a refused file and a used-up daily limit', async () => {
    const user = userEvent.setup(); photo.load.mockRejectedValue(new Error('Choose a JPG, PNG or WebP photo.'));
    const { unmount } = wrap(<RiceAnalyzerPage />);
    await user.upload(await screen.findByLabelText('Photo or scan'), file);
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a JPG, PNG or WebP photo.');
    unmount(); api.apiMyRiceScans.mockResolvedValue(mine({ usedToday: 10 })); wrap(<RiceAnalyzerPage />);
    expect(await screen.findByText(/used today's scans/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next: set the scale' })).toBeDisabled();
  });

  it('offers nothing to scan with while the service is off, and guests are asked to log in', async () => {
    api.apiMyRiceScans.mockResolvedValue(mine({ enabled: false }));
    const { unmount } = wrap(<RiceAnalyzerPage />);
    expect(await screen.findByText('The Rice Analyzer is not open yet')).toBeInTheDocument();
    expect(screen.queryByLabelText('Photo or scan')).not.toBeInTheDocument();
    unmount(); auth.user = null; wrap(<RiceAnalyzerPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Log in to start' }));
    expect(auth.openLogin).toHaveBeenCalled(); expect(api.apiMyRiceScans).toHaveBeenCalledTimes(1);
  });
});

it('refuses marks that would give a wrong size', () => {
  const p = { width: 1000, height: 800 }, m = { a: { x: 0.05, y: 0.1 }, b: { x: 0.05, y: 0.9 }, mm: '50', confirmed: true, area: { x: 0.2, y: 0.1, w: 0.7, h: 0.8 } };
  expect(markProblem(p, m)).toBeNull();
  expect(markProblem(p, { ...m, mm: '' })).toMatch(/distance/);
  expect(markProblem(p, { ...m, a: { x: 0.5, y: 0.5 } })).toMatch(/outside the grain area/);
  expect(markProblem(p, { ...m, b: { x: 0.05, y: 0.12 } })).toMatch(/further apart/);
  expect(markProblem(p, { ...m, confirmed: false })).toMatch(/centimetre marks/);
});

it('names each grain group in the Excel file', () => {
  const csv = grainCsv(scan());
  expect(csv).toContain('1,7.2,1.8,Whole'); expect(csv).toContain('2,3,1.8,B2'); expect(csv).toMatch(INDICATIVE);
});

describe('history', () => {
  beforeEach(() => { api.apiMyRiceScans.mockResolvedValue(mine({ data: [scan(), scan({ id: 's2', scanNumber: 'RSC-2027-000002', score: null, grade: null, results: null })], meta: { total: 2, page: 1, totalPages: 1 } })); api.apiGetRiceScan.mockResolvedValue(scan()); });

  it('opens a scan from a notification, shows it on a listing and stops showing it', async () => {
    const user = userEvent.setup(); wrap(<RiceAnalyzerPage />, '/rice-analyzer?tab=history&type=ricescan&id=s1');
    const box = await screen.findByRole('dialog', { name: /RSC-2027-000001/ });
    await within(box).findByText('88 of 100');
    api.apiLinkRiceScan.mockResolvedValue(scan({ links: [{ id: 'l1', kind: 'LISTING', targetId: 'p1', name: 'Super rice' }] })); api.apiUnlinkRiceScan.mockResolvedValue(scan());
    await user.selectOptions(await within(box).findByLabelText('Your rice listing or auction'), 'productId:p1');
    await user.click(within(box).getByRole('button', { name: 'Show it there' }));
    expect(api.apiLinkRiceScan).toHaveBeenCalledWith('s1', { productId: 'p1' });
    await user.click(await within(box).findByRole('button', { name: 'Stop showing on Super rice' }));
    expect(api.apiUnlinkRiceScan).toHaveBeenCalledWith('l1');
    expect(within(box).getByRole('button', { name: 'Request a laboratory test' })).toBeInTheDocument();
  });

  it('deletes the photo only after confirmation and keeps the results', async () => {
    const user = userEvent.setup(); wrap(<RiceAnalyzerPage />, '/rice-analyzer?tab=history&type=ricescan&id=s1');
    api.apiDeleteRiceScanImage.mockResolvedValue(scan({ hasImage: false, imageDeletedAt: '2027-01-02T00:00:00Z' }));
    await user.click(await screen.findByRole('button', { name: 'Delete photo now' }));
    expect(api.apiDeleteRiceScanImage).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Delete photo' }));
    expect(await screen.findByText(/The photo has been deleted/)).toBeInTheDocument();
    expect(screen.getByText('88 of 100')).toBeInTheDocument();
  });

  it('compares scans and marks missing figures', async () => {
    const user = userEvent.setup(); wrap(<RiceAnalyzerPage />, '/rice-analyzer?tab=history');
    await user.click(await screen.findByRole('checkbox', { name: 'Compare RSC-2027-000001' })); await user.click(screen.getByRole('checkbox', { name: 'Compare RSC-2027-000002' }));
    await user.click(screen.getByRole('button', { name: 'Compare 2 scans' }));
    const table = screen.getByRole('dialog', { name: 'Compare scans' });
    expect(within(table).getByText('7.1 mm')).toBeInTheDocument(); expect(within(table).getAllByText('Not available').length).toBeGreaterThan(0);
  });
});

describe('on listings and auctions', () => {
  it('shows approved users the scans, clearly marked as indicative', async () => {
    api.apiRiceScansFor.mockResolvedValue([scan({ sampleReference: undefined })]); wrap(<RicePanel kind="listing" id="p1" />);
    expect(await screen.findByText(/7.1 mm average length, 6% broken/)).toBeInTheDocument();
    expect(screen.getByText(INDICATIVE)).toBeInTheDocument(); expect(api.apiRiceScansFor).toHaveBeenCalledWith('listing', 'p1');
  });
  it('asks for nothing when signed out or not approved, and stays away when loading fails', async () => {
    auth.user = null; const a = wrap(<RicePanel kind="listing" id="p1" />); a.unmount();
    auth.user = { id: 'u2', role: 'buyer', kycStatus: 'SUBMITTED' }; const b = wrap(<RicePanel kind="listing" id="p1" />); b.unmount();
    expect(api.apiRiceScansFor).not.toHaveBeenCalled();
    auth.user = { id: 'u1', role: 'buyer', kycStatus: 'APPROVED' }; api.apiRiceScansFor.mockRejectedValue(new Error('x')); wrap(<RicePanel kind="auction" id="a1" />);
    await waitFor(() => expect(api.apiRiceScansFor).toHaveBeenCalled()); expect(screen.queryByText('Rice photo analysis')).not.toBeInTheDocument();
  });
});

describe('administrator', () => {
  const overview = { last30Days: { completed: 4, failed: 1, users: 2, inputTokens: 1000, outputTokens: 500 }, photosStored: 3, photosOverdue: 0, recent: [] };
  beforeEach(() => { api.apiAdminRiceConfig.mockResolvedValue({ config: { enabled: false, dailyLimit: 10, imageRetentionDays: 90 }, keySet: false, model: 'claude-sonnet-4-6' }); api.apiAdminRiceOverview.mockResolvedValue(overview); });
  it('opens from its own link', async () => {
    auth.user = { id: 'adm', role: 'admin', kycStatus: 'APPROVED' }; wrap(<AdminDashboard />, '/admin?tab=rice');
    expect(await screen.findByText('Scans, last 30 days')).toBeInTheDocument();
  });
  it('cannot be switched on without a key', async () => {
    wrap(<AdminRice />);
    expect(await screen.findByRole('button', { name: 'Turn on the Rice Analyzer' })).toBeDisabled(); expect(screen.getByText('No Anthropic key')).toBeInTheDocument();
  });
  it('checks and saves the limits, and warns about photos kept too long', async () => {
    const user = userEvent.setup(); api.apiAdminRiceOverview.mockResolvedValue({ ...overview, photosOverdue: 2 }); wrap(<AdminRice />);
    expect(await screen.findByText('Photos not deleted on time')).toBeInTheDocument();
    const limit = screen.getByLabelText('Scans for each user per day'); await user.clear(limit); expect(screen.getByRole('button', { name: 'Save limits' })).toBeDisabled();
    await user.type(limit, '5'); await user.click(screen.getByRole('button', { name: 'Save limits' }));
    expect(api.apiAdminSaveRiceConfig).toHaveBeenCalledWith({ dailyLimit: 5, imageRetentionDays: 90 });
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1', role: 'buyer', kycStatus: 'APPROVED' } }) }));
const api = vi.hoisted(() => ({
  apiGetNotificationCentre: vi.fn(), apiMarkNotificationRead: vi.fn(), apiMarkNotificationUnread: vi.fn(), apiMarkAllNotificationsRead: vi.fn(),
  apiDeleteNotification: vi.fn(), apiClearReadNotifications: vi.fn(), apiGetNotificationPrefs: vi.fn(), apiSetNotificationPref: vi.fn(),
}));
vi.mock('../lib/api', () => api);
import NotificationsPage from './NotificationsPage';

const Where = () => { const l = useLocation(); return <div data-testid="where">{l.pathname}{l.search}</div>; };
const renderPage = () => render(
  <MemoryRouter initialEntries={['/notifications']}>
    <Routes><Route path="/notifications" element={<NotificationsPage />} /><Route path="*" element={<Where />} /></Routes>
  </MemoryRouter>,
);
const n = (id, over = {}) => ({ id, type: 'OFFER_REJECTED', title: `Title ${id}`, body: `Body ${id}`, isRead: false, createdAt: '2026-12-10T10:00:00Z',
  data: { route: '/buyer', tab: 'offers', entityType: 'offer', entityId: 'o9' }, ...over });
const page = (data, over = {}) => ({ data, meta: { total: data.length, unread: data.filter(x => !x.isRead).length, page: 1, limit: 20, totalPages: 1, ...over } });

beforeEach(() => {
  Object.values(api).forEach(f => f.mockReset());
  api.apiGetNotificationCentre.mockResolvedValue(page([n('a'), n('b', { isRead: true })]));
  [api.apiMarkNotificationRead, api.apiMarkNotificationUnread, api.apiMarkAllNotificationsRead, api.apiDeleteNotification, api.apiClearReadNotifications].forEach(f => f.mockResolvedValue({}));
});

describe('NotificationsPage (Milestone 8)', () => {
  it('lists notifications and the unread count', async () => {
    renderPage();
    expect(await screen.findByText('Title a')).toBeInTheDocument();
    expect(screen.getByText('Title b')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Unread (1)' })).toBeInTheDocument();
  });

  it('asks only for unread ones on the Unread tab', async () => {
    const u = userEvent.setup();
    renderPage();
    await screen.findByText('Title a');
    await u.click(screen.getByRole('tab', { name: /Unread/ }));
    await waitFor(() => expect(api.apiGetNotificationCentre).toHaveBeenLastCalledWith(expect.objectContaining({ unreadOnly: true })));
  });

  it('filters by type', async () => {
    const u = userEvent.setup();
    renderPage();
    await screen.findByText('Title a');
    await u.selectOptions(screen.getByLabelText('Type'), 'TESTING_UPDATE');
    await waitFor(() => expect(api.apiGetNotificationCentre).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'TESTING_UPDATE', page: 1 })));
  });

  it('opening a notification marks it read and goes to its page', async () => {
    const u = userEvent.setup();
    renderPage();
    await u.click(await screen.findByRole('button', { name: 'Title a' }));
    await waitFor(() => expect(api.apiMarkNotificationRead).toHaveBeenCalledWith('a'));
    expect(await screen.findByTestId('where')).toHaveTextContent('/buyer?tab=offers&type=offer&id=o9');
  });

  it('marks unread, deletes, clears read and marks all read, reloading each time', async () => {
    const u = userEvent.setup();
    renderPage();
    await screen.findByText('Title a');
    await u.click(screen.getByRole('button', { name: 'Mark unread' }));
    await waitFor(() => expect(api.apiMarkNotificationUnread).toHaveBeenCalledWith('b'));
    await u.click(screen.getByRole('button', { name: 'Delete: Title a' }));
    await waitFor(() => expect(api.apiDeleteNotification).toHaveBeenCalledWith('a'));
    await u.click(screen.getByRole('button', { name: 'Clear read' }));
    await waitFor(() => expect(api.apiClearReadNotifications).toHaveBeenCalled());
    await u.click(screen.getByRole('button', { name: 'Mark all read' }));
    await waitFor(() => expect(api.apiMarkAllNotificationsRead).toHaveBeenCalled());
    expect(api.apiGetNotificationCentre.mock.calls.length).toBeGreaterThanOrEqual(5);
  });

  it('shows a message when an action fails', async () => {
    const u = userEvent.setup();
    api.apiDeleteNotification.mockRejectedValue(new Error('Server said no'));
    renderPage();
    await u.click(await screen.findByRole('button', { name: 'Delete: Title a' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Server said no');
  });

  it('pages through results', async () => {
    const u = userEvent.setup();
    api.apiGetNotificationCentre.mockResolvedValue(page([n('a')], { total: 45, totalPages: 3 }));
    renderPage();
    await screen.findByText('Page 1 of 3');
    await u.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(api.apiGetNotificationCentre).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 })));
  });

  it('settings: essential types are locked on, others can be muted', async () => {
    const u = userEvent.setup();
    api.apiGetNotificationPrefs.mockResolvedValue({ types: [
      { type: 'TESTING_UPDATE', canMute: true, muted: false }, { type: 'PAYMENT_DUE', canMute: false, muted: false },
    ] });
    api.apiSetNotificationPref.mockResolvedValue({ types: [
      { type: 'TESTING_UPDATE', canMute: true, muted: true }, { type: 'PAYMENT_DUE', canMute: false, muted: false },
    ] });
    renderPage();
    await u.click(await screen.findByRole('tab', { name: 'Settings' }));
    const lab = await screen.findByRole('switch', { name: 'Lab testing notifications' });
    expect(screen.getByRole('switch', { name: 'Payments due notifications' })).toBeDisabled();
    await u.click(lab);
    await waitFor(() => expect(api.apiSetNotificationPref).toHaveBeenCalledWith('TESTING_UPDATE', true));
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Lab testing notifications' })).not.toBeChecked());
  });
});

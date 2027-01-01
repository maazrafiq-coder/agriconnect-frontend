import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const auth = vi.hoisted(() => ({ user: { id: 'u1', role: 'buyer', kycStatus: 'APPROVED' } }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => auth }));
const api = vi.hoisted(() => ({
  apiGetUnreadNotificationCount: vi.fn(), apiGetNotifications: vi.fn(),
  apiMarkNotificationRead: vi.fn(), apiMarkAllNotificationsRead: vi.fn(), apiGetNotificationCentre: vi.fn(),
}));
vi.mock('../../lib/api', () => api);
import PortalLayout from './PortalLayout';

const renderPortal = (onChange = () => {}) => render(
  <MemoryRouter>
    <PortalLayout title="Buyer Portal" nav={[{ id: 'overview', label: 'Overview', icon: 'dashboard' }, { id: 'messages', label: 'Messages', icon: 'mail' }]} active="overview" onChange={onChange}>
      <div>Overview content</div>
    </PortalLayout>
  </MemoryRouter>,
);

describe('Notifications in the portal sidebar', () => {
  it('has a Notifications tab, separate from Messages, with an unread badge', async () => {
    api.apiGetUnreadNotificationCount.mockResolvedValue({ count: 3 });
    api.apiGetNotifications.mockResolvedValue([]);
    renderPortal();
    const tab = await screen.findByRole('tab', { name: /Notifications/ });
    expect(screen.getByRole('tab', { name: /Messages/ })).toBeInTheDocument();
    await waitFor(() => expect(tab).toHaveTextContent('3'));
    expect(tab.textContent).toMatch(/3/);
  });

  it('opens the notifications list in place of the page content', async () => {
    const user = userEvent.setup();
    api.apiGetUnreadNotificationCount.mockResolvedValue({ count: 0 });
    api.apiGetNotifications.mockResolvedValue([]);
    api.apiGetNotificationCentre.mockResolvedValue({ items: [], total: 0, unread: 0 });
    renderPortal();
    await user.click(await screen.findByRole('tab', { name: /Notifications/ }));
    expect(screen.queryByText('Overview content')).toBeNull();
    expect(await screen.findByText(/System alerts about your orders/)).toBeInTheDocument();
  });
});

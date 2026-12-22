import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { AdminUsersSection } from './AdminUsersSection';

vi.mock('../../lib/api', async (orig) => (await import('../../test/stubApi')).stubApi(await orig(), {}));

const base = { userSearch: '', setUserSearch() {}, kycFilter: 'ALL', setKycFilter() {}, setUsers() {}, usersMeta: { totalPages: 1, total: 2 }, userPage: 1, setUserPage() {}, usersLoading: false, setKycModal() {}, setCreateUserModal() {}, setResetPasswordModal() {}, loadAll() {} };
const users = [
  { id: 'u1', agriConnectId: 'AC-0001', role: 'trader', phoneNumber: '+92 300 1234567', kycStatus: 'SUBMITTED', isActive: true, profile: { fullName: 'Ali Khan', city: 'Lahore' } },
  { id: 'u2', agriConnectId: 'AC-0002', role: 'buyer', phoneNumber: '+92 321 7654321', kycStatus: 'APPROVED', isActive: false, profile: { fullName: 'Sana Malik', city: 'Multan' } },
];

describe('AdminUsersSection layout', () => {
  it('lays the row actions out in a fixed grid and keeps ID and phone on one line', () => {
    render(<AdminUsersSection {...base} users={users} />);
    const row1 = screen.getByText('AC-0001').closest('tr');
    const row2 = screen.getByText('AC-0002').closest('tr');
    expect(screen.getByText('AC-0001')).toHaveClass('ac-nowrap');
    expect(screen.getByText('+92 300 1234567')).toHaveClass('ac-nowrap');
    expect(row1.querySelector('.ac-actions-grid')).toBeTruthy();
    expect(within(row1).getAllByRole('button').map(b => b.textContent)).toEqual(['View Profile', 'Review KYC', 'Suspend', 'Reset PW']);
    // no KYC review pending: that slot stays empty so the other buttons keep their position
    expect(within(row2).getAllByRole('button').map(b => b.textContent)).toEqual(['View Profile', 'Activate', 'Reset PW']);
    expect(row2.querySelector('.ac-actions-grid > span[aria-hidden="true"]')).toBeTruthy();
  });
});

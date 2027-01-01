import { apiAdminSetUserActive } from '../../lib/api';
import StackedTable from '../ui/StackedTable';
import { Btn, Badge } from '../ui';
import { inputStyle } from '../ui/formStyles';
import T from '../../theme';
import { Pager } from './Pager';
import useConfirm from '../ui/useConfirm';

import Icon from '../ui/Icon';
// ─── AdminUsersSection ───
export function AdminUsersSection({ userSearch, setUserSearch, kycFilter, setKycFilter, users, setUsers, usersMeta, userPage, setUserPage, usersLoading, setKycModal, setCreateUserModal, setResetPasswordModal, loadAll }) {
  const [confirmNode, confirm] = useConfirm();
  return (
    <div>
      {confirmNode}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 600, color: T.green, margin: '0 0 4px' }}>User management</h2>
          <p style={{ fontSize: 14, color: T.muted, margin: 0 }}>Review KYC, activate or suspend accounts, reset passwords.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Btn variant="secondary" onClick={loadAll}><Icon name="refresh" /> Refresh</Btn>
          <Btn onClick={() => setCreateUserModal(true)}><Icon name="plus" /> Create user</Btn>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 14, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', maxWidth: 420, flex: 1, minWidth: 240 }}>
          <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: T.muted, display: 'inline-flex' }}><Icon name="search" /></span>
          <label htmlFor="admin-user-search" className="ac-sr-only">Search users</label>
          <input id="admin-user-search" value={userSearch} onChange={e => setUserSearch(e.target.value)} placeholder="Search by ID, name, phone, role, city…"
            style={{ ...inputStyle, padding: '9px 12px 9px 36px' }} />
        </div>
        <label htmlFor="admin-kyc-filter" className="ac-sr-only">Filter by KYC status</label>
        <select id="admin-kyc-filter" value={kycFilter} onChange={e => setKycFilter(e.target.value)} style={{ ...inputStyle, width: 'auto', background: T.white }}>
          <option value="ALL">All KYC statuses</option>
          <option value="SUBMITTED">Pending (Submitted)</option>
          <option value="RECOMMENDED">Recommended</option>
          <option value="INFO_REQUESTED">Info Requested</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="PENDING">Not Submitted</option>
        </select>
      </div>

      <div className="ac-table-wrap" role="region" aria-label="Users table" tabIndex={0}>
        <div><StackedTable>
          <thead>
            <tr style={{ background: T.surface }}>
              {['AgriConnect ID', 'User', 'Role', 'City', 'KYC Status', 'Account', 'Actions'].map(h => (
                <th key={h} style={{ padding: '10px 14px', color: T.muted, textAlign: 'left', fontWeight: 600, fontSize: 13 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {users.map((u, i) => (
              <tr key={u.id} style={{ background: T.white }}>
                <td className="ac-nowrap" style={{ padding: '10px 14px', fontFamily: 'monospace', fontWeight: 600, color: T.green }}>{u.agriConnectId || '—'}</td>
                <td style={{ padding: '10px 14px' }}>
                  <div style={{ fontWeight: 600 }}>{u.profile?.fullName || '—'}</div>
                  <div className="ac-nowrap" style={{ fontSize: 12, color: T.muted }}>{u.phoneNumber}</div>
                </td>
                <td style={{ padding: '10px 14px' }}>{u.role}</td>
                <td style={{ padding: '10px 14px' }}>{u.profile?.city || '—'}</td>
                <td style={{ padding: '10px 14px' }}>
                  <Badge label={(u.kycStatus || '').replace(/_/g, ' ')} type={u.kycStatus === 'APPROVED' ? 'green' : u.kycStatus === 'REJECTED' ? 'red' : ['SUBMITTED', 'RECOMMENDED', 'INFO_REQUESTED'].includes(u.kycStatus) ? 'gold' : 'gray'} icon={u.kycStatus === 'APPROVED' ? 'success' : u.kycStatus === 'REJECTED' ? 'error' : 'pending'} />
                </td>
                <td style={{ padding: '10px 14px' }}>
                  <Badge label={u.isActive ? 'Active' : 'Suspended'} type={u.isActive ? 'green' : 'red'} icon={u.isActive ? 'success' : 'ban'} />
                </td>
                <td style={{ padding: '10px 14px' }}>
                  {/* Fixed 2 x 2 grid: View Profile | Review KYC over Suspend | Reset PW. The Review KYC slot stays
                      reserved when it does not apply, so the buttons line up row after row. */}
                  <div className="ac-actions-grid">
                    <Btn variant="secondary" size="sm" onClick={() => setKycModal(u)}>View Profile</Btn>
                    {u.kycStatus === 'SUBMITTED'
                      ? <Btn variant="primary" size="sm" onClick={() => setKycModal(u)}>Review KYC</Btn>
                      : <span aria-hidden="true" />}
                    <Btn variant={u.isActive ? 'danger' : 'secondary'} size="sm" onClick={() => confirm({
                      title: u.isActive ? `Suspend ${u.fullName || u.email || u.phoneNumber || 'user'}` : `Reactivate ${u.fullName || u.email || u.phoneNumber || 'user'}`,
                      danger: u.isActive,
                      confirmLabel: u.isActive ? 'Suspend account' : 'Reactivate account',
                      description: u.isActive ? 'Suspend this account?' : 'Reactivate this account?',
                      consequences: u.isActive
                        ? ['They can no longer log in or use the platform.', 'Their open listings and orders are not deleted.', 'You can reactivate the account at any time.']
                        : ['They can log in and trade again.'],
                      run: async () => {
                        await apiAdminSetUserActive(u.id, !u.isActive);
                        setUsers(prev => prev.map(x => x.id === u.id ? { ...x, isActive: !x.isActive } : x));
                      },
                      successTitle: u.isActive ? 'Account suspended' : 'Account reactivated',
                    })}>{u.isActive ? 'Suspend' : 'Activate'}</Btn>
                    <Btn variant="ghost" size="sm" onClick={() => setResetPasswordModal(u)}>Reset PW</Btn>
                  </div>
                </td>
              </tr>
            ))}
            {users.length === 0 && !usersLoading && (
              <tr><td colSpan={7} style={{ padding: 20, textAlign: 'center', color: T.muted }}>No users found.</td></tr>
            )}
          </tbody>
        </StackedTable></div>
      </div>
      <Pager page={userPage} totalPages={usersMeta.totalPages} total={usersMeta.total} busy={usersLoading} onPage={setUserPage} />
    </div>
  );
}

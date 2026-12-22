import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiGetProfile, apiGetMyDocuments, apiGetMyActivity, apiGetMyKycClarifications, apiRespondToClarification } from '../lib/api';
import { PortalLayout, Alert } from '../components/ui';
import { ProfileTab } from '../components/account/ProfileTab';
import { EditProfileTab } from '../components/account/EditProfileTab';
import { ChangePasswordTab } from '../components/account/ChangePasswordTab';
import { DocumentsTab } from '../components/account/DocumentsTab';
import { ActivityTab } from '../components/account/ActivityTab';
import { DangerZoneTab } from '../components/account/DangerZoneTab';

import { useDeepLink } from '../lib/deeplink';
// ─── MAIN PAGE ───────────────────────────────────────────────────────────────
export default function AccountPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [tab, setTab] = useState('profile');
  // Notification links: ?tab=profile|documents&type=kyc|clarification&id=…
  useDeepLink({ validTabs: ['profile', 'edit', 'password', 'documents', 'activity', 'danger'], setTab });
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [documents, setDocuments] = useState([]);
  const [docsLoading, setDocsLoading] = useState(true);
  const [activity, setActivity] = useState([]);
  const [activityLoading, setActivityLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [clarifications, setClarifications] = useState([]);

  const loadClarifications = () => {
    apiGetMyKycClarifications()
      .then(data => setClarifications(Array.isArray(data) ? data : []))
      .catch(() => {});
  };

  const reloadDocuments = () => {
    apiGetMyDocuments().then(data => setDocuments(Array.isArray(data) ? data : [])).catch(() => {});
    apiGetProfile().then(setProfile).catch(() => {});
  };

  useEffect(() => {
    apiGetProfile().then(setProfile).catch(() => {}).finally(() => setProfileLoading(false));
    apiGetMyDocuments()
      .then(data => setDocuments(Array.isArray(data) ? data : []))
      .catch(() => {})
      .finally(() => setDocsLoading(false));
    apiGetMyActivity()
      .then(data => setActivity(Array.isArray(data) ? data : []))
      .catch(() => {})
      .finally(() => setActivityLoading(false));
    loadClarifications();
  }, []);

  const handleRespondToClarification = async (id, message, files, reqId) => {
    const saved = await apiRespondToClarification(id, message, files, reqId);
    loadClarifications();
    // Responding moves the account back to "Under Review" — refresh the
    // profile so the status badge at the top reflects that immediately.
    apiGetProfile().then(setProfile).catch(() => {});
    return saved;
  };

  const handlePasswordChanged = async () => {
    setNotice('Password changed. Please log in again.');
    await logout();
    navigate('/', { replace: true });
  };

  const handleDeactivated = async () => {
    setNotice('Your account has been deactivated.');
    await logout();
    navigate('/', { replace: true });
  };

  const nav = [
    { id: 'profile', label: 'Profile', icon: 'user' },
    { id: 'edit', label: 'Edit Profile', icon: 'edit' },
    { id: 'password', label: 'Password', icon: 'lock' },
    { id: 'documents', label: `Documents${documents.length ? ` (${documents.length})` : ''}`, icon: 'document' },
    { id: 'activity', label: 'Activity Log', icon: 'checklist' },
    { id: 'danger', label: 'Danger Zone', icon: 'warning' },
  ];

  return (
    <PortalLayout
      title="My account" icon="user"
      description={user?.name ? `Manage ${user.name}'s account, security and documents` : 'Manage your account, security and documents'}
      nav={nav} active={tab} onChange={setTab}
      banner={notice ? <div style={{ marginBottom: 16 }}><Alert tone="success">{notice}</Alert></div> : null}
    >
        {tab === 'profile'   && <ProfileTab profile={profile} loading={profileLoading} clarifications={clarifications} onRespond={handleRespondToClarification} />}
        {tab === 'edit'      && <EditProfileTab profile={profile} onSaved={(updatedProfile) => setProfile(p => ({ ...p, profile: updatedProfile }))} />}
        {tab === 'password'  && <ChangePasswordTab onDone={handlePasswordChanged} />}
        {tab === 'documents' && <DocumentsTab documents={documents} loading={docsLoading} onUploaded={reloadDocuments} />}
        {tab === 'activity'  && <ActivityTab activity={activity} loading={activityLoading} />}
        {tab === 'danger'    && <DangerZoneTab onDeactivated={handleDeactivated} />}
    </PortalLayout>
  );
}

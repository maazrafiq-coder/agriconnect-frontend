import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { resolveNotificationTarget } from '../lib/deeplink';
import {
  apiGetNotificationCentre, apiMarkNotificationRead, apiMarkNotificationUnread, apiMarkAllNotificationsRead,
  apiDeleteNotification, apiClearReadNotifications, apiGetNotificationPrefs, apiSetNotificationPref,
} from '../lib/api';
import { Btn, Card, ErrorState, EmptyState, PageHeader, Tabs } from '../components/ui';
import Icon from '../components/ui/Icon';
import T from '../theme';
import { notifyNotificationsChanged } from '../lib/useUnreadNotifications';

const TYPE_LABELS = {
  ORDER_UPDATE: 'Orders', OFFER_RECEIVED: 'Offers received', OFFER_ACCEPTED: 'Offers accepted', OFFER_REJECTED: 'Offers declined',
  PAYMENT_RECEIVED: 'Payments received', PAYMENT_DUE: 'Payments due', TESTING_UPDATE: 'Lab testing', TRANSPORT_UPDATE: 'Transport',
  WAREHOUSE_UPDATE: 'Warehouse', KYC_UPDATE: 'Account verification', LOAN_UPDATE: 'Loans and liens', INSURANCE_UPDATE: 'Insurance', ANALYSIS_UPDATE: 'Rice analysis', SYSTEM: 'System',
};
const ICONS = {
  LOAN_UPDATE: 'bank', INSURANCE_UPDATE: 'shield', ANALYSIS_UPDATE: 'microscope', WAREHOUSE_UPDATE: 'store', KYC_UPDATE: 'id', ORDER_UPDATE: 'checklist', OFFER_RECEIVED: 'message',
  OFFER_ACCEPTED: 'handshake', OFFER_REJECTED: 'error', TESTING_UPDATE: 'lab', TRANSPORT_UPDATE: 'truck', PAYMENT_RECEIVED: 'wallet', PAYMENT_DUE: 'pending', SYSTEM: 'bell',
};

const when = (d) => new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const linkBtn = { background: 'none', border: 'none', color: T.mid, fontSize: 13, fontWeight: 600, cursor: 'pointer', padding: 0, fontFamily: 'inherit' };

// Milestone 8 — the full notifications page: filter, page through, mark read or
// unread, delete, clear read, and mute the lower-stakes kinds.
export default function NotificationsPage({ embedded = false }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [view, setView] = useState('all');          // all | unread | settings
  const [type, setType] = useState('All');
  const [page, setPage] = useState(1);
  const [res, setRes] = useState(null);             // { data, meta }
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [prefs, setPrefs] = useState(null);

  const load = useCallback(() => {
    setError('');
    return apiGetNotificationCentre({ unreadOnly: view === 'unread', type, page })
      .then(r => setRes(r))
      .catch(e => { setRes(null); setError(e?.message || 'Could not load notifications.'); });
  }, [view, type, page]);

  useEffect(() => { if (view !== 'settings') load(); }, [load, view]);
  useEffect(() => { setPage(1); }, [view, type]);
  useEffect(() => {
    if (view !== 'settings') return;
    setError('');
    apiGetNotificationPrefs().then(setPrefs).catch(e => setError(e?.message || 'Could not load your settings.'));
  }, [view]);

  const act = async (fn, ...args) => {
    setActionError('');
    try { await fn(...args); await load(); notifyNotificationsChanged(); }
    catch (e) { setActionError(e?.message || 'That did not work. Please try again.'); }
  };

  const open = async (n) => {
    const target = resolveNotificationTarget(n, user);
    if (!n.isRead) { try { await apiMarkNotificationRead(n.id); notifyNotificationsChanged(); } catch { /* the page still opens */ } }
    if (target) navigate(target);
    else setActionError('This notification has no page to open.');
  };

  const toggleMute = async (t, muted) => {
    setActionError('');
    try { setPrefs(await apiSetNotificationPref(t, muted)); }
    catch (e) { setActionError(e?.message || 'Could not save that setting.'); }
  };

  const meta = res?.meta;
  const items = res?.data || [];
  const types = Object.keys(TYPE_LABELS);

  return (
    <div style={embedded ? undefined : { maxWidth: 820, margin: '0 auto', padding: '24px 16px 48px' }}>
      {embedded
        ? <h2 style={{ margin: '0 0 4px', fontSize: 20, fontWeight: 600, color: T.green }}>Notifications</h2>
        : <PageHeader title="Notifications" description="Everything that needs your attention, in one place." />}
      <p style={{ margin: embedded ? '0 0 16px' : '0 0 12px', fontSize: 13, color: T.muted }}>
        System alerts about your orders, payments, testing, transport and account. Conversations with other users are under Messages.
      </p>
      <Tabs
        tabs={[['all', 'All'], ['unread', meta && view !== 'settings' && meta.unread ? `Unread (${meta.unread})` : 'Unread'], ['settings', 'Settings']]}
        active={view} onChange={setView}
      />

      {actionError && <div role="alert" style={{ color: T.danger, fontSize: 13, margin: '10px 0' }}>{actionError}</div>}

      {view === 'settings' ? (
        <Card style={{ padding: 18, marginTop: 14 }}>
          <p style={{ marginTop: 0, fontSize: 13, color: T.muted }}>
            Turn off the kinds you don't need. Payments, orders, account verification, loans and system notices always arrive.
          </p>
          {error && <ErrorState message={error} />}
          {!prefs && !error && <div style={{ fontSize: 13, color: T.muted }}>Loading…</div>}
          {(prefs?.types || []).map(p => (
            <div key={p.type} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: `1px solid ${T.border}` }}>
              <label htmlFor={`pref-${p.type}`} style={{ fontSize: 14, color: T.text }}>
                <Icon name={ICONS[p.type] || 'bell'} /> {TYPE_LABELS[p.type] || p.type}
                {!p.canMute && <span style={{ fontSize: 12, color: T.muted }}> · always on</span>}
              </label>
              <input
                id={`pref-${p.type}`} type="checkbox" role="switch" aria-label={`${TYPE_LABELS[p.type] || p.type} notifications`}
                checked={!p.muted} disabled={!p.canMute} onChange={e => toggleMute(p.type, !e.target.checked)}
              />
            </div>
          ))}
        </Card>
      ) : (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', margin: '14px 0' }}>
            <label htmlFor="notif-type" style={{ fontSize: 12, fontWeight: 600, color: T.muted }}>Type</label>
            <select id="notif-type" value={type} onChange={e => setType(e.target.value)} style={{ minHeight: 36, padding: '6px 10px', border: `1px solid ${T.borderStrong}`, borderRadius: T.radius, fontFamily: 'inherit' }}>
              <option value="All">All types</option>
              {types.map(t => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
            </select>
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 14 }}>
              {meta?.unread > 0 && <button type="button" style={linkBtn} onClick={() => act(apiMarkAllNotificationsRead)}>Mark all read</button>}
              <button type="button" style={linkBtn} onClick={() => act(apiClearReadNotifications)}>Clear read</button>
            </div>
          </div>

          {error && <ErrorState message={error} onRetry={load} />}
          {!error && res && items.length === 0 && <EmptyState title={view === 'unread' ? "You're all caught up." : 'No notifications yet.'} />}

          <div>
            {items.map(n => (
              <Card key={n.id} style={{ padding: '12px 14px', marginBottom: 8, background: n.isRead ? '#fff' : '#F1F6F2' }}>
                <div style={{ display: 'flex', gap: 10 }}>
                  <div aria-hidden="true"><Icon name={ICONS[n.type] || 'bell'} size="lg" /></div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <button type="button" onClick={() => open(n)} style={{ ...linkBtn, color: T.text, fontWeight: n.isRead ? 600 : 800, textAlign: 'left' }}>{n.title}</button>
                      <span style={{ fontSize: 12, color: T.muted, whiteSpace: 'nowrap' }}>{when(n.createdAt)}</span>
                    </div>
                    <div style={{ fontSize: 13, color: T.muted, margin: '3px 0 8px', lineHeight: 1.45 }}>{n.body}</div>
                    <div style={{ display: 'flex', gap: 14 }}>
                      {n.isRead
                        ? <button type="button" style={linkBtn} onClick={() => act(apiMarkNotificationUnread, n.id)}>Mark unread</button>
                        : <button type="button" style={linkBtn} onClick={() => act(apiMarkNotificationRead, n.id)}>Mark read</button>}
                      <button type="button" style={{ ...linkBtn, color: T.danger }} aria-label={`Delete: ${n.title}`} onClick={() => act(apiDeleteNotification, n.id)}>Delete</button>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {meta && meta.totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, marginTop: 14 }}>
              <Btn variant="secondary" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</Btn>
              <span style={{ fontSize: 13, color: T.muted }}>Page {meta.page} of {meta.totalPages}</span>
              <Btn variant="secondary" disabled={page >= meta.totalPages} onClick={() => setPage(p => p + 1)}>Next</Btn>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// Standard shell for every portal (buyer, seller; operator portals and admin
// adopt it in later phases): page header + left navigation + content.
// Navigation is a real tablist (arrow keys work) so existing tab-based deep
// links and tests keep working; on narrow screens it becomes a scrollable strip.
//
//   <PortalLayout title description icon actions
//     nav={[{ id, label, icon, badge }]} active={tab} onChange={setTab}>
//     …tab content…
//   </PortalLayout>
import { lazy, Suspense, useEffect, useState } from 'react';
import T from '../../theme';
import Icon from './Icon';
import { PageHeader, LoadingState } from './index';
import useUnreadNotifications from '../../lib/useUnreadNotifications';

// Loaded on demand (and lazily, so the ui <-> page import cycle never matters at start-up).
const NotificationsPage = lazy(() => import('../../pages/NotificationsPage'));
export const NOTIFICATIONS_TAB = 'notifications';

export default function PortalLayout({ title, description, icon, actions, nav: pageNav, active: pageActive, onChange: pageOnChange, children, banner, hideNotifications = false }) {
  // Every portal gets a Notifications tab (system alerts), kept apart from the page's own
  // Messages tab (direct conversations). It is handled here so each portal needs no extra code.
  const [showNotifications, setShowNotifications] = useState(false);
  const unread = useUnreadNotifications();
  useEffect(() => { setShowNotifications(false); }, [pageActive]); // a page-driven tab change (card click, deep link) leaves Notifications
  const nav = hideNotifications ? pageNav : [
    ...pageNav,
    { id: NOTIFICATIONS_TAB, label: 'Notifications', icon: 'bell', badge: unread, badgeLabel: 'unread', hint: 'System alerts about your orders, payments, testing, transport and account' },
  ];
  const active = showNotifications ? NOTIFICATIONS_TAB : pageActive;
  const onChange = (id) => {
    if (id === NOTIFICATIONS_TAB) { setShowNotifications(true); return; }
    setShowNotifications(false);
    pageOnChange(id);
  };
  const onKeyDown = (e) => {
    const i = nav.findIndex(n => n.id === active);
    let next = -1;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = (i + 1) % nav.length;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = (i - 1 + nav.length) % nav.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = nav.length - 1;
    if (next === -1) return;
    e.preventDefault();
    onChange(nav[next].id);
    const list = e.currentTarget;
    requestAnimationFrame(() => list.querySelectorAll('[role="tab"]')[next]?.focus());
  };

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '28px 20px 56px' }}>
      <PageHeader title={title} description={description} icon={icon} actions={actions} />
      {banner}
      <div className="ac-portal">
        <div role="tablist" aria-orientation="vertical" aria-label={`${title} sections`} onKeyDown={onKeyDown} className="ac-portal-nav">
          {nav.map(n => {
            const sel = active === n.id;
            return (
              <button key={n.id} type="button" role="tab" aria-selected={sel} tabIndex={sel ? 0 : -1} onClick={() => onChange(n.id)} title={n.hint}
                className={`ac-portal-tab${sel ? ' is-active' : ''}`}>
                {n.icon && <Icon name={n.icon} size="md" />}
                <span style={{ flex: 1, textAlign: 'left' }}>{n.label}</span>
                {n.badge ? <span aria-label={`${n.badge} ${n.badgeLabel || 'pending'}`} style={{ background: sel ? T.green : T.warnBg, color: sel ? '#fff' : T.warnText, border: sel ? 'none' : `1px solid ${T.warnBorder}`, borderRadius: 999, fontSize: 12, fontWeight: 600, padding: '0 7px', minWidth: 22, textAlign: 'center' }}>{n.badge}</span> : null}
              </button>
            );
          })}
        </div>
        <div role="tabpanel" style={{ minWidth: 0 }}>
          {showNotifications
            ? <Suspense fallback={<LoadingState label="Loading notifications…" />}><NotificationsPage embedded /></Suspense>
            : children}
        </div>
      </div>
    </div>
  );
}

// Section heading used inside portal cards and panels.
export const PanelTitle = ({ children, action }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
    <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600, color: T.green }}>{children}</h2>
    {action}
  </div>
);

// Standard shell for every portal (buyer, seller; operator portals and admin
// adopt it in later phases): page header + left navigation + content.
// Navigation is a real tablist (arrow keys work) so existing tab-based deep
// links and tests keep working; on narrow screens it becomes a scrollable strip.
//
//   <PortalLayout title description icon actions
//     nav={[{ id, label, icon, badge }]} active={tab} onChange={setTab}>
//     …tab content…
//   </PortalLayout>
import T from '../../theme';
import Icon from './Icon';
import { PageHeader } from './index';

export default function PortalLayout({ title, description, icon, actions, nav, active, onChange, children, banner }) {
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
              <button key={n.id} type="button" role="tab" aria-selected={sel} tabIndex={sel ? 0 : -1} onClick={() => onChange(n.id)}
                className={`ac-portal-tab${sel ? ' is-active' : ''}`}>
                {n.icon && <Icon name={n.icon} size="md" />}
                <span style={{ flex: 1, textAlign: 'left' }}>{n.label}</span>
                {n.badge ? <span aria-label={`${n.badge} pending`} style={{ background: sel ? T.green : T.warnBg, color: sel ? '#fff' : T.warnText, border: sel ? 'none' : `1px solid ${T.warnBorder}`, borderRadius: 999, fontSize: 12, fontWeight: 600, padding: '0 7px', minWidth: 22, textAlign: 'center' }}>{n.badge}</span> : null}
              </button>
            );
          })}
        </div>
        <div role="tabpanel" style={{ minWidth: 0 }}>{children}</div>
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

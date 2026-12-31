// ─── AgriConnect shared UI primitives ───────────────────────────────────────
// Buttons, badges, cards, tabs, modal, page chrome and the standard
// loading / error / empty states. Styling lives in src/styles/global.css
// (.ac-btn, .ac-badge, .ac-modal …) plus the tokens in src/theme.js, so hover,
// focus and mobile behaviour are consistent everywhere. The component APIs are
// unchanged from the previous version: existing screens keep working as-is.
import { useEffect, useId, useRef } from 'react';
import T from '../../theme';
import { clickable } from '../../lib/a11y';
import Icon from './Icon';

export { default as Icon } from './Icon';
export { default as Logo } from './Logo';
export { default as SafeImage } from './SafeImage';
export { default as ActionRequired } from './ActionRequired';
export { default as DataTable } from './DataTable';
export { default as StackedTable } from './StackedTable';
export { default as PortalLayout, PanelTitle } from './PortalLayout';

// ─── BUTTON ─────────────────────────────────────────────────────────────────
// Variants: primary (main action) · secondary (outlined) · ghost (quiet) ·
// outline (neutral, used for Cancel/Back) · danger · accent (gold, rare).
// Legacy colour variants (cyan, teal, purple, amber) now render as primary so
// screens do not compete with different accent colours.
const BTN_VARIANT = {
  primary: 'primary', secondary: 'secondary', ghost: 'outline', quiet: 'ghost', outline: 'outline',
  danger: 'danger', gold: 'accent', accent: 'accent',
  cyan: 'primary', teal: 'primary', purple: 'primary', amber: 'primary',
};

export const Btn = ({ children, variant = 'primary', size = 'md', onClick, style, disabled = false, type = 'button', className = '', icon, ...rest }) => (
  <button
    {...rest}
    type={type}
    onClick={onClick}
    disabled={disabled}
    className={`ac-btn ac-btn--${size} ac-btn--${BTN_VARIANT[variant] || 'primary'} ${className}`.trim()}
    style={style}
  >
    {icon && <Icon name={icon} size={size === 'lg' ? 'lg' : 'md'} />}
    {children}
  </button>
);

// ─── BADGE ──────────────────────────────────────────────────────────────────
// Always carries a text label, so status never depends on colour alone.
export const Badge = ({ label, type = 'green', icon }) => (
  <span className={`ac-badge ac-badge--${['green', 'gold', 'blue', 'gray', 'red', 'purple'].includes(type) ? type : 'green'}`}>
    {icon && <Icon name={icon} size={13} />}
    {label}
  </span>
);

// Status pill driven by the shared STATUS_COLORS map (data/index.js). Text always shown.
import { STATUS_COLORS as SC_MAP } from './statusColors';
export const StatusBadge = ({ status, label }) => {
  const s = SC_MAP[status] || SC_MAP[String(status).toLowerCase()];
  return (
    <span style={{ background: s?.bg || T.surface, color: s?.c || T.muted, border: `1px solid ${T.border}`, padding: '2px 9px', borderRadius: 6, fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap', display: 'inline-block' }}>
      {label || s?.l || status}
    </span>
  );
};

// ─── CARD ───────────────────────────────────────────────────────────────────
export const Card = ({ children, style = {}, onClick, className = '' }) => (
  <div
    {...(onClick ? clickable(onClick) : {})}
    className={`${onClick ? 'ac-card-click' : ''} ${className}`.trim() || undefined}
    style={{
      background: T.white, borderRadius: T.radiusLg,
      border: `1px solid ${T.border}`, padding: 20,
      boxShadow: T.shadow,
      ...style,
    }}
  >
    {children}
  </div>
);

// ─── RATING ─────────────────────────────────────────────────────────────────
export const Stars = ({ rating }) => {
  const r = Math.round(Number(rating) || 0);
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 1 }} aria-label={`Rated ${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map(i => (
        <Icon key={i} name="star" size={13} color={i <= r ? T.gold : T.borderStrong} fill={i <= r ? T.gold : 'none'} strokeWidth={1.5} />
      ))}
      <span style={{ color: T.muted, fontSize: 12, fontWeight: 500, marginLeft: 5 }}>{rating}</span>
    </span>
  );
};

// ─── TABS ───────────────────────────────────────────────────────────────────
export const Tabs = ({ tabs, active, onChange, color = T.green }) => {
  const onKeyDown = (e) => {
    const i = tabs.findIndex(([id]) => id === active);
    let next = -1;
    if (e.key === 'ArrowRight') next = (i + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;
    if (next === -1) return;
    e.preventDefault();
    onChange(tabs[next][0]);
    // roving tabindex: move focus to the newly selected tab once it has rendered
    const list = e.currentTarget;
    requestAnimationFrame(() => list.querySelectorAll('[role="tab"]')[next]?.focus());
  };
  return (
    <div role="tablist" onKeyDown={onKeyDown} style={{ display: 'flex', gap: 4, borderBottom: `1px solid ${T.border}`, marginBottom: 24, overflowX: 'auto', overflowY: 'hidden' }}>
      {tabs.map(([id, label]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={active === id}
          tabIndex={active === id ? 0 : -1}
          onClick={() => onChange(id)}
          style={{
            background: 'none', border: 'none',
            padding: '11px 16px', cursor: 'pointer',
            fontSize: 14, fontWeight: active === id ? 600 : 500,
            color: active === id ? color : T.muted,
            borderBottom: active === id ? `2px solid ${color}` : '2px solid transparent',
            fontFamily: 'inherit', marginBottom: -1,
            transition: 'color 0.15s, border-color 0.15s', whiteSpace: 'nowrap',
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
};

// ─── QUALITY METRIC ─────────────────────────────────────────────────────────
// Neutral tile; the status line pairs an icon with words, never colour alone.
export const MetricPill = ({ label, val, ok }) => {
  const missing = val == null || val === '—';
  const good = !missing && ok;
  return (
    <div style={{
      padding: '10px 12px',
      background: missing ? T.surface : T.white,
      borderRadius: T.radius,
      border: `1px solid ${missing || good ? T.border : T.dangerBorder}`,
    }}>
      <div style={{ fontSize: 12, color: T.muted, marginBottom: 2 }}>{label}</div>
      <div style={{ fontSize: missing ? 13 : 18, fontWeight: 600, color: missing ? T.muted : T.text }}>{missing ? 'Not provided' : val}</div>
      {!missing && (
        <div style={{ fontSize: 12, color: good ? T.tealText : T.dangerText, fontWeight: 500, marginTop: 2 }}>
          <Icon name={good ? 'check' : 'warning'} size={13} strokeWidth={2.25} /> {good ? 'Within typical range' : 'Check'}
        </div>
      )}
    </div>
  );
};

// ─── MODAL ──────────────────────────────────────────────────────────────────
// closeOnBackdrop defaults to false: popups (especially in the admin
// portal) should only close via an explicit action or the close button — an
// accidental click just outside the box shouldn't discard an in-progress
// review/form. Pass closeOnBackdrop explicitly where a quick dismiss is
// genuinely desired (e.g. a purely informational dialog).
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Open dialogs, oldest first. Only the top one reacts to Escape / Tab (a confirm
// dialog opened from inside another modal must not close both), and the page
// behind is not scrollable while any dialog is open.
const modalStack = [];
let savedBodyOverflow = '';

export const Modal = ({ children, onClose, title, closeOnBackdrop = false, width = 480 }) => {
  const dialogRef = useRef(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const dialog = dialogRef.current;
    if (modalStack.length === 0) { savedBodyOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden'; }
    modalStack.push(dialog);
    // Move focus into the dialog: the first field if there is one, else the dialog itself.
    const first = dialog?.querySelector('input:not([type="hidden"]), select, textarea');
    (first || dialog)?.focus();

    const onKey = (e) => {
      if (modalStack[modalStack.length - 1] !== dialog) return;
      if (e.key === 'Escape') { onCloseRef.current?.(); return; }
      if (e.key !== 'Tab' || !dialog) return;
      // Keep Tab / Shift+Tab inside the dialog.
      const items = [...dialog.querySelectorAll(FOCUSABLE)].filter(el => el.offsetParent !== null || el === document.activeElement);
      if (items.length === 0) { e.preventDefault(); dialog.focus(); return; }
      const firstEl = items[0], lastEl = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === firstEl || document.activeElement === dialog)) { e.preventDefault(); lastEl.focus(); }
      else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      const at = modalStack.indexOf(dialog);
      if (at >= 0) modalStack.splice(at, 1);
      if (modalStack.length === 0) document.body.style.overflow = savedBodyOverflow;
      // Give focus back to whatever opened the dialog.
      if (previouslyFocused && typeof previouslyFocused.focus === 'function' && document.contains(previouslyFocused)) previouslyFocused.focus();
    };
  }, []);

  return (
    <div
      role="presentation"
      className="ac-modal-backdrop"
      onClick={e => closeOnBackdrop && e.target === e.currentTarget && onClose()}
    >
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} className="ac-modal" style={{ maxWidth: width, padding: 24 }}>
        <div className="ac-modal-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <h3 id={titleId} style={{ margin: 0, fontSize: 18, fontWeight: 600, color: T.green, lineHeight: 1.3 }}>{title}</h3>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="ac-btn ac-btn--ghost"
            style={{ minHeight: 32, minWidth: 32, padding: 4, marginTop: -4, marginRight: -6, color: T.muted }}
          >
            <Icon name="close" size="md" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

// Sticky action bar for long dialogs: the buttons stay reachable while the body scrolls.
export const ModalFooter = ({ children, style }) => <div className="ac-modal-footer" style={style}>{children}</div>;

// ─── PAGE CHROME ────────────────────────────────────────────────────────────
export const SectionTitle = ({ title, subtitle }) => (
  <div style={{ marginBottom: 24 }}>
    <h2 style={{ margin: 0, fontSize: 22, fontWeight: 600, color: T.green, letterSpacing: '-0.01em' }}>{title}</h2>
    {subtitle && <p style={{ margin: '5px 0 0', color: T.muted, fontSize: 14 }}>{subtitle}</p>}
  </div>
);

// Standard header for portal and admin pages: icon, title, description, actions.
export const PageHeader = ({ title, description, icon, actions, meta }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap', marginBottom: 24 }}>
    <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', minWidth: 0 }}>
      {icon && (
        <div aria-hidden="true" style={{ width: 44, height: 44, borderRadius: T.radius, background: T.soft, color: T.green, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <Icon name={icon} size="xl" />
        </div>
      )}
      <div style={{ minWidth: 0 }}>
        <h1 style={{ margin: 0, fontSize: 26, fontWeight: 600, color: T.green, letterSpacing: '-0.02em', lineHeight: 1.2 }}>{title}</h1>
        {description && <p style={{ margin: '4px 0 0', color: T.muted, fontSize: 14 }}>{description}</p>}
        {meta}
      </div>
    </div>
    {actions && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{actions}</div>}
  </div>
);

// Overview metric used on every dashboard. Clickable when `onClick` is given.
export const StatCard = ({ label, value, icon, hint, onClick, loading, tone }) => {
  const toneColor = tone === 'danger' ? T.dangerText : tone === 'warn' ? T.warnText : T.text;
  return (
    <Card onClick={onClick} style={{ padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <div style={{ fontSize: 13, color: T.muted, fontWeight: 500 }}>{label}</div>
        {icon && <Icon name={icon} size="md" color={T.muted} />}
      </div>
      <div style={{ fontSize: 24, fontWeight: 600, color: toneColor, marginTop: 6, letterSpacing: '-0.01em' }} className="ac-num">{loading ? '…' : value}</div>
      {hint && <div style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>{hint}</div>}
    </Card>
  );
};

// Inline message: tone = info | success | warn | danger
const ALERT = {
  info:    { bg: T.infoBg,    border: T.infoBorder,    fg: T.info,       icon: 'info' },
  success: { bg: T.successBg, border: T.successBorder, fg: T.tealText,   icon: 'success' },
  warn:    { bg: T.warnBg,    border: T.warnBorder,    fg: T.warnText,   icon: 'warning' },
  danger:  { bg: T.dangerBg,  border: T.dangerBorder,  fg: T.dangerText, icon: 'warning' },
};
export const Alert = ({ tone = 'info', title, children, style }) => {
  const a = ALERT[tone] || ALERT.info;
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} style={{ display: 'flex', gap: 10, background: a.bg, border: `1px solid ${a.border}`, color: a.fg, borderRadius: T.radius, padding: '10px 14px', fontSize: 13, lineHeight: 1.55, ...style }}>
      <Icon name={a.icon} size="md" style={{ marginTop: 2 }} />
      <div style={{ minWidth: 0 }}>
        {title && <div style={{ fontWeight: 600 }}>{title}</div>}
        {children}
      </div>
    </div>
  );
};

// ─── API STATE ──────────────────────────────────────────────────────────────
// Standard loading / error(+retry) / empty states for any screen that loads
// data from the API. Replaces the old pattern of silently falling back to
// hardcoded sample data when a request failed, which made real outages and
// bugs invisible to both users and testers.
export const LoadingState = ({ label = 'Loading…' }) => (
  <div role="status" aria-live="polite" style={{ textAlign: 'center', padding: '48px 20px', color: T.muted }}>
    <Icon name="spinner" size={26} className="ac-spin" style={{ marginBottom: 10 }} />
    <div style={{ fontSize: 14, fontWeight: 500 }}>{label}</div>
  </div>
);

export const ErrorState = ({ message, onRetry }) => (
  <div role="alert" style={{
    textAlign: 'center', padding: '36px 20px',
    background: T.dangerBg, border: `1px solid ${T.dangerBorder}`, borderRadius: T.radiusLg,
  }}>
    <Icon name="warning" size={26} color={T.danger} style={{ marginBottom: 10 }} />
    <div style={{ fontSize: 15, fontWeight: 600, color: T.dangerText, marginBottom: 4 }}>
      Couldn't load this data
    </div>
    <div style={{ fontSize: 13, color: T.dangerText, marginBottom: onRetry ? 16 : 0 }}>
      {message || 'Something went wrong talking to the server. Please try again.'}
    </div>
    {onRetry && (
      <button type="button" onClick={onRetry} className="ac-btn ac-btn--sm ac-btn--danger">
        <Icon name="refresh" size={15} /> Retry
      </button>
    )}
  </div>
);

export const EmptyState = ({ icon = 'inbox', title = 'Nothing here yet', subtitle }) => (
  <div style={{ textAlign: 'center', padding: '44px 20px', color: T.muted }}>
    <div aria-hidden="true" style={{ width: 48, height: 48, borderRadius: '50%', background: T.soft, color: T.mid, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
      <Icon name={icon} size={22} />
    </div>
    <div style={{ fontSize: 15, fontWeight: 600, color: T.text, marginBottom: subtitle ? 4 : 0 }}>{title}</div>
    {subtitle && <div style={{ fontSize: 13, maxWidth: 420, margin: '0 auto' }}>{subtitle}</div>}
  </div>
);

// One label/value line in a review or success summary. Shared by every
// request/confirmation flow (the warehouse components re-export this).
export const InfoRow = ({ label, value, accent }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '9px 0', borderBottom: `1px solid ${T.border}` }}>
    <span style={{ fontSize: 13, color: T.muted }}>{label}</span>
    <span style={{ fontSize: 13, fontWeight: 600, color: accent || T.text, textAlign: 'right', overflowWrap: 'anywhere' }}>{value}</span>
  </div>
);

// Review / confirmation building blocks (they import Modal/Btn from this file,
// so they live in their own modules and are re-exported here for convenience).
export { default as RequestFlowModal, FlowProgress, FlowError, SummaryRows } from './RequestFlowModal';
export { default as ConfirmDialog } from './ConfirmDialog';

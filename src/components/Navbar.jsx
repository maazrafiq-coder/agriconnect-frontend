import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Btn, Logo } from './ui';
import Icon from './ui/Icon';
import NotificationBell from './NotificationBell';
import { useCms } from '../lib/cms';
import T from '../theme';
import { portalPathForRole, portalIconForRole, OPERATOR_PORTALS, SELLER_ROLES } from '../lib/roles';

// Services are grouped under one dropdown so the bar stays uncluttered.
// Icons and destinations stay in code; the name and description come from the CMS (built-in text as fallback).
const SERVICE_LINKS = [
  { to: '/testing',   icon: 'lab',       id: 'testing' },
  { to: '/transport', icon: 'truck',     id: 'transport' },
  { to: '/warehouse', icon: 'warehouse', id: 'warehouse' },
  { to: '/loans',     icon: 'bank',      id: 'loans' },
  { to: '/auctions',  icon: 'chart',     id: 'auctions' },
  { to: '/insurance', icon: 'shield',    id: 'insurance' },
  { to: '/rice-analyzer', icon: 'microscope', id: 'rice' },
];

function portalLabel(role) {
  if (role === 'admin' || role === 'moderator') return 'Admin Portal';
  if (SELLER_ROLES.includes(role)) return 'Seller Portal';
  if (OPERATOR_PORTALS[role]) return OPERATOR_PORTALS[role].label;
  return 'Buyer Portal';
}

const linkStyle = (active) => ({
  display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 12px', borderRadius: T.radius,
  fontSize: 14, fontWeight: active ? 600 : 500, color: active ? T.green : T.text, textDecoration: 'none',
  background: active ? T.soft : 'transparent', border: 'none', cursor: 'pointer', fontFamily: 'inherit',
});

const menuPanel = {
  position: 'absolute', top: 'calc(100% + 8px)', background: '#fff', border: `1px solid ${T.border}`,
  borderRadius: T.radiusLg, boxShadow: T.shadowMd, padding: 6, zIndex: 300,
};

const menuItem = {
  display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '10px 12px', borderRadius: T.radius,
  textDecoration: 'none', color: T.text, background: 'transparent', border: 'none', cursor: 'pointer',
  fontFamily: 'inherit', textAlign: 'left', fontSize: 14,
};

export default function Navbar() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, logout, openLogin, openRegister } = useAuth();
  const [services, setServices] = useState(false);
  const [account, setAccount] = useState(false);
  const [mobile, setMobile] = useState(false);
  const barRef = useRef(null);
  const c = useCms('nav');
  const SERVICES = SERVICE_LINKS.map(s => ({ ...s, label: c(`services.${s.id}.label`), desc: c(`services.${s.id}.desc`) }));

  // Close everything on navigation, outside click, and Escape.
  useEffect(() => { setServices(false); setAccount(false); setMobile(false); }, [pathname]);
  useEffect(() => {
    const onDown = (e) => { if (barRef.current && !barRef.current.contains(e.target)) { setServices(false); setAccount(false); } };
    const onKey = (e) => { if (e.key === 'Escape') { setServices(false); setAccount(false); setMobile(false); } };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, []);

  const marketActive = pathname.startsWith('/marketplace') || pathname.startsWith('/product') || pathname.startsWith('/seller/');
  const servicesActive = SERVICES.some(s => pathname.startsWith(s.to));
  const portalPath = user ? portalPathForRole(user.role) : null;
  const initial = (user?.name || 'U').trim()[0]?.toUpperCase();

  // After logging out, always land on the public home page (not on a portal, an account
  // page or a half-loaded public page). `replace` keeps Back from returning to a portal URL.
  const goLogout = async () => {
    setAccount(false); setMobile(false);
    try { await logout(); } catch { /* the session is cleared locally either way */ } finally { navigate('/', { replace: true }); }
  };

  return (
    <header ref={barRef} style={{ background: '#fff', borderBottom: `1px solid ${T.border}`, position: 'sticky', top: 0, zIndex: 200 }}>
      <a href="#main" className="ac-skip">Skip to main content</a>
      <nav aria-label="Main" style={{ maxWidth: 1200, margin: '0 auto', padding: '0 20px', display: 'flex', alignItems: 'center', gap: 20, height: 64 }}>
        <Link to="/" aria-label="AgriConnect home" style={{ textDecoration: 'none', flexShrink: 0 }}>
          <Logo variant="dark" />
        </Link>

        {/* Desktop links */}
        <div className="ac-nav-desktop" style={{ gap: 4, flex: 1, alignItems: 'center' }}>
          <Link to="/marketplace" aria-current={marketActive ? 'page' : undefined} style={linkStyle(marketActive)}>
            <Icon name="store" size="md" /> Marketplace
          </Link>

          <div style={{ position: 'relative' }}>
            <button
              type="button" aria-haspopup="menu" aria-expanded={services}
              onClick={() => { setServices(s => !s); setAccount(false); }}
              style={linkStyle(servicesActive)}
            >
              Services <Icon name="chevronDown" size={15} />
            </button>
            {services && (
              <div role="menu" style={{ ...menuPanel, left: 0, width: 300 }}>
                {SERVICES.map(s => (
                  <Link key={s.to} to={s.to} role="menuitem" style={menuItem} className="ac-menu-item">
                    <span aria-hidden="true" style={{ width: 36, height: 36, borderRadius: T.radius, background: T.soft, color: T.green, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Icon name={s.icon} size="md" />
                    </span>
                    <span>
                      <span style={{ display: 'block', fontWeight: 600 }}>{s.label}</span>
                      <span style={{ display: 'block', fontSize: 12, color: T.muted }}>{s.desc}</span>
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <Link to="/help" aria-current={pathname === '/help' ? 'page' : undefined} style={linkStyle(pathname === '/help')}>Help</Link>
        </div>

        {/* Right side */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 'auto' }}>
          {user ? (
            <>
              <NotificationBell />
              <div className="ac-nav-desktop" style={{ position: 'relative' }}>
                <button
                  type="button" aria-haspopup="menu" aria-expanded={account} aria-label="Account menu"
                  onClick={() => { setAccount(a => !a); setServices(false); }}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '4px 10px 4px 4px', border: `1px solid ${T.border}`, borderRadius: 999, background: '#fff', cursor: 'pointer', fontFamily: 'inherit', fontSize: 14, color: T.text }}
                >
                  <span aria-hidden="true" style={{ width: 30, height: 30, borderRadius: '50%', background: T.green, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: 13 }}>{initial}</span>
                  <span style={{ maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 500 }}>{user.name}</span>
                  <Icon name="chevronDown" size={15} />
                </button>
                {account && (
                  <div role="menu" style={{ ...menuPanel, right: 0, width: 240 }}>
                    <div style={{ padding: '8px 12px 10px', borderBottom: `1px solid ${T.border}`, marginBottom: 4 }}>
                      <div style={{ fontWeight: 600 }}>{user.name}</div>
                      <div style={{ fontSize: 12, color: T.muted, overflowWrap: 'anywhere' }}>{user.agriConnectId || user.email}</div>
                    </div>
                    <Link to={portalPath} role="menuitem" style={menuItem} className="ac-menu-item"><Icon name={portalIconForRole(user.role)} size="md" color={T.mid} /> {portalLabel(user.role)}</Link>
                    <Link to="/account" role="menuitem" style={menuItem} className="ac-menu-item"><Icon name="user" size="md" color={T.mid} /> My Account</Link>
                    <button type="button" role="menuitem" onClick={goLogout} style={menuItem} className="ac-menu-item"><Icon name="logout" size="md" color={T.mid} /> Log out</button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="ac-nav-desktop" style={{ gap: 8, alignItems: 'center' }}>
              <Btn variant="quiet" onClick={openLogin}>Log in</Btn>
              <Btn variant="primary" onClick={openRegister}>Register</Btn>
            </div>
          )}

          <button
            type="button" className="ac-nav-toggle ac-btn ac-btn--md ac-btn--outline" aria-label={mobile ? 'Close menu' : 'Open menu'}
            aria-expanded={mobile} aria-controls="ac-mobile-menu" onClick={() => setMobile(m => !m)}
            style={{ padding: 8, minWidth: 44 }}
          >
            <Icon name={mobile ? 'close' : 'menu'} size="lg" />
          </button>
        </div>
      </nav>

      {/* Mobile menu */}
      {mobile && (
        <div id="ac-mobile-menu" className="ac-nav-mobile" style={{ borderTop: `1px solid ${T.border}`, background: '#fff', padding: '12px 20px 20px', maxHeight: 'calc(100vh - 64px)', overflowY: 'auto' }}>
          <Link to="/marketplace" style={{ ...menuItem, fontWeight: 600 }}><Icon name="store" size="lg" color={T.mid} /> Marketplace</Link>
          <div style={{ fontSize: 12, fontWeight: 600, color: T.muted, padding: '12px 12px 4px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Services</div>
          {SERVICES.map(s => <Link key={s.to} to={s.to} style={menuItem}><Icon name={s.icon} size="lg" color={T.mid} /> {s.label}</Link>)}
          <Link to="/help" style={menuItem}><Icon name="help" size="lg" color={T.mid} /> Help</Link>
          <div style={{ borderTop: `1px solid ${T.border}`, marginTop: 10, paddingTop: 12 }}>
            {user ? (
              <>
                <Link to={portalPath} style={menuItem}><Icon name={portalIconForRole(user.role)} size="lg" color={T.mid} /> {portalLabel(user.role)}</Link>
                <Link to="/account" style={menuItem}><Icon name="user" size="lg" color={T.mid} /> My Account</Link>
                <button type="button" onClick={goLogout} style={menuItem}><Icon name="logout" size="lg" color={T.mid} /> Log out</button>
              </>
            ) : (
              <div style={{ display: 'flex', gap: 10 }}>
                <Btn variant="secondary" style={{ flex: 1 }} onClick={() => { setMobile(false); openLogin(); }}>Log in</Btn>
                <Btn variant="primary" style={{ flex: 1 }} onClick={() => { setMobile(false); openRegister(); }}>Register</Btn>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

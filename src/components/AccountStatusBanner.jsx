// Site-wide strip shown to signed-in people whose account is not approved yet.
// Says exactly where they stand and what to do next; disappears on approval.
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { accessInfo } from '../lib/access';
import { Btn } from './ui';
import Icon from './ui/Icon';

const TONES = {
  info:   { bg: '#EDF2F7', border: '#C9D7E5', fg: '#2F5D8A' },
  warn:   { bg: '#FBF4E3', border: '#E6D3A0', fg: '#7A5208' },
  danger: { bg: '#FBEEEC', border: '#EFCBC6', fg: '#9B2C24' },
};

export default function AccountStatusBanner() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const a = accessInfo(user);
  if (!a.signedIn || a.approved || !a.info) return null;
  // On the account page the same information is shown in full; avoid doubling up.
  if (pathname === '/account') return null;
  const t = TONES[a.info.tone] || TONES.info;
  return (
    <div role="status" style={{ background: t.bg, borderBottom: `1px solid ${t.border}`, color: t.fg }}>
      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '9px 20px', display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <span aria-hidden="true"><Icon name={a.info.icon} size="lg" /></span>
        <div style={{ flex: 1, minWidth: 220, fontSize: 13, lineHeight: 1.5 }}>
          <strong>{a.info.title}.</strong> You can browse; transactions are locked until approval.
        </div>
        {a.info.cta && <Btn size="sm" variant="secondary" onClick={() => navigate(a.info.cta.to)}>{a.info.cta.label}</Btn>}
      </div>
    </div>
  );
}

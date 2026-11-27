import { Modal as UIModal, Tabs, InfoRow as UIInfoRow, Stars as UIStars } from '../ui';

import Icon from '../ui/Icon';
// Demo/sample data is only ever shown when explicitly enabled — never as a
// silent substitute for a failed API call. See P0 #10 (misleading mock
// fallbacks) in the fix backlog.

// Inline error banner used inside action modals (booking, lien, insurance)
// so a failed request is always visible to the user instead of silently
// proceeding to a fake success screen.
export const ErrorBanner = ({ message, onLogin }) => {
  if (!message) return null;
  const isAuthError = /unauthor/i.test(message) || /log ?in/i.test(message);
  return (
    <div style={{background:'#FBEEEC',border:'1px solid #EFCBC6',borderRadius:8,padding:'10px 12px',marginBottom:14,fontSize:12,color:'#9B2C24',display:'flex',alignItems:'center',justifyContent:'space-between',gap:10}}>
      <span><Icon name="warning" /> {isAuthError ? 'Please log in to continue — your session has expired or you are not signed in.' : message}</span>
      {isAuthError && onLogin && (
        <button onClick={onLogin} style={{background:'#9B2C24',color:'#fff',border:'none',borderRadius:6,padding:'5px 10px',fontSize:12,fontWeight:600,cursor:'pointer',whiteSpace:'nowrap'}}>Log In</button>
      )}
    </div>
  );
};

// Colors from theme.js + extras
export const amber = '#8A5A0B';

export const purple = '#2F5D8A';

// ─── DATA ─────────────────────────────────────────────────────────────────────


// ─── UTILITIES ─────────────────────────────────────────────────────────────────
// Shared primitives come from components/ui. This dialog is slightly wider by default.
export const Modal = (props) => <UIModal width={520} {...props} />;

export const StatusPill = ({ status }) => {
  const s = { active:{bg:'#EAF1EB',c:'#256B4A',l:'Active'}, lien:{bg:'#FBF4E3',c:'#8A5A0B',l:'Bank Lien'}, released:{bg:'#F2F5F1',c:'#66736B',l:'Released'}, booked:{bg:'#EDF2F7',c:'#2F5D8A',l:'Booked'}, available:{bg:'#EAF1EB',c:'#2E7D5B',l:'Available'}, full:{bg:'#FBEEEC',c:'#B3372E',l:'Full'} };
  const t = s[status]||s.active;
  return <span style={{background:t.bg,color:t.c,padding:'3px 10px',borderRadius:12,fontSize:12,fontWeight:600,whiteSpace:'nowrap'}}>{t.l}</span>;
};

export const Stars = UIStars;

// Shared with every request/confirmation flow (components/ui).
export const InfoRow = UIInfoRow;

// Shared tab strip (role=tablist, arrow-key navigation) lives in components/ui.
export const TabBar = (props) => <Tabs {...props} />;

export { inputStyle } from '../ui/formStyles';

// ─── RECEIPT DETAIL MODAL ─────────────────────────────────────────────────────
export const LIEN_LABEL = { released:'Lien cleared', rejected:'Application declined', withdrawn:'Application withdrawn', defaulted:'Lien defaulted' };

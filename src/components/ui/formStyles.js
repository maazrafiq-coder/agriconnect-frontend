// Shared form field styles (Phase 4). Prefer these over per-file copies.
import T from '../../theme';

export const inputStyle = {
  width: '100%', padding: '9px 12px', border: `1px solid ${T.borderStrong}`,
  borderRadius: 8, fontSize: 14, minHeight: 40, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box', background: '#fff', color: T.text,
};
export const labelStyle = { fontSize: 13, fontWeight: 500, color: T.text, marginBottom: 5, display: 'block' };

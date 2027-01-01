export { inputStyle, labelStyle } from '../ui/formStyles';

export function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-PK', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

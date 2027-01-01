// Shared by the buyer card and the laboratory view (Milestone 4A).
export const rs = (n) => `₨${Number(n || 0).toLocaleString('en-PK', { maximumFractionDigits: 2 })}`;
export const dt = (d) => (d ? new Date(d).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const dtm = (d) => (d ? new Date(d).toLocaleString('en-PK', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
// What each stored version means now. Only SENT and APPROVED are live; the rest is history.
export const QUOTE_STATUS = {
  SENT: 'Active - awaiting the buyer', APPROVED: 'Active - approved', SUPERSEDED: 'Replaced by a newer version',
  REJECTED: 'Declined by the buyer', EXPIRED: 'Expired', WITHDRAWN: 'Withdrawn',
};
export const isActiveQuote = (q) => q?.status === 'SENT' || q?.status === 'APPROVED';
// Most recent quotation (the API returns newest first).
export const latestQuote = (quotes = []) => (quotes.length ? [...quotes].sort((a, b) => b.version - a.version)[0] : null);

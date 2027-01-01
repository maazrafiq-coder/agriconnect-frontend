// Status vocabulary for transport requests (Phase 3 adds COMPLETED + DISPUTED).
export const TRANSPORT_STATUS = {
  REQUESTED:  { l: 'Awaiting quote',        bg: '#FBF4E3', c: '#8A5A0B' },
  QUOTED:     { l: 'Price under discussion', bg: '#EDF2F7', c: '#2F5D8A' },
  BOOKED:     { l: 'Booked',                bg: '#EAF1EB', c: '#2E7D5B' },
  PICKED_UP:  { l: 'Picked up',             bg: '#EDF2F7', c: '#0369A1' },
  IN_TRANSIT: { l: 'In transit',            bg: '#EDF2F7', c: '#0369A1' },
  DELIVERED:  { l: 'Delivered',             bg: '#EAF1EB', c: '#256B4A' },
  COMPLETED:  { l: 'Delivery acknowledged', bg: '#EAF1EB', c: '#1F5E3F' },
  DISPUTED:   { l: 'Under dispute',         bg: '#FBEEEC', c: '#9B2C24' },
  CANCELLED:  { l: 'Cancelled',             bg: '#F2F5F1', c: '#66736B' },
};

export const DISPUTE_CATEGORIES = [
  ['DAMAGED_CARGO', 'Damaged cargo'], ['SHORTAGE', 'Shortage / missing goods'], ['LATE_DELIVERY', 'Late delivery'],
  ['NOT_DELIVERED', 'Not delivered'], ['PRICE_MISMATCH', 'Price mismatch'], ['OTHER', 'Something else'],
];
export const categoryLabel = (c) => (DISPUTE_CATEGORIES.find(([k]) => k === c) || [null, c])[1];

// 409 = the price on the table changed under the user: tell them to refresh instead of retrying blindly.
export const STALE_MESSAGE = 'The price on the table changed while you were looking at it. Close this window and review the latest round.';
export function staleAware(fn, onStale) {
  return async (...args) => {
    try { return await fn(...args); } catch (e) {
      if (e?.status === 409) { onStale?.(); throw Object.assign(new Error(e.message && !/^Conflict/i.test(e.message) ? e.message : STALE_MESSAGE), { status: 409 }); }
      throw e;
    }
  };
}

export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('en-PK', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '');

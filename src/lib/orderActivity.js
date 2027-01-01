// Display helpers for the order activity trail (Milestone 5). The server decides which entries exist and what
// each person may see; this only formats them.
export const OUTCOME = {
  COMPLETED: { label: 'Completed', icon: 'success', bg: '#EAF1EB', c: '#1F5E3F' },
  PENDING:   { label: 'Pending',   icon: 'pending',   bg: '#FBF4E3', c: '#7A5208' },
  REJECTED:  { label: 'Rejected',  icon: 'warning', bg: '#FBEEEC', c: '#9B2C24' },
};
export const AREA_LABEL = { order: 'Order', invoice: 'Invoice', payment: 'Payment', warehouse: 'Warehouse', transport: 'Transport', lab: 'Laboratory' };

// "19 Dec 2026, 14:05" - the record's own time, shown in the viewer's local time zone.
export function activityStamp(at) {
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

// Optional area filter: 'all' or one area key.
export const filterActivity = (events = [], area = 'all') => (area === 'all' ? events : events.filter(e => e.area === area));
export const activityAreas = (events = []) => [...new Set(events.map(e => e.area))];

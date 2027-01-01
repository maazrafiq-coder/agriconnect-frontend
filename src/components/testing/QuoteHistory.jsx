import { useState } from 'react';
import T from '../../theme';
import QuoteSummary from './QuoteSummary';

// Every quotation version, newest first. The buyer's card already shows the latest one above, so it lists only the
// earlier versions (skipLatest); the laboratory sees them all. Versions are never overwritten by the server.
export default function QuoteHistory({ quotes = [], skipLatest = false }) {
  const [open, setOpen] = useState(false);
  const sorted = [...quotes].sort((a, b) => b.version - a.version);
  const rows = skipLatest ? sorted.slice(1) : sorted;
  if (!rows.length) return null;
  const what = skipLatest ? 'earlier quotations' : 'quotations';
  return (
    <div style={{ marginTop: 8 }}>
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} style={{ background: 'none', border: 0, padding: 0, color: T.tealText, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
        {open ? 'Hide' : 'Show'} {what} ({rows.length})
      </button>
      {open && rows.map(q => <QuoteSummary key={q.id} quote={q} showStatus />)}
    </div>
  );
}

import { useState } from 'react';
import { apiGetTestHistory } from '../../lib/api';
import T from '../../theme';
import { STATUS_COLORS as SC } from '../ui/statusColors';

const fmt = (d) => new Date(d).toLocaleString('en-PK', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// Loads the append-only status trail on demand: who changed the status, when, and why.
export default function TestRequestTimeline({ requestId }) {
  const [rows, setRows] = useState(null); const [err, setErr] = useState(false); const [open, setOpen] = useState(false);
  const toggle = () => {
    const next = !open; setOpen(next);
    if (next && rows === null) apiGetTestHistory(requestId).then(setRows).catch(() => setErr(true));
  };
  return (
    <div style={{ marginTop: 8 }}>
      <button type="button" onClick={toggle} aria-expanded={open} style={{ background: 'none', border: 0, padding: 0, color: T.tealText, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}>
        {open ? 'Hide' : 'Show'} status history
      </button>
      {open && (
        <ol style={{ listStyle: 'none', margin: '8px 0 0', padding: 0, fontSize: 13 }}>
          {err && <li style={{ color: T.dangerText }}>Could not load the history.</li>}
          {rows === null && !err && <li style={{ color: T.muted }}>Loading…</li>}
          {rows?.map(e => (
            <li key={e.id} style={{ padding: '3px 0' }}>
              <strong>{SC[String(e.to).toLowerCase()]?.l || e.to}</strong> · {fmt(e.at)} · {e.actorName || e.actorRole}{e.comment ? ` — ${e.comment}` : ''}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

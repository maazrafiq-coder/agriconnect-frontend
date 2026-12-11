import { useState } from 'react';
import T from '../../theme';
import { apiShareTestResults } from '../../lib/api';

// Buyer: the lab's results for this request, plus the opt-in to share them with the seller.
export default function BuyerResults({ request, onChanged }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const closed = ['cancelled', 'seller_rejected', 'lab_rejected'].includes(request.status);
  const done = request.status === 'completed';
  const toggle = async (e) => {
    setBusy(true); setErr('');
    try { await apiShareTestResults(request.id, e.target.checked); onChanged?.(); } catch (x) { setErr(x.message || 'Could not update'); } finally { setBusy(false); }
  };
  if (!request.hasSeller || closed) return done && request.results.length ? <ResultsTable rows={request.results} /> : null;
  return (
    <div style={{ marginTop: 8 }}>
      {done && request.results.length > 0 && <ResultsTable rows={request.results} />}
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, marginTop: 8 }}>
        <input type="checkbox" checked={request.shareResultsWithSeller} disabled={busy} onChange={toggle} />
        Share the results with the seller
      </label>
      {err && <div role="alert" style={{ color: T.dangerText, fontSize: 13 }}>{err}</div>}
    </div>
  );
}

export function ResultsTable({ rows, title = 'Results' }) {
  return (
    <div style={{ marginTop: 8, fontSize: 13 }}>
      <div style={{ fontWeight: 600, marginBottom: 4 }}>{title}</div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <tbody>
          {rows.map(r => (
            <tr key={r.metricId || r.name}><td style={{ padding: '2px 0' }}>{r.name}</td><td style={{ textAlign: 'right', fontWeight: 600 }}>{r.value}{r.unit ? ` ${r.unit}` : ''}</td><td style={{ paddingLeft: 10, color: T.muted }}>{r.remark || ''}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

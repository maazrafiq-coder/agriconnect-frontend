// Laboratory: when it arranges the sample, it decides here how the sample is collected.
import { useState } from 'react';
import { Btn } from '../ui';
import T from '../../theme';
import { apiSetSampleMethod } from '../../lib/api';

const OPEN = ['REQUESTED', 'QUOTED', 'QUOTE_REJECTED', 'QUOTE_EXPIRED', 'ASSIGNED'];
// Shared with the "needs attention" list.
export const needsSampleMethod = (r) => r.sampleArrangedBy === 'LAB' && !r.sampleMethod && OPEN.includes(r.status);

export default function LabSampleMethod({ request: r, onChanged }) {
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (r.sampleArrangedBy !== 'LAB' || !OPEN.includes(r.status) || r.sampleTransport) return null;
  if (r.sampleMethod && !changing) return <Btn variant="ghost" size="sm" onClick={() => setChanging(true)}>Change collection method</Btn>;
  const choose = async (method) => {
    setBusy(true); setError('');
    try { await apiSetSampleMethod(r.id, method); setChanging(false); onChanged?.(); }
    catch (e) { setError(e?.message || 'Could not save your choice.'); }
    finally { setBusy(false); }
  };
  return (
    <div role="group" aria-label="How will you collect the sample?" style={{ marginTop: 8, fontWeight: 400 }}>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>How will you collect the sample?</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Btn size="sm" variant="secondary" disabled={busy} onClick={() => choose('SELF')}>Our own staff</Btn>
        <Btn size="sm" variant="secondary" disabled={busy} onClick={() => choose('TRANSPORT')}>Request a transport service</Btn>
      </div>
      <div style={{ fontSize: 12, color: T.muted, marginTop: 4 }}>The requester and seller are told. Transport is booked after the quotation is approved.</div>
      {error && <div role="alert" style={{ fontSize: 12, color: T.dangerText, marginTop: 4 }}>{error}</div>}
    </div>
  );
}

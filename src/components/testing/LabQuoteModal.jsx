import { useState, useEffect } from 'react';
import { Btn, Modal, ModalFooter, LoadingState } from '../ui';
import { inputStyle } from '../ui/formStyles';
import T from '../../theme';
import { apiLabQuoteDraft, apiLabSendQuote } from '../../lib/api';
import { rs } from './quoteFormat';
import SampleArrangement from './SampleArrangement';

const lbl = { fontSize: 12, fontWeight: 600, color: T.muted, display: 'block', marginBottom: 4 };

// Laboratory: price each requested test, set validity, send to the buyer for approval.
// Pre-filled from the lab's own indicative prices (those are never shown to buyers or sellers).
export default function LabQuoteModal({ request, onClose, onSent }) {
  const [draft, setDraft] = useState(null); const [prices, setPrices] = useState({});
  const [other, setOther] = useState(''); const [otherLabel, setOtherLabel] = useState('');
  const [days, setDays] = useState('7'); const [turnaround, setTurnaround] = useState('');
  const [note, setNote] = useState(''); const [reason, setReason] = useState('');
  const revising = (request.quotes || []).length > 0; // earlier versions stay in the history
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');

  useEffect(() => {
    let live = true;
    apiLabQuoteDraft(request.id).then(d => {
      if (!live) return;
      setDraft(d); setDays(String(d.defaultValidDays || 7));
      setPrices(Object.fromEntries(d.lines.map(l => [l.metricId, l.price == null ? '' : String(l.price)])));
    }).catch(e => live && setErr(e.message || 'Could not load the request'));
    return () => { live = false; };
  }, [request.id]);

  const num = (v) => (v === '' || v == null ? NaN : Number(v));
  const subtotal = draft ? draft.lines.reduce((a, l) => a + (Number.isFinite(num(prices[l.metricId])) ? num(prices[l.metricId]) : 0), 0) : 0;
  const otherN = other === '' ? 0 : num(other);
  const total = subtotal + (Number.isFinite(otherN) ? otherN : 0);
  const complete = draft && draft.lines.every(l => Number.isFinite(num(prices[l.metricId])) && num(prices[l.metricId]) >= 0);
  const valid = complete && Number.isFinite(otherN) && otherN >= 0 && total > 0 && Number(days) >= 1 && Number(days) <= (draft.maxValidDays || 90);

  const send = async () => {
    setBusy(true); setErr('');
    try {
      await apiLabSendQuote(request.id, {
        lines: draft.lines.map(l => ({ metricId: l.metricId, price: num(prices[l.metricId]) })),
        otherCharges: otherN || undefined, otherChargesLabel: otherLabel.trim() || undefined,
        validDays: Number(days), turnaroundDays: turnaround === '' ? undefined : Number(turnaround), note: note.trim() || undefined,
        revisionReason: revising ? reason.trim() || undefined : undefined,
      });
      onSent();
    } catch (e) { setErr(e.message || 'Could not send the quotation'); } finally { setBusy(false); }
  };

  return (
    <Modal title={`Quotation for ${request.requestNumber || 'request'}`} onClose={onClose} width={560}>
      {!draft && !err && <LoadingState label="Loading…" />}
      {draft && (
        <div>
          <p style={{ fontSize: 13, color: T.muted, marginTop: 0 }}>Price each test. The buyer sees this quotation and must approve it before sampling starts. The seller never sees prices.</p>
          <div style={{ background: T.surface, borderRadius: 8, padding: '8px 12px', marginBottom: 12 }}>
            <SampleArrangement by={request.sampleArrangedBy} method={request.sampleMethod} transporter={request.sampleTransporter?.companyName} pickup={request.sampleLocation} />
            {request.sampleArrangedBy === 'LAB' && <div style={{ fontSize: 12, color: T.muted, marginTop: 4 }}>Add any collection cost under Other charge.</div>}
          </div>
          {draft.lines.map(l => (
            <div key={l.metricId} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <label htmlFor={`q-${l.metricId}`} style={{ flex: 1, fontSize: 14 }}>{l.name}{l.unit ? ` (${l.unit})` : ''}</label>
              <input id={`q-${l.metricId}`} aria-label={`Price for ${l.name}`} type="number" min="0" step="0.01" style={{ ...inputStyle, width: 130 }} value={prices[l.metricId] ?? ''} onChange={e => setPrices(p => ({ ...p, [l.metricId]: e.target.value }))} />
            </div>
          ))}
          <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
            <div style={{ flex: 1 }}><label style={lbl} htmlFor="q-ol">Other charge (optional)</label><input id="q-ol" style={inputStyle} placeholder="e.g. Sample collection / travel" value={otherLabel} onChange={e => setOtherLabel(e.target.value)} /></div>
            <div style={{ width: 130 }}><label style={lbl} htmlFor="q-o">Amount</label><input id="q-o" type="number" min="0" step="0.01" style={inputStyle} value={other} onChange={e => setOther(e.target.value)} /></div>
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
            <div style={{ flex: 1 }}><label style={lbl} htmlFor="q-days">Valid for (days)</label><input id="q-days" type="number" min="1" max={draft.maxValidDays} style={inputStyle} value={days} onChange={e => setDays(e.target.value)} /></div>
            <div style={{ flex: 1 }}><label style={lbl} htmlFor="q-tat">Report turnaround (days, optional)</label><input id="q-tat" type="number" min="0" style={inputStyle} value={turnaround} onChange={e => setTurnaround(e.target.value)} /></div>
          </div>
          {revising && (<>
            <label style={{ ...lbl, marginTop: 12 }} htmlFor="q-reason">Reason for this revision (optional, shown to the buyer)</label>
            <input id="q-reason" style={inputStyle} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} />
          </>)}
          <label style={{ ...lbl, marginTop: 12 }} htmlFor="q-note">Note to the buyer (optional)</label>
          <textarea id="q-note" style={{ ...inputStyle, minHeight: 56 }} value={note} onChange={e => setNote(e.target.value)} />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, marginTop: 12 }}><span>Total</span><span data-testid="quote-total">{rs(total)}</span></div>
        </div>
      )}
      {err && <div role="alert" style={{ color: T.dangerText, fontSize: 13, marginTop: 8 }}>{err}</div>}
      <ModalFooter><Btn variant="secondary" onClick={onClose}>Cancel</Btn><Btn disabled={!valid || busy} onClick={send}>{busy ? 'Sending…' : 'Send quotation to buyer'}</Btn></ModalFooter>
    </Modal>
  );
}

import { useState, useEffect, useCallback } from 'react';
import { Card, Btn, Modal, ModalFooter, LoadingState, ErrorState, EmptyState, StatusBadge } from '../ui';
import { inputStyle } from '../ui/formStyles';
import T from '../../theme';
import { apiSellerGetTestRequests, apiSellerAcceptTest, apiSellerRejectTest, apiGetTestingReportFile } from '../../lib/api';
import { ResultsTable } from '../testing/BuyerResults';
import SampleArrangement from '../testing/SampleArrangement';
import AttachmentPreview from '../ui/AttachmentPreview';

const lbl = { fontSize: 12, fontWeight: 600, color: T.muted, display: 'block', marginBottom: 6 };
const when = (d) => (d ? new Date(d).toLocaleString('en-PK', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
const toLocalInput = (d) => { if (!d) return ''; const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };

function AcceptModal({ req, onClose, onDone }) {
  const [ok, setOk] = useState(false);
  const [location, setLocation] = useState(req.proposed.location || '');
  const [date, setDate] = useState(toLocalInput(req.proposed.date));
  const [qty, setQty] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const submit = async () => {
    setBusy(true); setErr('');
    try {
      await apiSellerAcceptTest(req.id, {
        availabilityConfirmed: true, location: location.trim() || undefined,
        scheduledDate: date ? new Date(date).toISOString() : undefined,
        availableQty: qty === '' ? undefined : Number(qty), note: note.trim() || undefined,
      });
      onDone();
    } catch (e) { setErr(e.message || 'Could not confirm'); } finally { setBusy(false); }
  };
  return (
    <Modal title={`Confirm ${req.requestNumber}`} onClose={onClose}>
      <p style={{ fontSize: 13, color: T.muted, marginTop: 0 }}>After you confirm, the request is sent to the laboratory. You can propose a different location or time if the buyer's suggestion does not suit you.</p>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14, marginBottom: 12 }}>
        <input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} /> The product is available for sampling and testing
      </label>
      <label style={lbl} htmlFor="sa-loc">Sample collection location</label>
      <input id="sa-loc" style={inputStyle} value={location} onChange={e => setLocation(e.target.value)} />
      <label style={{ ...lbl, marginTop: 12 }} htmlFor="sa-date">Date and time</label>
      <input id="sa-date" type="datetime-local" style={inputStyle} value={date} onChange={e => setDate(e.target.value)} />
      <label style={{ ...lbl, marginTop: 12 }} htmlFor="sa-qty">Quantity available for sampling (optional)</label>
      <input id="sa-qty" type="number" min="0" style={inputStyle} value={qty} onChange={e => setQty(e.target.value)} />
      <label style={{ ...lbl, marginTop: 12 }} htmlFor="sa-note">Note for the buyer and laboratory (optional)</label>
      <textarea id="sa-note" style={{ ...inputStyle, minHeight: 56 }} value={note} onChange={e => setNote(e.target.value)} />
      {err && <div role="alert" style={{ color: T.dangerText, fontSize: 13, marginTop: 8 }}>{err}</div>}
      <ModalFooter><Btn variant="secondary" onClick={onClose}>Cancel</Btn><Btn disabled={!ok || busy} onClick={submit}>{busy ? 'Sending…' : 'Confirm and send to laboratory'}</Btn></ModalFooter>
    </Modal>
  );
}

function RejectModal({ req, onClose, onDone }) {
  const [reason, setReason] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const submit = async () => { setBusy(true); setErr(''); try { await apiSellerRejectTest(req.id, reason.trim()); onDone(); } catch (e) { setErr(e.message || 'Could not reject'); } finally { setBusy(false); } };
  return (
    <Modal title={`Decline ${req.requestNumber}`} onClose={onClose}>
      <label style={lbl} htmlFor="sr-reason">Reason (the buyer will see this)</label>
      <textarea id="sr-reason" style={{ ...inputStyle, minHeight: 80 }} value={reason} onChange={e => setReason(e.target.value)} />
      {err && <div role="alert" style={{ color: T.dangerText, fontSize: 13, marginTop: 8 }}>{err}</div>}
      <ModalFooter><Btn variant="secondary" onClick={onClose}>Cancel</Btn><Btn variant="danger" disabled={reason.trim().length < 3 || busy} onClick={submit}>Decline request</Btn></ModalFooter>
    </Modal>
  );
}

// Seller: test requests on my listings. Shows NO laboratory pricing - the API never sends any.
export function SellerTestingTab({ onChanged, onLoaded }) {
  const [rows, setRows] = useState([]); const [state, setState] = useState('loading');
  const [accept, setAccept] = useState(null); const [reject, setReject] = useState(null);
  const [preview, setPreview] = useState(null);
  const load = useCallback(() => {
    setState('loading');
    apiSellerGetTestRequests().then(d => { const list = Array.isArray(d) ? d : []; setRows(list); setState('ready'); onLoaded?.(list.map(x => x.id)); }).catch(() => setState('error'));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);
  const done = () => { setAccept(null); setReject(null); load(); onChanged?.(); };
  return (
    <div>
      <h2 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 600, color: T.green }}>Quality test requests</h2>
      <p style={{ fontSize: 13, color: T.muted, margin: '0 0 16px' }}>Buyers can ask for a laboratory test on your listings. Confirm availability and the sample arrangements; only then does the laboratory receive the request.</p>
      {state === 'loading' && <LoadingState label="Loading test requests…" />}
      {state === 'error' && <ErrorState message="Could not load test requests." onRetry={load} />}
      {state === 'ready' && rows.length === 0 && <EmptyState icon="lab" title="No test requests yet" />}
      {state === 'ready' && rows.map(r => (
        <div key={r.id} data-focus-id={r.id}><Card style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 13, color: T.green }}>{r.requestNumber}</div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>{r.product?.name}{r.product?.variety ? ` · ${r.product.variety}` : ''}</div>
              <div style={{ fontSize: 13, color: T.muted }}>Buyer: {r.buyer.name}{r.buyer.city ? `, ${r.buyer.city}` : ''}{r.laboratory ? ` · Lab: ${r.laboratory.name}` : ''}</div>
            </div>
            <StatusBadge status={r.status.toLowerCase()} />
          </div>
          <div style={{ fontSize: 13, marginTop: 8 }}><strong>Tests:</strong> {r.metrics.map(m => m.name).join(', ')}</div>
          <div style={{ fontSize: 13 }}><strong>Buyer proposes:</strong> {r.proposed.location} · {when(r.proposed.date)}</div>
          <SampleArrangement by={r.sampleArrangement?.arrangedBy} method={r.sampleArrangement?.method} transporter={r.sampleArrangement?.transporter} transport={r.sampleTransport} />
          {r.buyerNotes && <div style={{ fontSize: 13, color: T.muted }}>Buyer note: {r.buyerNotes}</div>}
          {r.confirmed && <div style={{ fontSize: 13, color: T.tealText }}>Confirmed: {r.confirmed.location} · {when(r.confirmed.date)}</div>}
          {r.rejectReason && <div style={{ fontSize: 13, color: T.dangerText }}>You declined: {r.rejectReason}</div>}
          {r.results && (
            <div>
              <ResultsTable rows={r.results.metrics} title={`Test results (shared by the buyer)${r.results.version > 1 ? ' - corrected by the laboratory' : ''}`} />
              {r.results.hasReportFile && <Btn size="sm" variant="secondary" style={{ marginTop: 8 }} onClick={() => setPreview(r)}>View lab report</Btn>}
            </div>
          )}
          {r.status === 'COMPLETED' && !r.results && <div style={{ fontSize: 13, color: T.muted }}>Test completed. The buyer has not shared the results with you.</div>}
          {r.status === 'AWAITING_SELLER' && (
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <Btn size="sm" onClick={() => setAccept(r)}>Confirm availability</Btn>
              <Btn size="sm" variant="secondary" onClick={() => setReject(r)}>Decline</Btn>
            </div>
          )}
        </Card></div>
      ))}
      {preview && <AttachmentPreview load={() => apiGetTestingReportFile(preview.id)} onClose={() => setPreview(null)} />}
      {accept && <AcceptModal req={accept} onClose={() => setAccept(null)} onDone={done} />}
      {reject && <RejectModal req={reject} onClose={() => setReject(null)} onDone={done} />}
    </div>
  );
}

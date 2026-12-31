import { useState, useEffect, useMemo } from 'react';
import { Modal, ModalFooter, Btn, LoadingState } from '../ui';
import { inputStyle } from '../ui/formStyles';
import T from '../../theme';
import { apiGetTestOptions, apiRequestProductTest } from '../../lib/api';
import useRequestId from '../../lib/useRequestId';
import { SampleArrangementFields, NO_ARRANGEMENT, arrangementChosen, arrangementPayload } from './SampleArrangement';

const lbl = { fontSize: 12, fontWeight: 600, color: T.muted, display: 'block', marginBottom: 6 };
// datetime-local needs "YYYY-MM-DDTHH:mm" in local time
const minLocal = () => { const d = new Date(Date.now() + 3600_000); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

// Buyer: pick crop/stage → laboratory → metrics → proposed sample arrangements.
// The request goes to the SELLER first; the laboratory only receives it once the seller confirms.
export default function ProductTestRequestFlow({ product, onClose, onDone }) {
  const [opts, setOpts] = useState(null);
  const [error, setError] = useState('');
  const [cropId, setCropId] = useState('');
  const [stageId, setStageId] = useState('');
  const [agencyId, setAgencyId] = useState('');
  const [metricIds, setMetricIds] = useState([]);
  const [location, setLocation] = useState('');
  const [when, setWhen] = useState('');
  const [notes, setNotes] = useState('');
  const [share, setShare] = useState(false);
  const [sample, setSample] = useState(NO_ARRANGEMENT);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(null);

  const sig = JSON.stringify([product.id, cropId, stageId, agencyId, metricIds, location, when, notes, share, sample]);
  const requestKey = useRequestId(sig);

  useEffect(() => {
    let live = true; setError('');
    apiGetTestOptions(product.id, cropId || undefined, stageId || undefined)
      .then(o => {
        if (!live) return; setOpts(o);
        if (!cropId && o.crops.length === 1) setCropId(o.crops[0].id);
      })
      .catch(e => live && setError(e.message || 'Could not load testing options'));
    return () => { live = false; };
  }, [product.id, cropId, stageId]);

  const crop = opts?.crops.find(c => c.id === cropId);
  const lab = opts?.labs.find(l => l.agencyId === agencyId);
  // changing crop/stage can remove a lab or metric: drop selections that are no longer offered
  useEffect(() => {
    if (!opts) return;
    if (agencyId && !lab) { setAgencyId(''); setMetricIds([]); }
    else if (lab) setMetricIds(ids => ids.filter(id => lab.metrics.some(m => m.id === id)));
  }, [opts]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (id) => setMetricIds(ids => ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id]);
  const valid = cropId && agencyId && metricIds.length > 0 && arrangementChosen(sample) && location.trim().length >= 3 && when && new Date(when) > new Date();

  const submit = async () => {
    setBusy(true); setError('');
    try {
      const r = await apiRequestProductTest({
        productId: product.id, cropId, stageId: stageId || undefined, agencyId, metricIds,
        sampleLocation: location.trim(), preferredDate: new Date(when).toISOString(), notes: notes.trim() || undefined, shareResultsWithSeller: share, ...arrangementPayload(sample),
      }, requestKey());
      setSent(r); onDone?.(r);
    } catch (e) { setError(e.message || 'Could not send the request'); } finally { setBusy(false); }
  };

  if (sent) {
    return (
      <Modal title="Test request sent" onClose={onClose}>
        <p style={{ fontSize: 14 }}>Your request <strong>{sent.requestNumber}</strong> has been sent to the seller of <strong>{product.name}</strong>.</p>
        <ol style={{ fontSize: 13, color: T.muted, paddingLeft: 18, lineHeight: 1.6 }}>
          <li>The seller confirms availability and the sample collection arrangements.</li>
          <li>Only then is the request forwarded to {lab?.name || 'the laboratory'}, which will quote its price to you.</li>
          <li>You can follow every step under Buyer Portal → Testing.</li>
        </ol>
        <ModalFooter><Btn onClick={onClose}>Done</Btn></ModalFooter>
      </Modal>
    );
  }

  return (
    <Modal title="Request quality test" onClose={onClose} width={620}>
      <p style={{ fontSize: 13, color: T.muted, marginTop: 0 }}>For <strong>{product.name}</strong>. The seller confirms the sample arrangements first; the laboratory then quotes its price to you.</p>
      {!opts && !error && <LoadingState label="Loading testing options…" />}
      {error && <div role="alert" style={{ color: T.dangerText, fontSize: 13, marginBottom: 10 }}>{error}</div>}
      {opts && (<>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 12 }}>
          <div><label style={lbl} htmlFor="tr-crop">Crop</label>
            <select id="tr-crop" style={inputStyle} value={cropId} onChange={e => { setCropId(e.target.value); setStageId(''); setAgencyId(''); setMetricIds([]); }}>
              <option value="">Select crop…</option>{opts.crops.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></div>
          <div><label style={lbl} htmlFor="tr-stage">Product stage / condition</label>
            <select id="tr-stage" style={inputStyle} value={stageId} onChange={e => setStageId(e.target.value)} disabled={!crop}>
              <option value="">{opts.product.stage ? `As listed (${String(opts.product.stage).replace(/_/g, ' ').toLowerCase()})` : 'Not specified'}</option>
              {crop?.stages.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select></div>
        </div>

        {opts.crops.length === 0 && (
          <div role="alert" style={{ fontSize: 13, color: T.warnText, marginTop: 10 }}>
            No crops are set up for testing yet, so a test cannot be requested for this listing. Please contact AgriConnect support.
          </div>
        )}

        {cropId && (
          <fieldset style={{ border: 0, padding: 0, margin: '16px 0 0' }}>
            <legend style={lbl}>Laboratory</legend>
            {opts.labs.length === 0 && <div style={{ fontSize: 13, color: T.muted }}>No laboratory currently offers tests for this crop{stageId ? ' and stage' : ''}.</div>}
            {opts.labs.map(l => (
              <label key={l.agencyId} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', border: `2px solid ${agencyId === l.agencyId ? T.green : T.border}`, borderRadius: 10, padding: 12, marginBottom: 8, cursor: 'pointer' }}>
                <input type="radio" name="lab" checked={agencyId === l.agencyId} onChange={() => { setAgencyId(l.agencyId); setMetricIds([]); }} />
                <span><strong style={{ color: T.green }}>{l.name}</strong>{l.isVerified ? ' · Verified' : ''}
                  <span style={{ display: 'block', fontSize: 12, color: T.muted }}>{l.city}, {l.province} · {l.metrics.length} tests available</span></span>
              </label>
            ))}
          </fieldset>
        )}

        {lab && (
          <fieldset style={{ border: 0, padding: 0, margin: '12px 0 0' }}>
            <legend style={lbl}>Quality metrics to test</legend>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))', gap: 6 }}>
              {lab.metrics.map(m => (
                <label key={m.id} style={{ fontSize: 13, display: 'flex', gap: 6, alignItems: 'center' }}>
                  <input type="checkbox" checked={metricIds.includes(m.id)} onChange={() => toggle(m.id)} />{m.name}{m.unit ? ` (${m.unit})` : ''}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {lab && (<>
          <SampleArrangementFields value={sample} onChange={setSample} labName={lab.name} labAddress={lab.sampleAddress} labGps={lab.gpsCoordinates} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 12, marginTop: 16 }}>
            <div><label style={lbl} htmlFor="tr-loc">Proposed sample collection location</label>
              <input id="tr-loc" style={inputStyle} value={location} onChange={e => setLocation(e.target.value)} placeholder="Address or warehouse" /></div>
            <div><label style={lbl} htmlFor="tr-when">Preferred date and time</label>
              <input id="tr-when" type="datetime-local" min={minLocal()} style={inputStyle} value={when} onChange={e => setWhen(e.target.value)} /></div>
          </div>
          <label style={{ ...lbl, marginTop: 12 }} htmlFor="tr-notes">Additional instructions (optional)</label>
          <textarea id="tr-notes" style={{ ...inputStyle, minHeight: 60 }} value={notes} onChange={e => setNotes(e.target.value)} />
          <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13, marginTop: 12 }}>
            <input type="checkbox" checked={share} onChange={e => setShare(e.target.checked)} />
            <span>Share the test results with the seller once they are ready (you can change this later)</span>
          </label>
        </>)}
      </>)}
      <ModalFooter>
        <Btn variant="secondary" onClick={onClose}>Cancel</Btn>
        <Btn onClick={submit} disabled={!valid || busy}>{busy ? 'Sending…' : 'Send to seller'}</Btn>
      </ModalFooter>
    </Modal>
  );
}

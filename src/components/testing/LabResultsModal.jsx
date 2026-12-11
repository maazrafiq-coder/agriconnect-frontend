import { useState } from 'react';
import { Btn, Modal, ModalFooter } from '../ui';
import { inputStyle } from '../ui/formStyles';
import T from '../../theme';
import { apiLabSaveResults } from '../../lib/api';

// Laboratory: one result per requested test. Can be saved in several visits; report submission needs all of them.
export default function LabResultsModal({ request, onClose, onSaved }) {
  const metrics = request.requestedMetrics || [];
  const prior = Object.fromEntries((request.results || []).map(r => [r.metricId, r]));
  const [vals, setVals] = useState(Object.fromEntries(metrics.map(m => [m.id, { value: prior[m.id]?.value ?? '', remark: prior[m.id]?.remark ?? '' }])));
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const set = (id, k, v) => setVals(p => ({ ...p, [id]: { ...p[id], [k]: v } }));
  const filled = metrics.filter(m => String(vals[m.id].value).trim() !== '');
  const save = async () => {
    setBusy(true); setErr('');
    try { await apiLabSaveResults(request.id, filled.map(m => ({ metricId: m.id, value: String(vals[m.id].value).trim(), remark: vals[m.id].remark.trim() || undefined }))); onSaved(); }
    catch (e) { setErr(e.message || 'Could not save the results'); } finally { setBusy(false); }
  };
  return (
    <Modal title={`Results for ${request.requestNumber || 'request'}`} onClose={onClose} width={560}>
      <p style={{ fontSize: 13, color: T.muted, marginTop: 0 }}>Enter the measured value for each test. You can save and come back; every test needs a result before the report can be submitted.</p>
      {metrics.map(m => (
        <div key={m.id} style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
          <label htmlFor={`res-${m.id}`} style={{ flex: 1, fontSize: 14 }}>{m.name}{m.unit ? ` (${m.unit})` : ''}</label>
          <input id={`res-${m.id}`} aria-label={`Result for ${m.name}`} style={{ ...inputStyle, width: 110 }} value={vals[m.id].value} onChange={e => set(m.id, 'value', e.target.value)} />
          <input aria-label={`Remark for ${m.name}`} placeholder="Remark" style={{ ...inputStyle, width: 150 }} value={vals[m.id].remark} onChange={e => set(m.id, 'remark', e.target.value)} />
        </div>
      ))}
      {err && <div role="alert" style={{ color: T.dangerText, fontSize: 13, marginTop: 8 }}>{err}</div>}
      <ModalFooter><Btn variant="secondary" onClick={onClose}>Cancel</Btn><Btn disabled={busy || filled.length === 0} onClick={save}>{busy ? 'Saving…' : `Save results (${filled.length}/${metrics.length})`}</Btn></ModalFooter>
    </Modal>
  );
}

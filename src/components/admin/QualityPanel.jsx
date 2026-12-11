import { useState, useEffect, useCallback } from 'react';
import { Card, Btn, Badge, Modal, ModalFooter, Tabs } from '../ui';
import { inputStyle } from './shared';
import T from '../../theme';
import { notify } from '../../lib/notify';
import {
  apiAdminGetCrops, apiAdminCreateCrop, apiAdminUpdateCrop, apiAdminCreateStage, apiAdminUpdateStage, apiAdminSetCropMetrics,
  apiAdminGetMetrics, apiAdminCreateMetric, apiAdminUpdateMetric, apiAdminReviewMetric, apiAdminMergeMetric, apiAdminSeedQuality,
} from '../../lib/api';

const lbl = { fontSize: 12, fontWeight: 600, color: T.muted, display: 'block', marginBottom: 6 };
const STATUS = { PENDING_REVIEW: ['Pending', 'gold'], APPROVED: ['Approved', 'green'], REJECTED: ['Rejected', 'red'], CHANGES_REQUESTED: ['Changes requested', 'gold'] };

// Approve (with standardised name/unit) / request changes / reject.
function ReviewModal({ metric, onClose, onDone }) {
  const [f, setF] = useState({ name: metric.name, unit: metric.unit || '', valueType: metric.valueType, note: '' });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  // Milestone 6B: link to more crops on approval, or merge a duplicate into an existing metric.
  const [crops, setCrops] = useState([]); const [approved, setApproved] = useState([]);
  const [cropIds, setCropIds] = useState([]); const [target, setTarget] = useState('');
  useEffect(() => {
    apiAdminGetCrops().then(c => setCrops(Array.isArray(c) ? c : [])).catch(() => {});
    apiAdminGetMetrics('APPROVED').then(m => setApproved((Array.isArray(m) ? m : []).filter(x => x.valueType === metric.valueType))).catch(() => {});
  }, [metric.valueType]);
  const run = async (action) => {
    setBusy(true); setErr('');
    try {
      if (action === 'merge') await apiAdminMergeMetric(metric.id, target, f.note.trim());
      else await apiAdminReviewMetric(metric.id, action, action === 'approve'
        ? { name: f.name, valueType: f.valueType, unit: f.valueType === 'QUANTITATIVE' ? f.unit : undefined, note: f.note || undefined, cropIds: cropIds.length ? cropIds : undefined }
        : { note: f.note });
      onDone();
    } catch (e) { setErr(e.message || 'Failed'); } finally { setBusy(false); }
  };
  return (
    <Modal title={`Review: ${metric.name}`} onClose={onClose} width={520}>
      <p style={{ fontSize: 13, color: T.muted, marginTop: 0 }}>Proposed by {metric.submittedByName || 'a laboratory'}{metric.description ? ` — “${metric.description}”` : ''}. Set the standardised name and unit before approving.</p>
      <label style={lbl} htmlFor="rv-name">Standardised name</label>
      <input id="rv-name" style={inputStyle} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />
      <label style={{ ...lbl, marginTop: 12 }} htmlFor="rv-type">Type</label>
      <select id="rv-type" style={inputStyle} value={f.valueType} onChange={e => setF({ ...f, valueType: e.target.value })}>
        <option value="QUANTITATIVE">Quantitative</option><option value="QUALITATIVE">Qualitative</option>
      </select>
      {f.valueType === 'QUANTITATIVE' && (<><label style={{ ...lbl, marginTop: 12 }} htmlFor="rv-unit">Measurement unit</label>
        <input id="rv-unit" style={inputStyle} value={f.unit} onChange={e => setF({ ...f, unit: e.target.value })} /></>)}
      {crops.length > 0 && (
        <fieldset style={{ border: `1px solid ${T.border}`, borderRadius: 8, marginTop: 12, padding: '8px 12px' }}>
          <legend style={{ fontSize: 12, fontWeight: 600, color: T.muted }}>Also suggest for these crops (optional)</legend>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', gap: 2, maxHeight: 110, overflowY: 'auto' }}>
            {crops.map(c => (
              <label key={c.id} style={{ fontSize: 13, display: 'flex', gap: 6, alignItems: 'center' }}>
                <input type="checkbox" checked={cropIds.includes(c.id)} onChange={() => setCropIds(ids => (ids.includes(c.id) ? ids.filter(x => x !== c.id) : [...ids, c.id]))} />{c.name}
              </label>
            ))}
          </div>
          <div style={{ fontSize: 12, color: T.muted, marginTop: 4 }}>Crops where the laboratory already offers it are linked automatically.</div>
        </fieldset>
      )}
      {approved.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <label style={lbl} htmlFor="rv-merge">Already exists under another name? Merge into</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <select id="rv-merge" style={inputStyle} value={target} onChange={e => setTarget(e.target.value)}>
              <option value="">- Choose an approved metric -</option>
              {approved.map(m => <option key={m.id} value={m.id}>{m.name}{m.unit ? ` (${m.unit})` : ''}</option>)}
            </select>
            <Btn variant="secondary" disabled={busy || !target} onClick={() => run('merge')}>Merge</Btn>
          </div>
        </div>
      )}
      <label style={{ ...lbl, marginTop: 12 }} htmlFor="rv-note">Note to laboratory (required to reject or request changes)</label>
      <textarea id="rv-note" style={{ ...inputStyle, minHeight: 60 }} value={f.note} onChange={e => setF({ ...f, note: e.target.value })} />
      {err && <div role="alert" style={{ color: T.dangerText, fontSize: 13, marginTop: 8 }}>{err}</div>}
      <ModalFooter>
        <Btn variant="danger" disabled={busy || !f.note.trim()} onClick={() => run('reject')}>Reject</Btn>
        <Btn variant="secondary" disabled={busy || !f.note.trim()} onClick={() => run('request-changes')}>Request changes</Btn>
        <Btn disabled={busy || f.name.trim().length < 2} onClick={() => run('approve')}>Approve</Btn>
      </ModalFooter>
    </Modal>
  );
}

function MetricsTab({ onChanged }) {
  const [rows, setRows] = useState([]); const [filter, setFilter] = useState('PENDING_REVIEW');
  const [review, setReview] = useState(null); const [adding, setAdding] = useState(false);
  const [nm, setNm] = useState({ name: '', valueType: 'QUANTITATIVE', unit: '' });
  const load = useCallback(() => apiAdminGetMetrics(filter === 'ALL' ? undefined : filter).then(setRows).catch(() => setRows([])), [filter]);
  useEffect(() => { load(); }, [load]);
  const add = async () => {
    try { await apiAdminCreateMetric({ ...nm, unit: nm.valueType === 'QUANTITATIVE' ? nm.unit : undefined }); setAdding(false); setNm({ name: '', valueType: 'QUANTITATIVE', unit: '' }); load(); }
    catch (e) { notify(e.message); }
  };
  return (
    <div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <label htmlFor="mt-filter" style={{ fontSize: 13, color: T.muted }}>Show</label>
        <select id="mt-filter" value={filter} onChange={e => setFilter(e.target.value)} style={{ ...inputStyle, width: 'auto' }}>
          <option value="PENDING_REVIEW">Awaiting review</option><option value="CHANGES_REQUESTED">Changes requested</option>
          <option value="APPROVED">Approved (master list)</option><option value="REJECTED">Rejected</option><option value="ALL">All</option>
        </select>
        <Btn variant="gold" style={{ marginLeft: 'auto' }} onClick={() => setAdding(true)}>+ Add approved metric</Btn>
      </div>
      {rows.length === 0 && <p style={{ fontSize: 13, color: T.muted }}>Nothing here.</p>}
      {rows.map(m => (
        <Card key={m.id} style={{ padding: 12, marginBottom: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div><strong>{m.name}</strong> <span style={{ color: T.muted, fontSize: 13 }}>{m.valueType === 'QUALITATIVE' ? 'Qualitative' : `Unit: ${m.unit || '—'}`}{m.submittedByName ? ` · from ${m.submittedByName}` : ''}{m._count?.labServices ? ` · used by ${m._count.labServices} lab service(s)` : ''}</span>
              {m.description && <div style={{ fontSize: 12, color: T.muted }}>{m.description}</div>}
              {m.reviewNote && <div style={{ fontSize: 12, color: T.warnText }}>Note: {m.reviewNote}</div>}</div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <Badge label={STATUS[m.status]?.[0]} type={STATUS[m.status]?.[1] || 'gray'} />
              {m.status === 'PENDING_REVIEW' && <Btn size="sm" onClick={() => setReview(m)}>Review</Btn>}
              {m.status === 'APPROVED' && <Btn size="sm" variant="secondary" onClick={async () => { try { await apiAdminUpdateMetric(m.id, { isActive: !m.isActive }); load(); } catch (e) { notify(e.message); } }}>{m.isActive ? 'Deactivate' : 'Activate'}</Btn>}
            </div>
          </div>
        </Card>
      ))}
      {review && <ReviewModal metric={review} onClose={() => setReview(null)} onDone={() => { setReview(null); load(); onChanged?.(); }} />}
      {adding && (
        <Modal title="Add approved metric" onClose={() => setAdding(false)}>
          <label style={lbl} htmlFor="am-name">Name</label><input id="am-name" style={inputStyle} value={nm.name} onChange={e => setNm({ ...nm, name: e.target.value })} />
          <label style={{ ...lbl, marginTop: 12 }} htmlFor="am-type">Type</label>
          <select id="am-type" style={inputStyle} value={nm.valueType} onChange={e => setNm({ ...nm, valueType: e.target.value })}><option value="QUANTITATIVE">Quantitative</option><option value="QUALITATIVE">Qualitative</option></select>
          {nm.valueType === 'QUANTITATIVE' && (<><label style={{ ...lbl, marginTop: 12 }} htmlFor="am-unit">Unit</label><input id="am-unit" style={inputStyle} value={nm.unit} onChange={e => setNm({ ...nm, unit: e.target.value })} /></>)}
          <ModalFooter><Btn variant="secondary" onClick={() => setAdding(false)}>Cancel</Btn><Btn disabled={nm.name.trim().length < 2} onClick={add}>Add</Btn></ModalFooter>
        </Modal>
      )}
    </div>
  );
}

function CropsTab() {
  const [crops, setCrops] = useState([]); const [metrics, setMetrics] = useState([]);
  const [open, setOpen] = useState(null); const [newCrop, setNewCrop] = useState({ name: '', cropGroup: 'CEREAL' });
  const [stageName, setStageName] = useState('');
  const load = useCallback(() => { apiAdminGetCrops().then(setCrops).catch(() => {}); apiAdminGetMetrics('APPROVED').then(setMetrics).catch(() => {}); }, []);
  useEffect(() => { load(); }, [load]);
  const guard = (fn) => async () => { try { await fn(); load(); } catch (e) { notify(e.message); } };
  const cur = crops.find(c => c.id === open);
  const selected = new Set((cur?.metrics || []).map(x => x.metricId));
  return (
    <div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        <input aria-label="New crop name" style={{ ...inputStyle, flex: '1 1 200px' }} placeholder="New crop name" value={newCrop.name} onChange={e => setNewCrop({ ...newCrop, name: e.target.value })} />
        <select aria-label="Crop group" style={{ ...inputStyle, width: 'auto' }} value={newCrop.cropGroup} onChange={e => setNewCrop({ ...newCrop, cropGroup: e.target.value })}>
          {['CEREAL', 'CASH_OILSEED', 'PULSE', 'FRUIT', 'VEGETABLE', 'OTHER'].map(g => <option key={g} value={g}>{g.replace('_', ' / ').toLowerCase()}</option>)}
        </select>
        <Btn variant="gold" disabled={newCrop.name.trim().length < 2} onClick={guard(async () => { await apiAdminCreateCrop(newCrop); setNewCrop({ ...newCrop, name: '' }); })}>+ Add crop</Btn>
        <Btn variant="secondary" onClick={guard(async () => { const r = await apiAdminSeedQuality(); notify(`Added ${r.crops} crops, ${r.metrics} metrics, ${r.stages} stages`); })}>Load default catalogue</Btn>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))', gap: 8 }}>
        {crops.map(c => (
          <Card key={c.id} style={{ padding: 12, opacity: c.isActive ? 1 : 0.6, cursor: 'pointer', outline: open === c.id ? `2px solid ${T.green}` : 'none' }} onClick={() => setOpen(c.id)}>
            <div style={{ fontWeight: 600, fontSize: 14 }}>{c.name}</div>
            <div style={{ fontSize: 12, color: T.muted }}>{c.stages.length} stages · {c.metrics.length} metrics · {c._count?.labServices || 0} lab services</div>
          </Card>
        ))}
      </div>
      {cur && (
        <Card style={{ padding: 16, marginTop: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>{cur.name}</h3>
            <Btn size="sm" variant="secondary" onClick={guard(() => apiAdminUpdateCrop(cur.id, { isActive: !cur.isActive }))}>{cur.isActive ? 'Deactivate crop' : 'Activate crop'}</Btn>
          </div>
          <div style={{ fontSize: 13, fontWeight: 600, margin: '14px 0 6px' }}>Stages / product types</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {cur.stages.map(s => (
              <button key={s.id} type="button" onClick={guard(() => apiAdminUpdateStage(s.id, { isActive: !s.isActive }))} aria-pressed={s.isActive}
                style={{ padding: '4px 10px', borderRadius: 999, border: `1px solid ${T.borderStrong}`, background: s.isActive ? T.soft : '#fff', color: s.isActive ? T.text : T.muted, textDecoration: s.isActive ? 'none' : 'line-through', cursor: 'pointer', fontFamily: 'inherit' }}>{s.name}</button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <input aria-label="New stage name" style={{ ...inputStyle, maxWidth: 260 }} placeholder="Add a stage" value={stageName} onChange={e => setStageName(e.target.value)} />
            <Btn size="sm" disabled={stageName.trim().length < 2} onClick={guard(async () => { await apiAdminCreateStage(cur.id, { name: stageName }); setStageName(''); })}>Add</Btn>
          </div>
          <div style={{ fontSize: 13, fontWeight: 600, margin: '16px 0 6px' }}>Suggested quality metrics</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(210px,1fr))', gap: 4 }}>
            {metrics.map(m => (
              <label key={m.id} style={{ fontSize: 13, display: 'flex', gap: 6, alignItems: 'center' }}>
                <input type="checkbox" checked={selected.has(m.id)} onChange={guard(() => { const next = new Set(selected); next.has(m.id) ? next.delete(m.id) : next.add(m.id); return apiAdminSetCropMetrics(cur.id, [...next]); })} />
                {m.name}{m.unit ? ` (${m.unit})` : ''}
              </label>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

export function QualityPanel({ onChanged }) {
  const [tab, setTab] = useState('metrics');
  return (
    <div>
      <h2 style={{ fontSize: 20, fontWeight: 600, color: T.green, margin: '0 0 4px' }}>Quality testing catalogue</h2>
      <p style={{ fontSize: 13, color: T.muted, margin: '0 0 16px' }}>Crops, product stages and the master list of quality metrics. Changes here never alter past test requests or reports.</p>
      <Tabs tabs={[['metrics', 'Metrics & approvals'], ['crops', 'Crops & stages']]} active={tab} onChange={setTab} />
      {tab === 'metrics' ? <MetricsTab onChanged={onChanged} /> : <CropsTab />}
    </div>
  );
}

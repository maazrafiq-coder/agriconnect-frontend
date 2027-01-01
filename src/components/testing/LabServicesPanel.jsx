import { useState, useEffect, useCallback } from 'react';
import { Card, Btn, Badge, Modal, ModalFooter } from '../ui';
import { inputStyle } from '../ui/formStyles';
import T from '../../theme';
import { notify } from '../../lib/notify';
import {
  apiGetQualityCrops, apiLabGetServices, apiLabGetCatalogue, apiLabSaveService, apiLabUpdateService,
  apiLabRemoveService, apiLabGetMetrics, apiLabSubmitMetric, apiLabAmendMetric,
} from '../../lib/api';

const STATUS = { PENDING_REVIEW: ['Awaiting admin', 'gold'], APPROVED: ['Approved', 'green'], REJECTED: ['Rejected', 'red'], CHANGES_REQUESTED: ['Changes requested', 'gold'] };
const lbl = { fontSize: 12, fontWeight: 600, color: T.muted, display: 'block', marginBottom: 6 };

function MetricForm({ initial, onClose, onSaved }) {
  const [f, setF] = useState({ name: initial?.name || '', valueType: initial?.valueType || 'QUANTITATIVE', unit: initial?.unit || '', allowed: (initial?.allowedValues || []).join(', '), description: initial?.description || '' });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const set = (k) => (e) => setF(p => ({ ...p, [k]: e.target.value }));
  const save = async () => {
    setBusy(true); setErr('');
    const body = { name: f.name, valueType: f.valueType, unit: f.valueType === 'QUANTITATIVE' ? f.unit : undefined, allowedValues: f.valueType === 'QUALITATIVE' ? f.allowed.split(',').map(s => s.trim()).filter(Boolean) : undefined, description: f.description || undefined };
    try { initial ? await apiLabAmendMetric(initial.id, body) : await apiLabSubmitMetric(body); onSaved(); }
    catch (e) { setErr(e.message || 'Could not save'); } finally { setBusy(false); }
  };
  return (
    <Modal title={initial ? 'Amend metric' : 'Propose a new metric'} onClose={onClose}>
      <p style={{ fontSize: 13, color: T.muted, marginTop: 0 }}>New metrics are reviewed by the administrator before they appear for other laboratories and buyers.</p>
      <label style={lbl} htmlFor="mf-name">Metric name</label>
      <input id="mf-name" style={inputStyle} value={f.name} onChange={set('name')} />
      <label style={{ ...lbl, marginTop: 12 }} htmlFor="mf-type">Type</label>
      <select id="mf-type" style={inputStyle} value={f.valueType} onChange={set('valueType')}>
        <option value="QUANTITATIVE">Quantitative (a measured number)</option>
        <option value="QUALITATIVE">Qualitative (a grade or description)</option>
      </select>
      {f.valueType === 'QUANTITATIVE' ? (<>
        <label style={{ ...lbl, marginTop: 12 }} htmlFor="mf-unit">Measurement unit</label>
        <input id="mf-unit" style={inputStyle} value={f.unit} onChange={set('unit')} placeholder="e.g. %, mm, ppb (leave blank if unitless)" />
      </>) : (<>
        <label style={{ ...lbl, marginTop: 12 }} htmlFor="mf-allowed">Allowed values (optional, comma separated)</label>
        <input id="mf-allowed" style={inputStyle} value={f.allowed} onChange={set('allowed')} placeholder="e.g. Excellent, Good, Fair" />
      </>)}
      <label style={{ ...lbl, marginTop: 12 }} htmlFor="mf-desc">Description</label>
      <textarea id="mf-desc" style={{ ...inputStyle, minHeight: 70 }} value={f.description} onChange={set('description')} />
      {err && <div role="alert" style={{ color: T.dangerText, fontSize: 13, marginTop: 10 }}>{err}</div>}
      <ModalFooter>
        <Btn variant="secondary" onClick={onClose}>Cancel</Btn>
        <Btn onClick={save} disabled={busy || f.name.trim().length < 2}>{busy ? 'Saving…' : initial ? 'Resubmit for approval' : 'Submit for approval'}</Btn>
      </ModalFooter>
    </Modal>
  );
}

// Laboratory configures which crop / stage / metric tests it offers, with method and indicative price.
export default function LabServicesPanel() {
  const [crops, setCrops] = useState([]);
  const [services, setServices] = useState([]);
  const [myMetrics, setMyMetrics] = useState([]);
  const [slug, setSlug] = useState('');
  const [cat, setCat] = useState(null);
  const [stageId, setStageId] = useState('');
  const [drafts, setDrafts] = useState({});
  const [metricModal, setMetricModal] = useState(null);
  const [error, setError] = useState('');

  const reloadServices = useCallback(() => Promise.all([apiLabGetServices(), apiLabGetMetrics()]).then(([s, m]) => { setServices(s); setMyMetrics(m); }).catch(e => setError(e.message || 'Could not load your services')), []);
  useEffect(() => { apiGetQualityCrops().then(setCrops).catch(() => {}); reloadServices(); }, [reloadServices]);
  const loadCat = useCallback((s) => { if (!s) { setCat(null); return; } apiLabGetCatalogue(s).then(setCat).catch(e => setError(e.message)); }, []);
  useEffect(() => { loadCat(slug); setStageId(''); setDrafts({}); }, [slug, loadCat]);

  const mine = (m) => services.find(s => s.metric.id === m.id && s.cropId === cat.crop.id && (s.stageId || '') === stageId);
  const draft = (m) => drafts[m.id] || { method: mine(m)?.method || '', price: mine(m)?.indicativePrice ?? '' };
  const setDraft = (m, patch) => setDrafts(d => ({ ...d, [m.id]: { ...draft(m), ...patch } }));

  const save = async (m) => {
    const d = draft(m);
    try {
      await apiLabSaveService({ cropId: cat.crop.id, stageId: stageId || undefined, metricId: m.id, method: d.method || undefined, indicativePrice: d.price === '' ? undefined : Number(d.price) });
      setDrafts(x => { const c = { ...x }; delete c[m.id]; return c; });
      await reloadServices(); loadCat(slug);
    } catch (e) { notify(e.message || 'Could not save'); }
  };
  const toggle = async (s) => { try { await apiLabUpdateService(s.id, { isActive: !s.isActive }); reloadServices(); } catch (e) { notify(e.message); } };
  const remove = async (s) => { try { await apiLabRemoveService(s.id); reloadServices(); loadCat(slug); } catch (e) { notify(e.message); } };

  return (
    <div>
      <h2 style={{ fontSize: 20, fontWeight: 600, color: T.green, margin: '0 0 4px' }}>Test services</h2>
      <p style={{ fontSize: 13, color: T.muted, margin: '0 0 16px' }}>Choose the crop and product stage, then switch on the tests you offer. Prices are indicative and only visible to you and the administrator.</p>
      {error && <div role="alert" style={{ color: T.dangerText, marginBottom: 10 }}>{error}</div>}

      <Card style={{ padding: 16, marginBottom: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 12, alignItems: 'end' }}>
          <div><label style={lbl} htmlFor="ls-crop">Crop</label>
            <select id="ls-crop" style={inputStyle} value={slug} onChange={e => setSlug(e.target.value)}>
              <option value="">Select a crop…</option>
              {crops.map(c => <option key={c.id} value={c.slug}>{c.name}</option>)}
            </select></div>
          <div><label style={lbl} htmlFor="ls-stage">Product stage / type</label>
            <select id="ls-stage" style={inputStyle} value={stageId} onChange={e => setStageId(e.target.value)} disabled={!cat}>
              <option value="">All stages</option>
              {cat?.stages.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select></div>
          <Btn variant="secondary" onClick={() => setMetricModal({})}>+ Propose new metric</Btn>
        </div>
      </Card>

      {cat && (
        <Card style={{ padding: 0, marginBottom: 20, overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead><tr style={{ textAlign: 'left', color: T.muted }}>
              {['Metric', 'Unit', 'Method / standard', 'Indicative price (₨)', 'Status', ''].map(h => <th key={h} style={{ padding: '10px 12px', fontWeight: 600 }}>{h}</th>)}
            </tr></thead>
            <tbody>
              {cat.metrics.length === 0 && <tr><td colSpan={6} style={{ padding: 16, color: T.muted }}>No metrics defined for this crop yet. Propose one above.</td></tr>}
              {cat.metrics.map(m => {
                const s = mine(m); const d = draft(m);
                return (
                  <tr key={m.id} style={{ borderTop: `1px solid ${T.border}` }}>
                    <td style={{ padding: '8px 12px' }}><strong>{m.name}</strong><div style={{ color: T.muted, fontSize: 12 }}>{m.valueType === 'QUALITATIVE' ? 'Qualitative' : 'Quantitative'}</div></td>
                    <td style={{ padding: '8px 12px' }}>{m.unit || '—'}</td>
                    <td style={{ padding: '8px 12px' }}><input aria-label={`Method for ${m.name}`} style={{ ...inputStyle, minHeight: 34 }} value={d.method} onChange={e => setDraft(m, { method: e.target.value })} placeholder="e.g. ISO 712" /></td>
                    <td style={{ padding: '8px 12px', width: 130 }}><input aria-label={`Price for ${m.name}`} type="number" min="0" style={{ ...inputStyle, minHeight: 34 }} value={d.price} onChange={e => setDraft(m, { price: e.target.value })} /></td>
                    <td style={{ padding: '8px 12px' }}>
                      {m.status !== 'APPROVED' ? <Badge label={STATUS[m.status]?.[0] || m.status} type={STATUS[m.status]?.[1] || 'gray'} /> : s ? <Badge label={s.isActive ? 'Offered' : 'Paused'} type={s.isActive ? 'green' : 'gray'} /> : <Badge label="Not offered" type="gray" />}
                    </td>
                    <td style={{ padding: '8px 12px', whiteSpace: 'nowrap' }}>
                      <Btn size="sm" onClick={() => save(m)}>{s ? 'Update' : 'Offer'}</Btn>{' '}
                      {s && <Btn size="sm" variant="secondary" onClick={() => toggle(s)}>{s.isActive ? 'Pause' : 'Resume'}</Btn>}{' '}
                      {s && <Btn size="sm" variant="quiet" onClick={() => remove(s)}>Remove</Btn>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      <h3 style={{ fontSize: 15, fontWeight: 600, margin: '8px 0' }}>My proposed metrics</h3>
      {myMetrics.length === 0 ? <p style={{ fontSize: 13, color: T.muted }}>You have not proposed any metrics.</p> : myMetrics.map(m => (
        <Card key={m.id} style={{ padding: 12, marginBottom: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <span><strong>{m.name}</strong> {m.unit ? `(${m.unit})` : ''}</span>
            <Badge label={STATUS[m.status]?.[0] || m.status} type={STATUS[m.status]?.[1] || 'gray'} />
          </div>
          {m.reviewNote && m.status !== 'APPROVED' && <div style={{ fontSize: 13, color: T.warnText, marginTop: 6 }}>Administrator: {m.reviewNote}</div>}
          {m.status !== 'APPROVED' && <Btn size="sm" variant="secondary" style={{ marginTop: 8 }} onClick={() => setMetricModal(m)}>Amend</Btn>}
        </Card>
      ))}
      {metricModal && <MetricForm initial={metricModal.id ? metricModal : null} onClose={() => setMetricModal(null)} onSaved={() => { setMetricModal(null); reloadServices(); loadCat(slug); }} />}
    </div>
  );
}

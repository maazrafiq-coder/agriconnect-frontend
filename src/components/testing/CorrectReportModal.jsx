import { useState } from 'react';
import RequestFlowModal, { SummaryRows } from '../ui/RequestFlowModal';
import { AttachmentLink } from '../ui/AttachmentPreview';
import { inputStyle, labelStyle } from '../ui/formStyles';
import T from '../../theme';
import { apiCorrectTestReport, apiGetTestReportVersionFile } from '../../lib/api';
import { ResultsTable } from './BuyerResults';
import { isWebLink } from './TestReportModal';

// Laboratory: issue a corrected report. The submitted version stays on record; this adds the next one.
// `current` is the latest version from GET /testing/requests/:id/reports.
export default function CorrectReportModal({ request, current, onClose, onDone }) {
  const metrics = request.requestedMetrics || [];
  const prior = Object.fromEntries((current.results || []).map(r => [r.metricId, r]));
  const [vals, setVals] = useState(Object.fromEntries(metrics.map(m => [m.id, { value: prior[m.id]?.value ?? '', remark: prior[m.id]?.remark ?? '' }])));
  const [reason, setReason] = useState(''); const [notes, setNotes] = useState(current.notes || '');
  const [link, setLink] = useState(current.reportUrl || '');
  const [file, setFile] = useState(null); const [keep, setKeep] = useState(!!current.hasFile);
  const set = (id, k, v) => setVals(p => ({ ...p, [id]: { ...p[id], [k]: v } }));
  const results = metrics.map(m => ({ metricId: m.id, name: m.name, unit: m.unit, value: String(vals[m.id].value).trim(), remark: vals[m.id].remark.trim() || undefined }));
  const keepFile = !file && keep;
  const currentFile = () => apiGetTestReportVersionFile(request.id, current.version);

  const validate = () => {
    if (reason.trim().length < 3) return 'Give the reason for this correction. The requester will see it.';
    const missing = results.find(r => !r.value);
    if (missing) return `Enter a result for ${missing.name}.`;
    if (link.trim() && !isWebLink(link.trim())) return 'The report link must start with http:// or https://';
    if (!metrics.length && !file && !keepFile && !link.trim() && !notes.trim()) return 'Attach the corrected file, or enter a link or notes.';
    return null;
  };

  const form = (
    <div>
      <label htmlFor="cr-reason" style={labelStyle}>Reason for the correction (the requester sees this)</label>
      <textarea id="cr-reason" style={{ ...inputStyle, minHeight: 56, marginBottom: 12 }} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} />
      {metrics.map(m => (
        <div key={m.id} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 8 }}>
          <label htmlFor={`cr-${m.id}`} style={{ flex: '1 1 140px', fontSize: 14 }}>{m.name}{m.unit ? ` (${m.unit})` : ''}</label>
          <input id={`cr-${m.id}`} aria-label={`Result for ${m.name}`} style={{ ...inputStyle, width: 110 }} value={vals[m.id].value} onChange={e => set(m.id, 'value', e.target.value)} />
          <input aria-label={`Remark for ${m.name}`} placeholder="Remark" style={{ ...inputStyle, width: 150 }} value={vals[m.id].remark} onChange={e => set(m.id, 'remark', e.target.value)} />
        </div>
      ))}
      <div style={{ margin: '12px 0' }}>
        <label htmlFor="cr-file" style={labelStyle}>Corrected report file (PDF, JPG or PNG, max 10 MB)</label>
        <input id="cr-file" type="file" accept="application/pdf,image/jpeg,image/png" onChange={e => setFile(e.target.files?.[0] || null)} style={{ fontSize: 12 }} />
        {file && <div style={{ marginTop: 6 }}><AttachmentLink file={file} /></div>}
        {!file && current.hasFile && (
          <div style={{ marginTop: 6, fontSize: 13 }}>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={keep} onChange={e => setKeep(e.target.checked)} /> Keep the current file with the corrected report</label>
            <AttachmentLink fileName={current.fileName} load={currentFile} />
            {keep && <p style={{ fontSize: 12, color: T.muted, margin: '4px 0 0' }}>If the file shows the old results, attach a corrected one instead.</p>}
          </div>
        )}
      </div>
      <label htmlFor="cr-link" style={labelStyle}>Link to the report (optional)</label>
      <input id="cr-link" style={{ ...inputStyle, marginBottom: 12 }} value={link} onChange={e => setLink(e.target.value)} placeholder="https://…" />
      <label htmlFor="cr-notes" style={labelStyle}>Notes (optional)</label>
      <textarea id="cr-notes" style={{ ...inputStyle, minHeight: 56, marginBottom: 12 }} maxLength={5000} value={notes} onChange={e => setNotes(e.target.value)} />
    </div>
  );

  const fileRow = file ? <AttachmentLink file={file} /> : keepFile ? <AttachmentLink fileName={current.fileName} load={currentFile} /> : 'None';
  return (
    <RequestFlowModal
      title={`Correct report ${request.requestNumber || ''}`.trim()}
      stepLabels={['Correction', 'Review', 'Submitted']}
      width={600}
      form={form}
      validate={validate}
      reviewTitle="Check the corrected report"
      reviewNotice={`This adds version ${current.version + 1} and notifies the requester. Version ${current.version} stays on record and cannot be changed.`}
      review={<>
        <SummaryRows rows={[
          { label: 'Reason', value: reason.trim() }, { label: 'Report file', value: fileRow },
          { label: 'Report link', value: link.trim() || undefined }, { label: 'Notes', value: notes.trim() || undefined },
        ]} />
        {results.length > 0 && <ResultsTable rows={results} title="Corrected results" />}
      </>}
      confirmLabel="Submit correction"
      onSubmit={() => apiCorrectTestReport(request.id, {
        baseVersion: current.version, reason: reason.trim(), notes: notes.trim() || undefined, reportUrl: link.trim() || undefined, keepFile,
        results: metrics.length ? results.map(r => ({ metricId: r.metricId, value: r.value, remark: r.remark })) : undefined,
      }, file)}
      success={() => ({ icon: 'document', title: 'Corrected report submitted', reference: request.requestNumber, referenceLabel: 'Request', message: `Version ${current.version + 1} is now the current report.` })}
      onClose={onClose}
      onDone={onDone}
    />
  );
}

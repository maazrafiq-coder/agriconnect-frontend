import { useState, useEffect } from 'react';
import { Btn, Modal, ModalFooter, LoadingState } from '../ui';
import { AttachmentLink } from '../ui/AttachmentPreview';
import T from '../../theme';
import { apiGetTestReports, apiGetTestReportVersionFile } from '../../lib/api';
import { ResultsTable } from './BuyerResults';
import { dtm } from './quoteFormat';

export const reportLabel = (r) => (!r.isCurrent ? 'Earlier version - replaced' : r.version > 1 ? 'Current - corrected report' : 'Final report');
export const isWebLink = (u) => /^https?:\/\//i.test(u || '');

// Every submitted version of a test report, newest first. Used by the buyer and by the laboratory (which may correct it).
export default function TestReportModal({ request, onClose, onCorrect }) {
  const [rows, setRows] = useState(null); const [err, setErr] = useState('');
  useEffect(() => {
    let live = true;
    apiGetTestReports(request.id).then(d => live && setRows(Array.isArray(d) ? d : [])).catch(e => live && setErr(e.message || 'Could not load the report.'));
    return () => { live = false; };
  }, [request.id]);
  return (
    <Modal title={`Test report ${request.requestNumber || ''}`.trim()} onClose={onClose} width={640}>
      {!rows && !err && <LoadingState label="Loading the report…" />}
      {err && <div role="alert" style={{ color: T.dangerText, fontSize: 13 }}>{err}</div>}
      {rows?.length === 0 && <p style={{ fontSize: 13, color: T.muted }}>No report has been submitted yet.</p>}
      {rows?.map(r => (
        <section key={r.version} aria-label={`Report version ${r.version}`} style={{ border: `1px solid ${T.border}`, borderRadius: 8, padding: 12, marginBottom: 12, fontSize: 13, background: r.isCurrent ? '#fff' : T.surface }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
            <strong>Version {r.version}</strong>
            <span style={{ background: r.isCurrent ? '#EAF1EB' : '#F2F5F1', color: r.isCurrent ? '#256B4A' : '#66736B', fontSize: 12, fontWeight: 600, padding: '2px 9px', borderRadius: 999 }}>{reportLabel(r)}</span>
          </div>
          <div style={{ color: T.muted }}>Submitted {dtm(r.submittedAt)}{r.lab?.name ? ` by ${r.lab.name}` : ''}{r.lab?.city ? `, ${r.lab.city}` : ''}</div>
          {r.lab?.accreditations?.length > 0 && <div style={{ color: T.muted }}>Accreditations: {r.lab.accreditations.join(', ')}</div>}
          {r.amendmentReason && <div style={{ marginTop: 6 }}><strong>Reason for correction:</strong> {r.amendmentReason}</div>}
          {r.results.length > 0 && <ResultsTable rows={r.results} />}
          {r.notes && <div style={{ marginTop: 8, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}><strong>Laboratory notes:</strong> {r.notes}</div>}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 8 }}>
            {r.hasFile && <AttachmentLink fileName={r.fileName} load={() => apiGetTestReportVersionFile(request.id, r.version)} />}
            {isWebLink(r.reportUrl) && <a href={r.reportUrl} target="_blank" rel="noopener noreferrer" style={{ color: T.tealText }}>Open the laboratory&apos;s link</a>}
          </div>
        </section>
      ))}
      <ModalFooter style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {onCorrect && rows?.length > 0 && <Btn variant="secondary" onClick={() => onCorrect(rows[0])}>Correct this report</Btn>}
        <Btn onClick={onClose}>Close</Btn>
      </ModalFooter>
    </Modal>
  );
}

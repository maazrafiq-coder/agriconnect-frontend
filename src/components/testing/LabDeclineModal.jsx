import { useState } from 'react';
import { Btn, Modal, ModalFooter } from '../ui';
import { inputStyle } from '../ui/formStyles';
import T from '../../theme';
import { apiLabDeclineTest } from '../../lib/api';

export default function LabDeclineModal({ request, onClose, onDone }) {
  const [reason, setReason] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const submit = async () => { setBusy(true); setErr(''); try { await apiLabDeclineTest(request.id, reason.trim()); onDone(); } catch (e) { setErr(e.message || 'Could not decline'); } finally { setBusy(false); } };
  return (
    <Modal title={`Decline ${request.requestNumber || 'request'}`} onClose={onClose}>
      <label htmlFor="ld-reason" style={{ fontSize: 12, fontWeight: 600, color: T.muted, display: 'block', marginBottom: 6 }}>Reason (the buyer will see this)</label>
      <textarea id="ld-reason" style={{ ...inputStyle, minHeight: 80 }} value={reason} onChange={e => setReason(e.target.value)} />
      {err && <div role="alert" style={{ color: T.dangerText, fontSize: 13, marginTop: 8 }}>{err}</div>}
      <ModalFooter><Btn variant="secondary" onClick={onClose}>Cancel</Btn><Btn variant="danger" disabled={busy || reason.trim().length < 3} onClick={submit}>Decline request</Btn></ModalFooter>
    </Modal>
  );
}

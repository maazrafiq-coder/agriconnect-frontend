import { useState } from 'react';
import { Btn, Modal, ModalFooter } from '../ui';
import { inputStyle } from '../ui/formStyles';
import T from '../../theme';
import { apiUpdateTestingStatus } from '../../lib/api';

// Laboratory: move a request forward with an optional note that is kept in the status history.
export default function LabStatusNoteModal({ request, nextStatus, label, onClose, onDone }) {
  const [note, setNote] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const go = async () => {
    setBusy(true); setErr('');
    try { await apiUpdateTestingStatus(request.id, nextStatus, note.trim()); onDone(); } catch (e) { setErr(e.message || 'Could not update the status'); } finally { setBusy(false); }
  };
  return (
    <Modal title={`${label} - ${request.requestNumber || 'request'}`} onClose={onClose}>
      <label htmlFor="ls-note" style={{ fontSize: 12, fontWeight: 600, color: T.muted, display: 'block', marginBottom: 6 }}>Note for the record (optional, visible to the buyer)</label>
      <textarea id="ls-note" style={{ ...inputStyle, minHeight: 70 }} maxLength={500} placeholder="e.g. Sampled 2 kg from 3 bags" value={note} onChange={e => setNote(e.target.value)} />
      {err && <div role="alert" style={{ color: T.dangerText, fontSize: 13, marginTop: 8 }}>{err}</div>}
      <ModalFooter><Btn variant="secondary" onClick={onClose}>Cancel</Btn><Btn disabled={busy} onClick={go}>{busy ? '…' : label}</Btn></ModalFooter>
    </Modal>
  );
}

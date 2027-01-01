import { useState, useEffect, useCallback } from 'react';
import { apiAdminGetLiens, apiAdminConfirmLien, apiAdminRejectLien, apiReleaseLien } from '../../lib/api';
import { Card, Btn, Modal, LoadingState, ConfirmDialog } from '../ui';
import TextPromptModal from '../ui/TextPromptModal';
import T from '../../theme';

import Icon from '../ui/Icon';
const STATUS_STYLE = {
  PENDING:   { bg: '#EDF2F7', c: '#2F5D8A', l: 'Pending' },
  ACTIVE:    { bg: '#FBF4E3', c: '#8A5A0B', l: 'Active lien' },
  RELEASED:  { bg: '#F2F5F1', c: '#66736B', l: 'Cleared' },
  REJECTED:  { bg: '#FBEEEC', c: '#9B2C24', l: 'Declined' },
  WITHDRAWN: { bg: '#F2F5F1', c: '#66736B', l: 'Withdrawn' },
  DEFAULTED: { bg: '#FBEEEC', c: '#9B2C24', l: 'Defaulted' },
};
const fieldStyle = { width: '100%', padding: '9px 12px', border: `1px solid ${T.borderStrong}`, borderRadius: 8, fontSize: 13, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' };

function ConfirmModal({ lien, onClose, onDone }) {
  const [ref, setRef] = useState('');
  const [rate, setRate] = useState(lien.interestRate != null ? String(lien.interestRate) : '');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async () => {
    if (ref.trim().length < 3) { setError("Enter the bank's loan reference number."); return; }
    setBusy(true); setError('');
    try {
      await apiAdminConfirmLien(lien.id, { loanRefNo: ref.trim(), ...(rate !== '' && { interestRate: Number(rate) }), ...(note.trim() && { note: note.trim() }) });
      onDone();
    } catch (e) { setError(e?.message || 'Could not confirm.'); setBusy(false); }
  };
  return (
    <Modal title="Confirm loan & activate lien" onClose={onClose}>
      <p style={{ fontSize: 13, color: T.muted, margin: '0 0 12px', lineHeight: 1.5 }}>
        Confirm only after the bank has approved <strong>₨{Number(lien.loanAmount).toLocaleString()}</strong> ({lien.bankName}) against receipt {lien.receipt?.receiptNumber}. This puts the goods under lien and records the disbursement.
      </p>
      <label htmlFor="adminlienqueue-f1" style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Bank loan reference *</label>
      <input id="adminlienqueue-f1" autoFocus value={ref} onChange={e => setRef(e.target.value)} style={{ ...fieldStyle, marginBottom: 10 }} />
      <label htmlFor="adminlienqueue-f2" style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Interest rate % p.a. (as approved by the bank)</label>
      <input id="adminlienqueue-f2" type="number" step="0.01" value={rate} onChange={e => setRate(e.target.value)} style={{ ...fieldStyle, marginBottom: 10 }} />
      <label htmlFor="adminlienqueue-f3" style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Note (optional)</label>
      <input id="adminlienqueue-f3" value={note} onChange={e => setNote(e.target.value)} style={fieldStyle} />
      {error && <div style={{ color: T.danger, fontSize: 13, marginTop: 8 }}>{error}</div>}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }}>
        <Btn variant="ghost" onClick={onClose} disabled={busy}>Cancel</Btn>
        <Btn variant="primary" onClick={submit} disabled={busy}>{busy ? 'Working…' : 'Confirm & activate'}</Btn>
      </div>
    </Modal>
  );
}

export default function AdminLienQueue() {
  const [status, setStatus] = useState('PENDING');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [clearing, setClearing] = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { const r = await apiAdminGetLiens(status === 'ALL' ? undefined : status); setRows(Array.isArray(r) ? r : (r?.data || [])); }
    catch (e) { setError(e?.message || 'Failed to load applications.'); }
    finally { setLoading(false); }
  }, [status]);
  useEffect(() => { load(); }, [load]);

  return (
    <div>
      <h2 style={{ fontSize: 20, fontWeight: 600, color: T.green, margin: '0 0 4px' }}><Icon name="bank" /> Loan Applications & Liens</h2>
      <p style={{ fontSize: 13, color: T.muted, margin: '0 0 16px' }}>Depositors apply against their warehouse receipts. Confirm once the bank has approved — nothing is booked as a loan until you do.</p>
      <select value={status} onChange={e => setStatus(e.target.value)} style={{ ...fieldStyle, width: 'auto', marginBottom: 14 }}>
        {['PENDING', 'ACTIVE', 'RELEASED', 'REJECTED', 'WITHDRAWN', 'ALL'].map(s => <option key={s} value={s}>{s === 'ALL' ? 'All' : STATUS_STYLE[s].l}</option>)}
      </select>
      {error && <div style={{ color: T.danger, fontSize: 13, marginBottom: 10 }}>{error}</div>}
      {loading && <LoadingState />}
      {!loading && rows.length === 0 && <Card style={{ padding: 24, textAlign: 'center', color: T.muted }}>No applications in this view.</Card>}
      {rows.map(l => {
        const st = STATUS_STYLE[l.status] || { bg: '#eee', c: '#333', l: l.status };
        const owner = l.receipt?.owner;
        return (
          <Card key={l.id} style={{ marginBottom: 10, padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>₨{Number(l.loanAmount).toLocaleString()} · {l.bankName}</div>
                <div style={{ fontSize: 13, color: T.muted, marginTop: 2 }}>
                  Receipt {l.receipt?.receiptNumber} — {l.receipt?.quantityTons} t {l.receipt?.commodity} (value ₨{Number(l.receipt?.marketValue || 0).toLocaleString()}) · {l.receipt?.warehouse?.name}, {l.receipt?.warehouse?.city}
                </div>
                <div style={{ fontSize: 13, color: T.muted }}>
                  Depositor: {owner?.profile?.businessName || owner?.profile?.fullName || '—'}{owner?.phoneNumber ? ` · ${owner.phoneNumber}` : ''} · applied {String(l.placedAt).slice(0, 10)}
                </div>
                {l.loanRefNo && <div style={{ fontSize: 13 }}>Bank ref: <strong>{l.loanRefNo}</strong></div>}
                {l.status === 'ACTIVE' && l.releaseNote && <div style={{ fontSize: 13, fontWeight: 600 }}>The warehouse reported clearance, reference {l.releaseNote}. Check it with the bank.</div>}
                {l.decisionNote && <div style={{ fontSize: 13, color: T.muted }}>Note: {l.decisionNote}</div>}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-end' }}>
                <span style={{ background: st.bg, color: st.c, padding: '2px 9px', borderRadius: 9, fontSize: 12, fontWeight: 600 }}>{st.l}</span>
                {l.status === 'ACTIVE' && <Btn size="sm" onClick={() => setClearing(l)}>Record clearance</Btn>}
                {l.status === 'PENDING' && (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <Btn size="sm" onClick={() => setConfirming(l)}>Confirm</Btn>
                    <Btn size="sm" variant="danger" onClick={() => setRejecting(l)}>Decline</Btn>
                  </div>
                )}
              </div>
            </div>
          </Card>
        );
      })}
      {confirming && <ConfirmModal lien={confirming} onClose={() => setConfirming(null)} onDone={() => { setConfirming(null); load(); }} />}
      {clearing && (
        <ConfirmDialog
          title="Record bank clearance" description="Do this only after the bank itself confirmed that the loan is cleared."
          rows={[{ label: 'Bank', value: clearing.bankName }, { label: 'Receipt', value: clearing.receipt?.receiptNumber }, { label: 'Loan', value: `₨${Number(clearing.loanAmount).toLocaleString()}` }]}
          consequences={['The goods are free to sell or collect.', 'The depositor is notified.']} confirmLabel="Record clearance" initialState={{ ref: clearing.releaseNote || '' }}
          renderFields={(s, set) => <><label htmlFor="adminlienqueue-clear" style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Bank&apos;s clearance reference</label><input id="adminlienqueue-clear" value={s.ref} onChange={e => set({ ref: e.target.value })} style={fieldStyle} /></>}
          validate={(s) => (s.ref.trim() ? null : "Enter the bank's clearance reference.")}
          onConfirm={({ state }) => apiReleaseLien(clearing.id, state.ref.trim())} onClose={() => { setClearing(null); load(); }}
        />
      )}
      {rejecting && (
        <TextPromptModal
          title="Decline loan application"
          description="The depositor sees this reason, and their goods are released from hold."
          label="Reason"
          submitLabel="Decline"
          onSubmit={async (note) => { await apiAdminRejectLien(rejecting.id, note); load(); }}
          onClose={() => setRejecting(null)}
        />
      )}
    </div>
  );
}

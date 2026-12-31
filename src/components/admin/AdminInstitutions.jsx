import { useCallback, useEffect, useState } from 'react';
import { apiAdminDecideInstitution, apiAdminInstitution, apiAdminInstitutions, apiAdminRenewLicence, apiAdminReviewInstitutionDocument, apiGetInstitutionDocumentUrl } from '../../lib/api';
import { describeError } from '../../lib/errors';
import { INSTITUTION_STATUS, MEMBER_ROLES, day, moment } from '../../lib/loans';
import { Alert, Btn, Card, ConfirmDialog, DataTable, EmptyState, ErrorState, LoadingState, Modal, PanelTitle } from '../ui';
import { Facts, Heading, Input, Status, openSigned } from '../loans/shared';
import { docBadge } from '../bank/InstitutionTab';

const decisions = (insurer) => ({
  APPROVE: ['Approve', false, false, [insurer ? 'The company can publish products and offer insurance.' : 'The bank can publish products and lend.']], REQUEST_INFO: ['Ask for information', false, true, ['It can edit its details and submit again.']], REJECT: ['Do not approve', false, true, ['It is told why.']],
  SUSPEND: ['Suspend', false, true, insurer ? ['Its products are hidden and it cannot take new business.', 'It can still confirm payments and handle claims on existing policies.'] : ['Its products are hidden and it cannot lend.', 'It can still record payments and settle existing loans.']], REINSTATE: ['Reinstate', false, false, [insurer ? 'The company can offer insurance again.' : 'The bank can lend again.']],
});
const FROM = { SUBMITTED: ['APPROVE', 'REQUEST_INFO', 'REJECT'], INFO_REQUESTED: ['REJECT'], APPROVED: ['SUSPEND'], SUSPENDED: ['REINSTATE'] };

function Detail({ id, onClose }) {
  const [state, setState] = useState({});
  const [dialog, setDialog] = useState(null);
  const load = useCallback(() => apiAdminInstitution(id).then((i) => setState({ i })).catch((e) => setState({ error: describeError(e).message })), [id]);
  useEffect(() => { load(); }, [load]);
  const { i } = state;
  if (!i) return <Modal title="Institution" onClose={onClose} width={800}>{state.error ? <ErrorState message={state.error} onRetry={load} /> : <LoadingState />}</Modal>;
  const close = () => { setDialog(null); load(); };
  const insurer = i.type === 'INSURER';
  const DECISIONS = decisions(insurer);
  const d = dialog?.decision && DECISIONS[dialog.decision];
  return (
    <Modal title={i.name} onClose={onClose} width={820}>
      <div style={{ marginBottom: 12 }}><Status map={INSTITUTION_STATUS} value={i.status} /></div>
      {i.statusNote && <Alert tone="info" style={{ marginBottom: 12 }}>{i.statusNote}</Alert>}
      <Facts rows={[['Licence', i.licenceNumber], ['Issued by', i.licenceAuthority], ['Expires', day(i.licenceExpiresAt)], ['Registration', i.registrationNumber], ['Address', `${i.address}, ${i.city}`], ['Contact', i.contactName], ['Email', i.contactEmail], ['Phone', i.contactPhone], [insurer ? 'Insurance' : 'Financing', [i.offersConventional && 'Conventional', i.offersIslamic && (insurer ? 'Takaful' : 'Islamic')].filter(Boolean).join(' and ')]]} />
      <Heading>Documents</Heading>
      {i.documents.length === 0 ? <p style={{ fontSize: 13 }}>No documents yet.</p> : <DataTable ariaLabel="Documents" rows={i.documents} columns={[{ key: 'docType', header: 'Document', render: (x) => <span>{x.docType}<br /><span style={{ fontSize: 12 }}>{x.fileName}</span></span> }, { key: 'expiresAt', header: 'Expires', render: (x) => day(x.expiresAt) }, { key: 'status', header: 'Status', render: docBadge }, { key: 'go', header: 'Actions', hideHeader: true, render: (x) => <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><Btn size="sm" variant="ghost" onClick={() => openSigned(() => apiGetInstitutionDocumentUrl(x.id))} aria-label={`Open ${x.docType}`}>Open</Btn>{x.status !== 'ACCEPTED' && <Btn size="sm" variant="ghost" onClick={() => setDialog({ doc: x, ok: true })}>Accept</Btn>}{x.status === 'PENDING' && <Btn size="sm" variant="ghost" onClick={() => setDialog({ doc: x })}>Do not accept</Btn>}</span> }]} />}
      <Heading>Staff</Heading>
      <DataTable ariaLabel="Staff" rows={i.members} columns={[{ key: 'name', header: 'Name' }, { key: 'agriConnectId', header: 'AgriConnect ID' }, { key: 'memberRole', header: 'Role', render: (m) => MEMBER_ROLES[m.memberRole] }, { key: 'isActive', header: 'Access', render: (m) => (m.isActive ? 'Active' : 'Removed') }]} />
      <Heading>History</Heading>
      <ul style={{ fontSize: 13, margin: 0, paddingLeft: 18 }}>{i.history.map((h) => <li key={h.id}>{h.action.replace(/^institution_/, '').replace(/_/g, ' ')}, {moment(h.createdAt)}</li>)}</ul>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 18 }}>
        {(FROM[i.status] || []).map((x) => <Btn key={x} variant={['APPROVE', 'REINSTATE'].includes(x) ? 'primary' : ['REJECT', 'SUSPEND'].includes(x) ? 'danger' : 'ghost'} onClick={() => setDialog({ decision: x })}>{DECISIONS[x][0]}</Btn>)}
        {['APPROVED', 'SUSPENDED'].includes(i.status) && <Btn variant="ghost" onClick={() => setDialog({ licence: true })}>Record renewed licence</Btn>}
      </div>
      {d && <ConfirmDialog title={`${d[0]}: ${i.name}`} consequences={d[3]} reasonLabel={d[2] ? `Reason (the ${insurer ? 'company' : 'bank'} sees it)` : `Note (the ${insurer ? 'company' : 'bank'} sees it)`} reasonRequired={d[2]} confirmLabel={d[0]} onConfirm={({ reason }) => apiAdminDecideInstitution(i.id, dialog.decision, reason)} onClose={close} />}
      {dialog?.doc && <ConfirmDialog title={dialog.ok ? 'Accept document' : 'Do not accept document'} rows={[{ label: 'Document', value: dialog.doc.docType }]} reasonLabel={dialog.ok ? 'Note' : 'What is wrong with it?'} reasonRequired={!dialog.ok} confirmLabel={dialog.ok ? 'Accept' : 'Do not accept'} onConfirm={({ reason }) => apiAdminReviewInstitutionDocument(dialog.doc.id, dialog.ok ? 'ACCEPTED' : 'REJECTED', reason)} onClose={close} />}
      {dialog?.licence && <ConfirmDialog title="Record renewed licence" description="Check the renewed licence document first." confirmLabel="Save" initialState={{ d: '' }} renderFields={(s, set) => <Input id="rl-d" label="New expiry date" type="date" value={s.d} onChange={(v) => set({ d: v })} />} validate={(s) => (s.d ? null : 'Enter the new expiry date.')} onConfirm={({ state: s }) => apiAdminRenewLicence(i.id, s.d)} onClose={close} />}
    </Modal>
  );
}

export default function AdminInstitutions({ focusId }) {
  const [state, setState] = useState({ loading: true });
  const [open, setOpen] = useState(focusId || null);
  const load = useCallback(() => apiAdminInstitutions().then((r) => setState({ rows: Array.isArray(r) ? r : [] })).catch((e) => setState({ error: describeError(e).message })), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (focusId) setOpen(focusId); }, [focusId]);
  return (
    <Card>
      <PanelTitle>Banks and insurers</PanelTitle>
      {state.loading ? <LoadingState /> : state.error ? <ErrorState message={state.error} onRetry={load} /> : state.rows.length === 0 ? <EmptyState icon="bank" title="No banks or insurers registered yet" /> : (
        <DataTable ariaLabel="Banks and insurers" rows={state.rows} columns={[{ key: 'name', header: 'Name', render: (i) => <strong>{i.name}</strong> }, { key: 'type', header: 'Type', render: (i) => (i.type === 'INSURER' ? 'Insurer' : 'Bank') }, { key: 'licenceNumber', header: 'Licence' }, { key: 'exp', header: 'Expires', render: (i) => day(i.licenceExpiresAt), nowrap: true }, { key: 'n', header: 'Products', render: (i) => (i._count?.loanProducts ?? 0) + (i._count?.insuranceProducts ?? 0) }, { key: 'status', header: 'Status', render: (i) => <Status map={INSTITUTION_STATUS} value={i.status} /> }, { key: 'go', header: 'Actions', hideHeader: true, render: (i) => <Btn size="sm" variant="ghost" onClick={() => setOpen(i.id)} aria-label={`Review ${i.name}`}>Review</Btn> }]} />
      )}
      {open && <Detail id={open} onClose={() => { setOpen(null); load(); }} />}
    </Card>
  );
}

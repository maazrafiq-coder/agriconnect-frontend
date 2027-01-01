// The bank's own details, licence documents and staff. AgriConnect approves the bank before it can lend.
import { useState } from 'react';
import { apiAddInstitutionDocument, apiAddInstitutionMember, apiCreateInstitution, apiGetInstitutionDocumentUrl, apiRemoveInstitutionDocument, apiSubmitInstitution, apiUpdateInstitution, apiUpdateInstitutionMember } from '../../lib/api';
import { describeError } from '../../lib/errors';
import { INSTITUTION_STATUS, MEMBER_ROLES, day } from '../../lib/loans';
import { Alert, Badge, Btn, Card, ConfirmDialog, DataTable, PanelTitle } from '../ui';
import T from '../../theme';
import { Check, Documents, Facts, FileInput, Grid, Input, Select, Status, fileProblem, openSigned } from '../loans/shared';

const WORDS = {
  BANK: { one: 'bank', name: 'Bank name', licence: 'Banking licence', authority: 'State Bank of Pakistan', offers: 'financing', islamic: 'Islamic financing', before: 'Before you can lend', portal: 'bank portal', group: 'Financing', islamicShort: 'Islamic' },
  INSURER: { one: 'company', name: 'Company name', licence: 'Insurance licence', authority: 'Securities and Exchange Commission of Pakistan', offers: 'insurance', islamic: 'takaful', before: 'Before you can offer insurance', portal: 'insurer portal', group: 'Insurance', islamicShort: 'Takaful' },
};
const BLANK = { name: '', licenceNumber: '', licenceAuthority: 'State Bank of Pakistan', licenceExpiresAt: '', registrationNumber: '', address: '', city: '', contactName: '', contactEmail: '', contactPhone: '', offersConventional: false, offersIslamic: false };

export function InstitutionForm({ initial, onSaved, onCancel, type = 'BANK' }) {
  const w = WORDS[type];
  const [f, setF] = useState(() => (initial ? Object.fromEntries(Object.keys(BLANK).map((k) => [k, k === 'licenceExpiresAt' ? initial[k]?.slice(0, 10) : initial[k] ?? ''])) : { ...BLANK, licenceAuthority: w.authority }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));
  const save = async (e) => {
    e.preventDefault();
    if (busy) return;
    const need = [['name', `the ${w.name.toLowerCase()}`], ['licenceNumber', 'the licence number'], ['licenceAuthority', 'who issued the licence'], ['licenceExpiresAt', 'the licence expiry date'], ['address', 'the address'], ['city', 'the city'], ['contactName', 'a contact person'], ['contactEmail', 'the contact email'], ['contactPhone', 'the contact phone']].find(([k]) => !String(f[k]).trim());
    if (need) { setError(`Enter ${need[1]}.`); return; }
    if (!f.offersConventional && !f.offersIslamic) { setError(`Choose conventional ${w.offers}, ${w.islamic} or both.`); return; }
    setBusy(true); setError('');
    const data = { ...f, registrationNumber: f.registrationNumber || undefined };
    try { await (initial ? apiUpdateInstitution(data) : apiCreateInstitution(data)); onSaved(); } catch (err) { setError(describeError(err).message); setBusy(false); }
  };
  return (
    <Card>
      <PanelTitle>{initial ? `Edit ${w.one} details` : `Register your ${w.one}`}</PanelTitle>
      <form onSubmit={save} noValidate>
        <Grid min={240}>
          <Input id="in-name" label={w.name} value={f.name} onChange={set('name')} maxLength={150} /><Input id="in-lic" label={`${w.licence} number`} value={f.licenceNumber} onChange={set('licenceNumber')} maxLength={80} />
          <Input id="in-auth" label="Licence issued by" value={f.licenceAuthority} onChange={set('licenceAuthority')} maxLength={120} /><Input id="in-exp" label="Licence expires on" type="date" value={f.licenceExpiresAt} onChange={set('licenceExpiresAt')} />
          <Input id="in-reg" label="Company registration number (optional)" value={f.registrationNumber} onChange={set('registrationNumber')} maxLength={80} /><Input id="in-city" label="City" value={f.city} onChange={set('city')} maxLength={80} />
          <Input id="in-addr" label="Address" value={f.address} onChange={set('address')} maxLength={300} /><Input id="in-cn" label="Contact person" value={f.contactName} onChange={set('contactName')} maxLength={120} />
          <Input id="in-ce" label="Contact email" type="email" value={f.contactEmail} onChange={set('contactEmail')} /><Input id="in-cp" label="Contact phone" value={f.contactPhone} onChange={set('contactPhone')} maxLength={25} />
        </Grid>
        <Check label={`We offer conventional ${w.offers}`} checked={f.offersConventional} onChange={set('offersConventional')} /><Check label={`We offer ${w.islamic}`} checked={f.offersIslamic} onChange={set('offersIslamic')} />
        {error && <Alert tone="danger" style={{ marginBottom: 12 }}>{error}</Alert>}
        <div style={{ display: 'flex', gap: 8 }}><Btn type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save details'}</Btn>{onCancel && <Btn type="button" variant="ghost" onClick={onCancel} disabled={busy}>Cancel</Btn>}</div>
      </form>
    </Card>
  );
}

const DOC = { PENDING: ['Waiting for review', 'gold'], ACCEPTED: ['Accepted', 'green'], REJECTED: ['Not accepted', 'red'] };
export const docBadge = (d) => <Status map={DOC} value={d.status} />;

export default function InstitutionTab({ institution: i, memberRole, onChanged, type = 'BANK' }) {
  const w = WORDS[type];
  const [editing, setEditing] = useState(false);
  const [dialog, setDialog] = useState(null);
  if (!i) return <InstitutionForm type={type} onSaved={onChanged} />;
  if (editing) return <InstitutionForm type={type} initial={i} onSaved={() => { setEditing(false); onChanged(); }} onCancel={() => setEditing(false)} />;
  const manager = memberRole === 'MANAGER';
  const editable = manager && ['DRAFT', 'INFO_REQUESTED', 'REJECTED'].includes(i.status);
  const close = () => { setDialog(null); onChanged(); };
  return (
    <div style={{ display: 'grid', gap: 18 }}>
      {i.statusNote && i.status !== 'APPROVED' && <Alert tone="warn" title="Message from AgriConnect">{i.statusNote}</Alert>}
      {editable && <Alert tone="info" title={w.before}>Add your {w.licence.toLowerCase()} below, then submit your {w.one} for approval.</Alert>}
      <Card>
        <PanelTitle action={<Status map={INSTITUTION_STATUS} value={i.status} />}>{i.name}</PanelTitle>
        <Facts rows={[['Licence', i.licenceNumber], ['Issued by', i.licenceAuthority], ['Expires', day(i.licenceExpiresAt)], ['Registration', i.registrationNumber], ['Address', `${i.address}, ${i.city}`], ['Contact', i.contactName], ['Email', i.contactEmail], ['Phone', i.contactPhone], [w.group, [i.offersConventional && 'Conventional', i.offersIslamic && w.islamicShort].filter(Boolean).join(' and ')]]} />
        {editable && <div style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}><Btn onClick={() => setDialog({ kind: 'submit' })}>Submit for approval</Btn><Btn variant="ghost" onClick={() => setEditing(true)}>Edit details</Btn></div>}
      </Card>
      <Card>
        <PanelTitle action={manager && <Btn size="sm" onClick={() => setDialog({ kind: 'doc' })}>Add document</Btn>}>Licences and documents</PanelTitle>
        <Documents documents={i.documents.map((d) => ({ ...d, badge: docBadge(d) }))} open={(d) => openSigned(() => apiGetInstitutionDocumentUrl(d.id))} remove={editable ? (d) => setDialog({ kind: 'removeDoc', d }) : undefined} />
        {i.documents.filter((d) => d.reviewNote).map((d) => <p key={d.id} style={{ fontSize: 13, color: T.muted, margin: '8px 0 0' }}>{d.docType}: {d.reviewNote}</p>)}
      </Card>
      <Card>
        <PanelTitle action={manager && <Btn size="sm" onClick={() => setDialog({ kind: 'member' })}>Add staff</Btn>}>Staff</PanelTitle>
        <p style={{ fontSize: 13, color: T.muted, margin: '0 0 12px' }}>{type === 'BANK' ? 'Money is never recorded by one person alone. One person enters it and a different approver or manager confirms it, so you need at least two staff.' : 'The person who assesses a claim cannot approve it, so you need at least two staff.'}</p>
        <DataTable ariaLabel={type === 'BANK' ? 'Bank staff' : 'Company staff'} rows={i.members} columns={[
          { key: 'name', header: 'Name', render: (m) => <span>{m.name}<br /><span style={{ fontSize: 12, color: T.muted }}>{m.contact}</span></span> }, { key: 'agriConnectId', header: 'AgriConnect ID' }, { key: 'memberRole', header: 'Role', render: (m) => MEMBER_ROLES[m.memberRole] },
          { key: 'isActive', header: 'Access', render: (m) => <Badge label={m.isActive ? 'Active' : 'Removed'} type={m.isActive ? 'green' : 'gray'} /> }, ...(manager ? [{ key: 'go', header: 'Actions', hideHeader: true, render: (m) => <Btn size="sm" variant="ghost" onClick={() => setDialog({ kind: 'editMember', m })} aria-label={`Change access for ${m.name}`}>Change</Btn> }] : []),
        ]} />
      </Card>
      {dialog?.kind === 'submit' && <ConfirmDialog title="Submit for approval" rows={[{ label: w.name, value: i.name }, { label: 'Licence', value: i.licenceNumber }, { label: 'Documents', value: i.documents.length }]} consequences={['AgriConnect reviews your details and documents.', 'You cannot edit them during the review.']} confirmLabel="Submit" onConfirm={apiSubmitInstitution} success={() => ({ title: 'Submitted', message: 'We will notify you when the review is done.' })} onClose={close} />}
      {dialog?.kind === 'doc' && <ConfirmDialog title="Add document" confirmLabel="Upload" confirmingLabel="Uploading…" initialState={{ docType: w.licence, expiresAt: '', file: null }}
        renderFields={(s, set) => <><Input id="id-type" label="What is this document?" value={s.docType} onChange={(v) => set({ docType: v })} maxLength={80} /><Input id="id-exp" label="Expires on (optional)" type="date" value={s.expiresAt} onChange={(v) => set({ expiresAt: v })} /><FileInput id="id-file" label="File" file={s.file} onChange={(x) => set({ file: x })} /></>}
        validate={(s) => (s.docType.trim().length < 2 ? 'Name the document.' : !s.file ? 'Choose a file.' : fileProblem(s.file))} onConfirm={({ state: s }) => apiAddInstitutionDocument({ docType: s.docType.trim(), expiresAt: s.expiresAt }, s.file)} onClose={close} />}
      {dialog?.kind === 'removeDoc' && <ConfirmDialog title="Remove document" danger rows={[{ label: 'Document', value: dialog.d.docType }]} confirmLabel="Remove" onConfirm={() => apiRemoveInstitutionDocument(dialog.d.id)} onClose={close} />}
      {dialog?.kind === 'member' && <ConfirmDialog title="Add staff" description="The person needs their own approved account on AgriConnect first." confirmLabel="Add staff" initialState={{ identifier: '', memberRole: 'APPROVER' }}
        renderFields={(s, set) => <><Input id="im-id" label="Their phone, email or AgriConnect ID" value={s.identifier} onChange={(v) => set({ identifier: v })} maxLength={120} /><MemberRole value={s.memberRole} onChange={(v) => set({ memberRole: v })} /></>}
        validate={(s) => (s.identifier.trim().length < 3 ? 'Enter their phone, email or AgriConnect ID.' : null)} onConfirm={({ state: s }) => apiAddInstitutionMember(s.identifier.trim(), s.memberRole)} onClose={close} />}
      {dialog?.kind === 'editMember' && <ConfirmDialog title={`Change access for ${dialog.m.name}`} confirmLabel="Save" initialState={{ memberRole: dialog.m.memberRole, isActive: dialog.m.isActive }}
        renderFields={(s, set) => <><MemberRole value={s.memberRole} onChange={(v) => set({ memberRole: v })} /><Check label={`This person can use the ${w.portal}`} checked={s.isActive} onChange={(v) => set({ isActive: v })} /></>} onConfirm={({ state: s }) => apiUpdateInstitutionMember(dialog.m.id, s)} onClose={close} />}
    </div>
  );
}
const MemberRole = ({ value, onChange }) => <Select id="im-role" label="Role" value={value} onChange={onChange} options={[['PREPARER', 'Preparer: reviews and enters details'], ['APPROVER', 'Approver: also approves and confirms money'], ['MANAGER', 'Manager: also manages products and staff']]} />;

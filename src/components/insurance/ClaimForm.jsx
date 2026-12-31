import { useRef, useState } from 'react';
import { apiAddClaimDocument, apiSubmitClaim } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import useRequestId from '../../lib/useRequestId';
import { RISK, RISKS, day, pkr, todayInput } from '../../lib/insurance';
import { Alert, RequestFlowModal } from '../ui';
import { Area, Field, FileInput, Grid, Input, Select, fileProblem } from './shared';
import { inputStyle } from '../ui/formStyles';

export default function ClaimForm({ policy: p, onClose, onDone }) {
  const { openLogin } = useAuth();
  const end = (p.cancelEffectiveOn && p.cancelEffectiveOn < p.coverTo ? p.cancelEffectiveOn : p.coverTo).slice(0, 10);
  const [f, setF] = useState({ basis: 'INDIVIDUAL', incidentDate: '', incidentType: '', location: '', description: '', estimatedLoss: '' });
  const [photos, setPhotos] = useState([]);
  const [report, setReport] = useState(null);
  const made = useRef(null);
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));
  const data = { ...f, location: f.location.trim(), description: f.description.trim(), estimatedLoss: Number(f.estimatedLoss) };
  const key = useRequestId(JSON.stringify(data));
  const submit = async () => {
    const c = await apiSubmitClaim(p.id, data, key());
    made.current = c.id;
    let failed = 0;
    for (const [i, x] of photos.entries()) await apiAddClaimDocument(c.id, 'CLAIM_PHOTO', `Photograph ${i + 1}`, x).catch(() => { failed += 1; });
    if (report) await apiAddClaimDocument(c.id, 'CLAIM_DOCUMENT', 'Supporting document', report).catch(() => { failed += 1; });
    return { ...c, failed };
  };
  return (
    <RequestFlowModal title="Make a claim" width={620} stepLabels={['Details', 'Review', 'Sent']} onClose={onClose} onDone={() => onDone(made.current)} onLogin={openLogin}
      form={<>
        <Alert tone="info" title="What this policy asks for" style={{ marginBottom: 14 }}><span style={{ whiteSpace: 'pre-wrap' }}>{p.terms.claimsProcess}</span>{p.terms.claimNoticeDays ? ` Report a loss within ${p.terms.claimNoticeDays} days.` : ''}</Alert>
        <Grid>
          {p.terms.areaTrigger && <Select id="cl-b" label="Type of claim" value={f.basis} onChange={set('basis')} options={[['INDIVIDUAL', 'My own loss'], ['AREA_EVENT', 'An event declared for my area']]} />}
          <Select id="cl-t" label="What happened?" value={f.incidentType} onChange={set('incidentType')} options={[['', 'Choose'], ...[...RISKS[p.category], 'OTHER'].map((r) => [r, RISK[r]])]} /><Input id="cl-d" label="Date it happened" type="date" min={p.coverFrom.slice(0, 10)} max={end < todayInput() ? end : todayInput()} value={f.incidentDate} onChange={set('incidentDate')} />
          <Input id="cl-l" label="Where?" value={f.location} onChange={set('location')} maxLength={300} /><Input id="cl-e" label="Estimated loss (₨)" type="number" min="0" step="0.01" value={f.estimatedLoss} onChange={set('estimatedLoss')} />
        </Grid>
        <Area id="cl-x" label="Describe what happened" rows={4} value={f.description} onChange={set('description')} hint="At least 20 characters" />
        <Field id="cl-p" label="Photographs (optional, up to 10)" hint={photos.length ? `${photos.length} chosen` : 'JPG or PNG, up to 10 MB each'}><input id="cl-p" type="file" multiple accept="image/jpeg,image/png" onChange={(e) => setPhotos([...e.target.files].slice(0, 10))} style={{ ...inputStyle, padding: 7 }} /></Field>
        <FileInput id="cl-f" label="Report or other document (optional)" file={report} onChange={setReport} />
      </>}
      validate={() => (!f.incidentType ? 'Choose what happened.' : !f.incidentDate ? 'Enter the date.' : f.incidentDate < p.coverFrom.slice(0, 10) || f.incidentDate > end ? `This policy covers ${day(p.coverFrom)} to ${day(end)}.` : f.incidentDate > todayInput() ? 'The date cannot be in the future.' : data.location.length < 3 ? 'Say where it happened.' : !(data.estimatedLoss >= 1) ? 'Enter the estimated loss.' : data.description.length < 20 ? 'Describe what happened in at least 20 characters.' : [...photos, report].map(fileProblem).find(Boolean) || null)}
      reviewNotice="Tell the truth. The insurer checks the claim and decides. AgriConnect cannot approve or refuse it."
      summaryRows={[{ label: 'Policy', value: p.policyNumber }, { label: 'What happened', value: RISK[f.incidentType] }, { label: 'Date', value: day(f.incidentDate) }, { label: 'Where', value: f.location }, { label: 'Estimated loss', value: pkr(f.estimatedLoss) }, { label: 'Description', value: f.description }, { label: 'Photographs', value: String(photos.length) }, { label: 'Document', value: report?.name || 'None' }]}
      confirmLabel="Send claim" confirmingLabel="Sending…" onSubmit={submit}
      success={(c) => ({ icon: 'shield', title: 'Claim sent', reference: c.claimNumber, referenceLabel: 'Claim', message: c.failed ? `${c.failed} file(s) could not be uploaded. Open the claim to add them again.` : 'The insurer will review it.', status: 'Waiting for the insurer', nextSteps: ['The insurer may ask questions or inspect the goods.', 'It then approves or refuses the claim and tells you why.', 'If approved, the insurer pays you directly.'] })} />
  );
}

// Order a laboratory test of delivered goods: the buyer's inspection, a second test, or a change of laboratory.
import { useEffect, useState } from 'react';
import { apiChangeCaseLab, apiGetInspectionLabs, apiOrderInspection, apiVerifyCase } from '../../lib/api';
import { describeError } from '../../lib/errors';
import { day, todayInput } from '../../lib/auctions';
import { Alert, LoadingState, RequestFlowModal } from '../ui';
import { Area, Input, Select } from './shared';

const TITLES = { inspection: 'Order an inspection', verification: 'Order a second test', lab: 'Choose another laboratory' };
export default function InspectionModal({ awardId, caseId, kind = 'inspection', notice, onDone, onClose }) {
  const [labs, setLabs] = useState(null);
  const [f, setF] = useState({ agencyId: '', preferredDate: todayInput(), sampleLocation: '', note: '' });
  const on = (k) => (v) => setF((s) => ({ ...s, [k]: v }));
  useEffect(() => { apiGetInspectionLabs(awardId).then((r) => setLabs({ rows: r || [] })).catch((e) => setLabs({ error: describeError(e).message })); }, [awardId]);
  const lab = labs?.rows?.find((l) => l.agencyId === f.agencyId);
  const submit = () => {
    const data = { agencyId: f.agencyId, preferredDate: f.preferredDate, sampleLocation: f.sampleLocation.trim(), ...(f.note.trim() && { note: f.note.trim() }) };
    return kind === 'verification' ? apiVerifyCase(caseId, data) : kind === 'lab' ? apiChangeCaseLab(caseId, data) : apiOrderInspection(awardId, data);
  };
  return (
    <RequestFlowModal
      title={TITLES[kind]} stepLabels={['Details', 'Review', 'Sent']} canReview={!!labs?.rows?.length}
      form={!labs ? <LoadingState label="Finding laboratories…" /> : labs.error ? <Alert tone="danger">{labs.error}</Alert> : labs.rows.length === 0 ? <Alert tone="warn">No other approved laboratory can do every measurement. Report a problem on the award, and AgriConnect will help.</Alert> : (
        <>
          {notice && <Alert tone="info" style={{ marginBottom: 14 }}>{notice}</Alert>}
          <Select id="in-lab" label="Laboratory" value={f.agencyId} onChange={on('agencyId')} options={[['', 'Choose a laboratory'], ...labs.rows.map((l) => [l.agencyId, `${l.name}, ${l.city}`])]} hint="Laboratories already involved are not listed." />
          <Input id="in-place" label="Where the goods are now" value={f.sampleLocation} onChange={on('sampleLocation')} maxLength={300} /><Input id="in-date" label="Preferred sampling date" type="date" min={todayInput()} value={f.preferredDate} onChange={on('preferredDate')} /><Area id="in-note" label="Note (optional)" value={f.note} onChange={on('note')} />
        </>
      )}
      validate={() => (!lab ? 'Choose a laboratory.' : f.sampleLocation.trim().length < 5 ? 'Enter where the goods are.' : !f.preferredDate ? 'Choose a date.' : null)}
      reviewNotice="You pay the laboratory for this test. Keep the goods separate and unused until the result is ready."
      summaryRows={[{ label: 'Laboratory', value: lab?.name }, { label: 'Goods are at', value: f.sampleLocation }, { label: 'Sampling date', value: day(f.preferredDate) }, { label: 'Note', value: f.note }]}
      confirmLabel="Send request" confirmingLabel="Sending…" onSubmit={submit}
      success={(c) => ({ icon: 'lab', title: 'Request sent', reference: c.caseNumber, referenceLabel: 'Case', message: 'The order cannot be completed until this is finished.', nextSteps: ['The laboratory sends its price. Accept it under Testing.', 'AgriConnect compares the results with the certificate.', 'You are told as soon as the result is ready.'], secondary: onDone && { label: 'Open case', onClick: () => onDone(c) } })}
      onClose={onClose}
    />
  );
}

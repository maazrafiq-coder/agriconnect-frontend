// Ask an approved laboratory to sample and test goods stored in a warehouse. The certificate it issues belongs to these goods only.
import { useEffect, useState } from 'react';
import { apiGetCertificateLabs, apiRequestLotTest } from '../../lib/api';
import { describeError } from '../../lib/errors';
import useRequestId from '../../lib/useRequestId';
import { day, todayInput, tonnes } from '../../lib/auctions';
import { Alert, LoadingState, RequestFlowModal, SummaryRows } from '../ui';
import { Area, Check, Heading, Input, Select } from './shared';

export default function LotTestModal({ options, receiptId: first, onClose }) {
  const [receiptId, setReceiptId] = useState(first || (options.receipts.length === 1 ? options.receipts[0].id : ''));
  const receipt = options.receipts.find((r) => r.id === receiptId);
  const [cropId, setCropId] = useState('');
  const crop = options.crops.find((c) => c.id === cropId);
  const [stageId, setStageId] = useState('');
  const [labs, setLabs] = useState(null);
  const [agencyId, setAgencyId] = useState('');
  const [extra, setExtra] = useState([]);
  const [date, setDate] = useState(todayInput());
  const [notes, setNotes] = useState('');
  const key = useRequestId(JSON.stringify([receiptId, cropId, stageId, agencyId, extra, date, notes]));
  // The receipt names a commodity; suggest the matching crop, which the person can correct.
  useEffect(() => { if (receipt) setCropId(options.crops.find((c) => c.name.toLowerCase() === receipt.commodity.trim().toLowerCase())?.id || ''); }, [receiptId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setLabs(null); setAgencyId(''); setExtra([]); setStageId('');
    if (!cropId) return undefined;
    let stale = false;
    apiGetCertificateLabs(cropId).then((r) => !stale && setLabs({ rows: r || [] })).catch((e) => !stale && setLabs({ error: describeError(e).message }));
    return () => { stale = true; };
  }, [cropId]);
  const lab = labs?.rows?.find((l) => l.agencyId === agencyId);
  const required = (crop?.metrics || []).filter((m) => m.required);
  const optional = (lab?.metrics || []).filter((m) => !required.some((r) => r.id === m.id));
  const all = [...required, ...optional.filter((m) => extra.includes(m.id))];
  return (
    <RequestFlowModal
      title="Request a lot certificate" width={600} stepLabels={['Details', 'Review', 'Sent']}
      form={options.receipts.length === 0 ? <Alert tone="warn" title="No stored goods yet">You need goods in an AgriConnect warehouse, with an active receipt.</Alert> : (
        <>
          <Select id="lt-receipt" label="Goods to test" value={receiptId} onChange={setReceiptId} options={[['', 'Choose stored goods'], ...options.receipts.map((r) => [r.id, `${r.commodity}${r.variety ? ` (${r.variety})` : ''}, ${r.availableTons} tons free, ${r.warehouse.name}, ${r.receiptNumber}`])]} />
          {receipt && <Select id="lt-crop" label="Crop" value={cropId} onChange={setCropId} options={[['', 'Choose the crop'], ...options.crops.map((c) => [c.id, c.name])]} />}
          {crop?.stages.length > 0 && <Select id="lt-stage" label="Form of the goods" value={stageId} onChange={setStageId} options={[['', 'Not stated'], ...crop.stages.map((s) => [s.id, s.name])]} />}
          {crop && !labs && <LoadingState label="Finding laboratories…" />}
          {labs?.error && <Alert tone="danger">{labs.error}</Alert>}
          {labs?.rows?.length === 0 && <Alert tone="warn">No approved laboratory offers every required measurement for {crop.name} yet.</Alert>}
          {labs?.rows?.length > 0 && (
            <>
              <Select id="lt-lab" label="Laboratory" value={agencyId} onChange={setAgencyId} options={[['', 'Choose a laboratory'], ...labs.rows.map((l) => [l.agencyId, `${l.name}, ${l.city}, about ${l.turnaroundHours} hours`])]} hint={lab?.accreditations?.length ? `Accreditation: ${lab.accreditations.join(', ')}` : undefined} />
              <Heading>Measurements</Heading>
              <p style={{ fontSize: 13, margin: '0 0 10px' }}>Always tested: {required.map((m) => m.name).join(', ')}.</p>
              {optional.map((m) => <Check key={m.id} checked={extra.includes(m.id)} label={`Also test ${m.name}`} onChange={(on) => setExtra((x) => (on ? [...x, m.id] : x.filter((i) => i !== m.id)))} />)}
              <Input id="lt-date" label="Preferred sampling date" type="date" min={todayInput()} value={date} onChange={setDate} />
              <Area id="lt-notes" label="Notes for the laboratory (optional)" value={notes} onChange={setNotes} />
            </>
          )}
        </>
      )}
      canReview={!!labs?.rows?.length} validate={() => (!receipt ? 'Choose the goods to test.' : !lab ? 'Choose a laboratory.' : !date ? 'Choose a sampling date.' : null)}
      reviewNotice="The laboratory must take the sample itself at the warehouse. It sends you its price first; testing starts only after you accept it."
      review={receipt && lab ? <SummaryRows rows={[{ label: 'Goods', value: `${receipt.commodity}, ${tonnes(receipt.availableTons)}` }, { label: 'Receipt', value: receipt.receiptNumber }, { label: 'Warehouse', value: `${receipt.warehouse.name}, ${receipt.warehouse.city}` }, { label: 'Laboratory', value: lab.name }, { label: 'Measurements', value: all.map((m) => m.name).join(', ') }, { label: 'Sampling date', value: day(date) }]} /> : null}
      confirmLabel="Send request" confirmingLabel="Sending…"
      onSubmit={() => apiRequestLotTest({ receiptId, cropId, agencyId, metricIds: all.map((m) => m.id), preferredDate: date, ...(stageId && { stageId }), ...(notes.trim() && { notes: notes.trim() }) }, key())}
      success={(r) => ({ icon: 'lab', title: 'Request sent', reference: r.requestNumber, referenceLabel: 'Request', status: 'Waiting for the laboratory’s price', nextSteps: ['The laboratory sends its price.', 'You accept it under Testing.', 'After the report, the laboratory issues the certificate.'] })}
      onClose={onClose}
    />
  );
}

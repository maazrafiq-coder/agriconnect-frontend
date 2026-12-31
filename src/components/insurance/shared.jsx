// Pieces shared by the applicant, insurer and administrator insurance screens.
import { apiGetInsuranceDocumentUrl } from '../../lib/api';
import { CLAIM_STATUS, FEE_STATUS, PAY_STATUS, POLICY_STATUS, QUOTE_STATUS, RISK, SEASON, TENURE, contribution, day, eventName, moment, pkr, riskNames, structureName, tonnes } from '../../lib/insurance';
import { ConfirmDialog, DataTable, SummaryRows } from '../ui';
import { Documents, Facts, FileInput, Heading, Input, Status, fileProblem, openSigned } from '../loans/shared';
import T from '../../theme';

export { Area, Check, Facts, Field, FileInput, Grid, Heading, Input, Select, Status, fileProblem, openSigned } from '../loans/shared';
export { Muted, Two } from '../auctions/shared';
export const cards = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(210px,100%),1fr))', gap: 12, marginBottom: 20 };
export const QuoteStatus = ({ value }) => <Status map={QUOTE_STATUS} value={value} />;
export const PolicyStatus = ({ value }) => <Status map={POLICY_STATUS} value={value} />;
export const ClaimStatus = ({ value }) => <Status map={CLAIM_STATUS} value={value} />;
export const FeeStatus = ({ value }) => <Status map={FEE_STATUS} value={value} />;
export const Text = ({ title, children }) => (children ? <><Heading>{title}</Heading><p style={{ fontSize: 13, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', margin: 0 }}>{children}</p></> : null);

/** Premium, tax, fees and total, each on its own line. AgriConnect's fee is never added to what the insurer is paid. */
export const Cost = ({ x, structure, platformFee }) => (
  <SummaryRows rows={[
    { label: 'Insured value', value: pkr(x.sumInsured) }, { label: contribution(structure), value: pkr(x.premium) }, { label: 'Tax', value: pkr(x.tax) }, { label: 'Insurer fees', value: pkr(x.insurerFee) }, { label: 'Total to pay the insurer', value: pkr(x.total), accent: T.green },
    platformFee > 0 && { label: 'AgriConnect processing fee (separate)', value: pkr(platformFee) }, { label: 'Deductible: the part of a loss you carry', value: x.deductible },
  ].filter(Boolean)} />
);
export const CoverText = ({ t }) => (
  <>
    <Text title="What is covered">{[riskNames(t.risks, t.otherRisks), t.coverage].filter(Boolean).join('\n')}</Text><Text title="What is not covered">{t.exclusions}</Text><Text title="Conditions">{t.conditions}</Text>
    <Text title="Area-wide events">{t.areaTrigger}</Text><Text title="How to claim">{[t.claimsProcess, t.claimNoticeDays && `Report a loss within ${t.claimNoticeDays} days.`].filter(Boolean).join('\n')}</Text>
  </>
);
export const SubjectFacts = ({ x }) => {
  const s = x.subject || {}, d = x.details || {};
  return (
    <Facts rows={[
      ['Goods', x.commodity], [x.category === 'CROP' ? 'Expected harvest' : 'Quantity', tonnes(x.quantityTons)], x.declaredValue != null && ['Declared value', pkr(x.declaredValue)], ['Warehouse', s.warehouse && `${s.warehouse}, ${s.city}`], ['Receipt', s.receiptNumber], ['Storage ends', s.storageEndsOn && day(s.storageEndsOn)],
      ['Pledged to', s.pledgedTo], ['Booking', s.requestNumber], ['Order', s.orderNumber], ['Auction award', s.awardNumber], ['From', s.origin], ['To', s.destination], ['Transporter', s.transporter], ['Vehicle', [s.vehicleType, s.vehicleRegNo].filter(Boolean).join(', ')], ['Dispatch', d.dispatchDate && day(d.dispatchDate)], ['Expected delivery', d.expectedDeliveryDate && day(d.expectedDeliveryDate)], ['Packaging', d.packaging],
      ['Plot', s.plot && [s.plot, s.village, s.city].filter(Boolean).join(', ')], ['Area under crop', d.areaAcres && `${d.areaAcres} of ${s.plotAcres} acres`], ['Land', TENURE[s.tenure]], ['Map location', s.gps], ['Season', SEASON[d.season]], ['Sowing', d.sowingDate && day(d.sowingDate)], ['Harvest', d.harvestDate && day(d.harvestDate)],
    ].filter(Boolean)} />
  );
};
const MOVES = { RECEIVED: 'Received', ISSUED: 'Issued', GATE_OUT: 'Left the warehouse' };
/** What AgriConnect's own records say, for the insurer. */
export const Records = ({ r }) => (r ? (
  <>
    <Heading>AgriConnect records</Heading>
    <Facts rows={[['Receipt', r.receiptNumber], ['Booking', r.requestNumber], ['Status', r.status?.toLowerCase().replace(/_/g, ' ')], ['Stored now', r.storedTons != null && tonnes(r.storedTons)], ['Transporter', r.transporter], ['Vehicle', r.vehicleRegNo], ['Driver', r.driverName], ['Picked up', r.pickedUpAt && moment(r.pickedUpAt)], ['Delivered', r.deliveredAt && moment(r.deliveredAt)], ['Delivered quantity', r.deliveredTons != null && tonnes(r.deliveredTons)], ['Transport disputes', r.disputes?.length || null]].map(([k, v]) => [k, v || null])} />
    {r.movements?.length > 0 && <div style={{ marginTop: 10 }}><DataTable ariaLabel="Stock movements" rowKey={(m) => `${m.at}${m.kind}`} rows={r.movements} columns={[{ key: 'at', header: 'When', render: (m) => moment(m.at) }, { key: 'kind', header: 'Movement', render: (m) => MOVES[m.kind] || m.kind.toLowerCase().replace(/_/g, ' ') }, { key: 'q', header: 'Tons', render: (m) => m.quantityTons }]} /></div>}
  </>
) : null);
export const Person = ({ p }) => <Facts rows={[['Name', p.businessName ? `${p.businessName} (${p.name})` : p.name], ['AgriConnect ID', p.agriConnectId], ['Account', p.role?.toLowerCase()], ['City', p.city], ['Phone', p.phone], ['Email', p.email]]} />;

export const openInsuranceDocument = (id) => openSigned(() => apiGetInsuranceDocumentUrl(id));
export const Docs = ({ documents, emptyText }) => <Documents documents={documents} open={(d) => openInsuranceDocument(d.id)} emptyText={emptyText} />;
export const History = ({ events = [] }) => (
  <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
    {events.map((e) => (
      <li key={e.id} style={{ borderLeft: `2px solid ${T.border}`, padding: '0 0 12px 14px', fontSize: 13 }}>
        <strong>{eventName(e.type)}</strong> <span style={{ color: T.muted }}>{moment(e.createdAt)}</span>{e.note && <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{e.note}</div>}
      </li>
    ))}
  </ol>
);
export const PolicyPayments = ({ payments = [], actions }) => (payments.length === 0 ? <div style={{ fontSize: 13, color: T.muted }}>No payments yet.</div> : (
  <DataTable ariaLabel="Payments" rows={payments} columns={[
    { key: 'n', header: 'Payment', render: (p) => <span>{p.kind === 'REFUND' ? 'Refund' : 'Payment'} {p.paymentNumber}<br /><span style={{ color: T.muted, fontSize: 12 }}>Ref. {p.reference}</span></span> }, { key: 'd', header: 'Date', render: (p) => day(p.paidOn), nowrap: true }, { key: 'a', header: 'Amount', render: (p) => <strong>{pkr(p.amount)}</strong> },
    { key: 's', header: 'Status', render: (p) => <span><Status map={PAY_STATUS} value={p.status} />{p.statusNote && <span style={{ display: 'block', fontSize: 12, color: T.muted }}>{p.statusNote}</span>}</span> },
    { key: 'go', header: 'Actions', hideHeader: true, render: (p) => <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{p.documents.map((d) => <button key={d.id} type="button" onClick={() => openInsuranceDocument(d.id)} style={{ background: 'none', border: 0, color: T.green, textDecoration: 'underline', cursor: 'pointer', font: 'inherit' }}>Proof</button>)}{actions?.(p)}</span> },
  ]} />
));
export const ClaimFacts = ({ c }) => (
  <Facts rows={[
    ['Policy', c.policy.policyNumber], ['What happened', RISK[c.incidentType] || c.incidentType], ['When', day(c.incidentDate)], ['Where', c.location], ['Estimated loss', pkr(c.estimatedLoss)], c.basis === 'AREA_EVENT' && ['Type', 'Area-wide event'], c.assessedLoss != null && ['Assessed loss', pkr(c.assessedLoss)],
    c.approvedAmount != null && ['Approved', pkr(c.approvedAmount)], c.settledOn && ['Paid', `${pkr(c.settlementAmount)}, ${day(c.settledOn)}, ref. ${c.settlementReference}`], c.receivedAt && ['Receipt confirmed', day(c.receivedAt)],
  ].filter(Boolean)} />
);
export const Complaint = ({ c, children }) => (
  <div style={{ border: `1px solid ${T.border}`, borderRadius: T.radius, padding: 12, marginBottom: 8, fontSize: 13 }}>
    <strong>{c.subject}</strong> <span style={{ color: T.muted }}>{c.complaintNumber}, {day(c.createdAt)}, {c.status === 'OPEN' ? 'open' : 'closed'}</span>
    <p style={{ margin: '4px 0', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{c.description}</p>
    {c.insurerReply && <p style={{ margin: '4px 0' }}><strong>Insurer:</strong> {c.insurerReply}</p>}{c.resolution && <p style={{ margin: '4px 0' }}><strong>AgriConnect:</strong> {c.resolution}</p>}{children}
  </div>
);
export const productFacts = (p) => [['Type', structureName(p.structure)], ['Covers', riskNames(p.risks, p.otherRisks)]];

/** A titled text box that sends one note. */
export const NoteDialog = ({ min = 3, label = 'Message', ...rest }) => <ConfirmDialog reasonLabel={label} reasonRequired validate={(_, r) => (r.length < min ? `Write at least ${min} characters.` : null)} {...rest} />;
export const DocumentDialog = ({ label = '', onSave, onClose }) => (
  <ConfirmDialog title="Add a document" confirmLabel="Upload" confirmingLabel="Uploading…" initialState={{ label, file: null }} onClose={onClose} onConfirm={({ state: s }) => onSave(s.label.trim(), s.file)}
    renderFields={(s, set) => <><Input id="nd-label" label="What is this document?" value={s.label} onChange={(v) => set({ label: v })} maxLength={120} /><FileInput id="nd-file" label="File" file={s.file} onChange={(f) => set({ file: f })} /></>}
    validate={(s) => (s.label.trim().length < 2 ? 'Name the document.' : !s.file ? 'Choose a file.' : fileProblem(s.file))} />
);

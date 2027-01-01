// Pieces shared by the borrower, bank and admin loan screens.
import T from '../../theme';
import { Badge, Btn, DataTable, EmptyState } from '../ui';
import { notify } from '../../lib/notify';
import { inputStyle, labelStyle } from '../ui/formStyles';
import { APPLICATION_STATUS, LOAN_STATUS, PAYMENT_STATUS, SCHEDULE_STATUS, costWord, day, eventLabel, moment, pkr } from '../../lib/loans';

export const Status = ({ map, value }) => { const [label, type] = map[value] || [value, 'gray']; return <Badge label={label} type={type} />; };
export const ApplicationStatus = ({ value }) => <Status map={APPLICATION_STATUS} value={value} />;
export const LoanStatus = ({ value }) => <Status map={LOAN_STATUS} value={value} />;

export const Field = ({ id, label, hint, children }) => (
  <div style={{ marginBottom: 12 }}>
    <label htmlFor={id} style={labelStyle}>{label}</label>
    {children}
    {hint && <div style={{ fontSize: 12, color: T.muted, marginTop: 4 }}>{hint}</div>}
  </div>
);
export const Input = ({ id, label, hint, value, onChange, ...rest }) => (
  <Field id={id} label={label} hint={hint}><input id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value)} style={inputStyle} {...rest} /></Field>
);
export const Area = ({ id, label, hint, value, onChange, rows = 2 }) => (
  <Field id={id} label={label} hint={hint}><textarea id={id} rows={rows} value={value ?? ''} onChange={(e) => onChange(e.target.value)} style={{ ...inputStyle, resize: 'vertical' }} /></Field>
);
export const Select = ({ id, label, hint, value, onChange, options, ...rest }) => (
  <Field id={id} label={label} hint={hint}><select id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value)} style={inputStyle} {...rest}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
);
export const Check = ({ label, checked, onChange }) => (
  <label style={{ display: 'flex', gap: 9, alignItems: 'flex-start', fontSize: 13, lineHeight: 1.5, marginBottom: 10, cursor: 'pointer' }}>
    <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} style={{ marginTop: 3, width: 16, height: 16, flexShrink: 0 }} /><span>{label}</span>
  </label>
);
export const FileInput = ({ id, label, hint, file, onChange }) => (
  <Field id={id} label={label} hint={hint || 'JPG, PNG or PDF, up to 10 MB'}>
    <input id={id} type="file" accept="image/jpeg,image/png,application/pdf" onChange={(e) => onChange(e.target.files?.[0] || null)} style={{ ...inputStyle, padding: 7 }} />
    {file && <div style={{ fontSize: 12, color: T.muted, marginTop: 4 }}>{file.name}</div>}
  </Field>
);
export const fileProblem = (f) => (f && f.size > 10 * 1024 * 1024 ? `${f.name} is larger than 10 MB.` : null);
export const Grid = ({ children, min = 200 }) => <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fit,minmax(min(${min}px,100%),1fr))`, gap: '0 14px' }}>{children}</div>;
export const Heading = ({ children }) => <h4 style={{ margin: '20px 0 8px', fontSize: 14, fontWeight: 600, color: T.green }}>{children}</h4>;
export const Facts = ({ rows }) => (
  <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 12, margin: 0 }}>
    {rows.filter((r) => r && r[1] !== undefined && r[1] !== null && r[1] !== '').map(([k, v]) => (
      <div key={k}><dt style={{ fontSize: 12, color: T.muted }}>{k}</dt><dd style={{ margin: 0, fontSize: 14, fontWeight: 600, overflowWrap: 'anywhere' }}>{v}</dd></div>
    ))}
  </dl>
);

// The tab is opened before the request, or the browser blocks it as a pop-up.
export async function openSigned(getUrl) {
  const tab = window.open('', '_blank');
  try { const { url } = await getUrl(); if (tab) tab.location.href = url; else window.location.assign(url); }
  catch (e) { tab?.close(); notify(e.message || 'Could not open the document.'); }
}

export const Documents = ({ documents = [], open, remove, emptyText = 'No documents yet.' }) => (documents.length === 0
  ? <div style={{ fontSize: 13, color: T.muted }}>{emptyText}</div>
  : (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      {documents.map((d) => (
        <li key={d.id} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', padding: '8px 0', borderBottom: `1px solid ${T.border}`, fontSize: 13 }}>
          <span style={{ flex: '1 1 180px', minWidth: 0, overflowWrap: 'anywhere' }}><strong>{d.label || d.docType}</strong><br /><span style={{ color: T.muted }}>{d.fileName}</span></span>
          {d.badge}
          <Btn size="sm" variant="ghost" onClick={() => open(d)} aria-label={`Open ${d.label || d.docType || d.fileName}`}>Open</Btn>
          {remove && <Btn size="sm" variant="ghost" onClick={() => remove(d)} aria-label={`Remove ${d.label || d.docType}`}>Remove</Btn>}
        </li>
      ))}
    </ul>
  ));

export const Schedule = ({ rows, structure }) => (rows?.length
  ? (
    <DataTable ariaLabel="Repayment schedule" rowKey={(r) => r.number} rows={rows} columns={[
      { key: 'number', header: 'No.' }, { key: 'dueDate', header: 'Due', render: (r) => day(r.dueDate), nowrap: true }, { key: 'principal', header: 'Principal', render: (r) => pkr(r.principal) },
      { key: 'markup', header: costWord(structure), render: (r) => pkr(r.markup) }, { key: 'charges', header: 'Charges', render: (r) => pkr(r.charges) }, { key: 'total', header: 'Total', render: (r) => <strong>{pkr(r.total ?? r.principal + r.markup + r.charges)}</strong> },
      ...(rows[0].status ? [{ key: 'remaining', header: 'Still due', render: (r) => pkr(r.remaining) }, { key: 'status', header: 'Status', render: (r) => <Status map={SCHEDULE_STATUS} value={r.status} /> }] : []),
    ]} />
  )
  : <div style={{ fontSize: 13, color: T.muted }}>The schedule appears once the bank confirms the disbursement.</div>);

export const Payments = ({ payments = [], openProof, actions }) => (payments.length === 0
  ? <div style={{ fontSize: 13, color: T.muted }}>No payments yet.</div>
  : (
    <DataTable ariaLabel="Payments" rows={payments} columns={[
      { key: 'paymentNumber', header: 'Payment', render: (p) => <span>{p.paymentNumber}<br /><span style={{ color: T.muted, fontSize: 12 }}>Ref. {p.reference}</span></span> },
      { key: 'paidOn', header: 'Paid on', render: (p) => day(p.paidOn), nowrap: true }, { key: 'amount', header: 'Amount', render: (p) => <strong>{pkr(p.amount)}</strong> },
      { key: 'status', header: 'Status', render: (p) => <span><Status map={PAYMENT_STATUS} value={p.status} />{p.closedReason && <span style={{ display: 'block', fontSize: 12, color: T.muted, marginTop: 3 }}>{p.closedReason}</span>}</span> },
      { key: 'go', header: 'Actions', hideHeader: true, render: (p) => <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{p.documents.map((d) => <Btn key={d.id} size="sm" variant="ghost" onClick={() => openProof(d)}>Proof</Btn>)}{actions?.(p)}</span> },
    ]} />
  ));

const ENTRY = { DISBURSEMENT: 'Disbursed', SCHEDULED_MARKUP: 'Scheduled cost', CHARGE: 'Charge', PAYMENT: 'Payment', WAIVER: 'Waived', REVERSAL: 'Reversal' };
export const Ledger = ({ entries = [], structure }) => (entries.length === 0 ? <EmptyState icon="list" title="No entries yet" /> : (
  <DataTable ariaLabel="Account entries" rows={entries} columns={[
    { key: 'effectiveOn', header: 'Date', render: (e) => day(e.effectiveOn), nowrap: true }, { key: 'type', header: 'Entry', render: (e) => ENTRY[e.type] || e.type },
    { key: 'component', header: 'On', render: (e) => ({ PRINCIPAL: 'Principal', MARKUP: costWord(structure), CHARGES: 'Charges' }[e.component]) },
    { key: 'description', header: 'Details' }, { key: 'amount', header: 'Amount', align: 'right', nowrap: true, render: (e) => `${e.amount < 0 ? '−' : ''}${pkr(Math.abs(e.amount))}` },
  ]} />
));

export const Timeline = ({ events = [] }) => (
  <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
    {events.map((e) => (
      <li key={e.id} style={{ borderLeft: `2px solid ${T.border}`, padding: '0 0 12px 14px', fontSize: 13 }}>
        <strong>{eventLabel(e.type)}</strong> <span style={{ color: T.muted }}>{moment(e.createdAt)}</span>
        {e.note && <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{e.note}</div>}
      </li>
    ))}
  </ol>
);

export const Disputes = ({ disputes = [], action }) => disputes.map((d) => (
  <div key={d.id} style={{ border: `1px solid ${T.border}`, borderRadius: T.radius, padding: 12, marginBottom: 8, fontSize: 13 }}>
    <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', flexWrap: 'wrap' }}><strong>{d.subject}</strong><Badge label={d.status === 'OPEN' ? 'Open' : 'Resolved'} type={d.status === 'OPEN' ? 'gold' : 'green'} /></div>
    <p style={{ margin: '4px 0', whiteSpace: 'pre-wrap' }}>{d.description}</p>
    {d.resolution && <p style={{ margin: '4px 0', color: T.muted }}>Outcome: {d.resolution}</p>}
    {d.status === 'OPEN' && action?.(d)}
  </div>
));

export const Balances = ({ loan }) => (
  <Facts rows={[
    ['Outstanding', pkr(loan.outstanding.total)], ['Principal', pkr(loan.outstanding.principal)], [costWord(loan.structure), pkr(loan.outstanding.markup)], ['Charges', pkr(loan.outstanding.charges)], ['Paid so far', pkr(loan.totalPaid)],
    loan.nextPayment && ['Next payment', `${pkr(loan.nextPayment.amount)}, ${day(loan.nextPayment.dueDate)}`], loan.overdueAmount > 0 && ['Overdue', `${pkr(loan.overdueAmount)}, ${loan.overdueDays} days`],
  ].filter(Boolean)} />
);
export const LoanFacts = ({ loan }) => (
  <Facts rows={[
    ['Loan amount', pkr(loan.principal)], ['Disbursed', loan.disbursementConfirmedAt ? pkr(loan.disbursedAmount) : 'Not yet'], ['Disbursement', loan.disbursementConfirmedAt && `${day(loan.disbursementDate)}, ${loan.disbursementMethod}, ref. ${loan.disbursementReference}`],
    ['Started', loan.startDate && day(loan.startDate)], ['Matures', loan.maturityDate && day(loan.maturityDate)], [`${costWord(loan.structure)} rate`, `${loan.terms?.annualRatePct}% a year`], ['Tenure', `${loan.tenureMonths} months`],
    ['Insurance', loan.insuranceReference && [loan.insuranceReference, loan.insuranceValidUntil && `until ${day(loan.insuranceValidUntil)}`].filter(Boolean).join(', ')], ['Goods', loan.receipt && `${loan.receipt.commodity}, receipt ${loan.receipt.receiptNumber}`], ['Pledged', loan.pledge && (loan.pledge.status === 'RELEASED' ? 'Released' : `${loan.pledge.quantityTons} tons`)],
  ]} />
);

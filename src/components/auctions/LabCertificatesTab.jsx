// Laboratory: issue a lot certificate from a finished report, and suspend or revoke one.
import { useCallback, useEffect, useState } from 'react';
import { apiIssueCertificate, apiLabCertificates, apiSetCertificateStatus } from '../../lib/api';
import { describeError } from '../../lib/errors';
import { CERTIFICATE_STATUS, day, todayInput } from '../../lib/auctions';
import { Btn, Card, ConfirmDialog, DataTable, EmptyState, ErrorState, LoadingState, PanelTitle, StatusBadge } from '../ui';
import { Check, Input, Muted, Status, Two, openCertificate } from './shared';

const endOfDay = (d) => new Date(`${d}T23:59:59`).toISOString();
const plus = (n) => new Date(Date.now() + n * 86400000 + 5 * 3600000).toISOString().slice(0, 10);
export default function LabCertificatesTab() {
  const [s, setS] = useState({ loading: true });
  const [issue, setIssue] = useState(null);
  const [change, setChange] = useState(null); // { c, status }
  const load = useCallback(() => apiLabCertificates().then((r) => setS({ requests: r.requests || [], certificates: r.certificates || [], maxDays: r.maxDays || 60 })).catch((e) => setS({ error: describeError(e).message })), []);
  useEffect(() => { load(); }, [load]);
  if (s.loading) return <LoadingState label="Loading certificates…" />;
  if (s.error) return <ErrorState message={s.error} onRetry={load} />;
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Card>
        <PanelTitle>Tests for warehouse lots</PanelTitle>
        <p style={{ fontSize: 13, margin: '0 0 12px' }}>Quote, test and report as usual under Test requests. After the report, issue the certificate here.</p>
        {s.requests.length === 0 ? <EmptyState icon="lab" title="No lot tests yet" /> : <DataTable ariaLabel="Lot tests" rows={s.requests} columns={[
          { key: 'n', header: 'Request', render: (r) => <Two a={r.requestNumber} b={`Sampling ${day(r.scheduledDate)}`} /> }, { key: 'g', header: 'Goods', render: (r) => <Two a={`${r.receipt.commodity}${r.lotTons ? `, ${r.lotTons} tons` : ''}`} b={`Receipt ${r.receipt.receiptNumber}, ${r.receipt.warehouse.name}`} /> }, { key: 's', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          { key: 'go', header: 'Certificate', render: (r) => (r.certified ? 'Issued' : r.status === 'COMPLETED' ? <Btn size="sm" onClick={() => setIssue(r)} aria-label={`Issue certificate for ${r.requestNumber}`}>Issue certificate</Btn> : <Muted>After the report</Muted>) },
        ]} />}
      </Card>
      <Card>
        <PanelTitle>Issued certificates</PanelTitle>
        {s.certificates.length === 0 ? <EmptyState icon="document" title="No certificates yet" /> : <DataTable ariaLabel="Issued certificates" rows={s.certificates} columns={[
          { key: 'n', header: 'Certificate', render: (c) => <Two a={c.certificateNumber} b={`Receipt ${c.receiptNumber}`} /> }, { key: 'v', header: 'Goods', render: (c) => `${c.variety}, ${c.certifiedTons} tons` }, { key: 'd', header: 'Valid until', render: (c) => day(c.validUntil) }, { key: 's', header: 'Status', render: (c) => <span><Status map={CERTIFICATE_STATUS} value={c.status} />{c.statusReason && <span style={{ display: 'block' }}><Muted>{c.statusReason}</Muted></span>}</span> },
          { key: 'go', header: 'Actions', hideHeader: true, render: (c) => <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><Btn size="sm" variant="ghost" onClick={() => openCertificate(c.id)}>Open</Btn>{c.status === 'VALID' && <Btn size="sm" variant="ghost" onClick={() => setChange({ c, status: 'SUSPENDED' })}>Suspend</Btn>}{c.status === 'SUSPENDED' && <Btn size="sm" variant="ghost" onClick={() => setChange({ c, status: 'VALID' })}>Restore</Btn>}{c.status !== 'REVOKED' && <Btn size="sm" variant="ghost" onClick={() => setChange({ c, status: 'REVOKED' })}>Revoke</Btn>}</span> },
        ]} />}
      </Card>
      {issue && (
        <ConfirmDialog
          title="Issue lot certificate" width={540} rows={[{ label: 'Request', value: issue.requestNumber }, { label: 'Receipt', value: issue.receipt.receiptNumber }, { label: 'Warehouse', value: issue.receipt.warehouse.name }]} consequences={['The results of your latest report are copied to the certificate.', 'Buyers rely on it to bid. It cannot be edited, only suspended or revoked.']}
          initialState={{ variety: issue.receipt.variety || '', tons: issue.lotTons ? String(issue.lotTons) : '', sampledAt: '', validUntil: plus(Math.min(30, s.maxDays)), ok: false }}
          renderFields={(f, set) => <><Input id="lc-v" label="Variety found" value={f.variety} onChange={(variety) => set({ variety })} maxLength={80} /><Input id="lc-t" label="Quantity the sample represents (tons)" type="number" min="0" step="0.001" value={f.tons} onChange={(tons) => set({ tons })} /><Input id="lc-s" label="Sample taken on" type="date" max={todayInput()} value={f.sampledAt} onChange={(sampledAt) => set({ sampledAt })} /><Input id="lc-u" label="Valid until" type="date" min={todayInput()} max={plus(s.maxDays)} value={f.validUntil} onChange={(validUntil) => set({ validUntil })} hint={`At most ${s.maxDays} days`} /><Check checked={f.ok} onChange={(ok) => set({ ok })} label="Our laboratory took this sample itself, from this lot, at the warehouse." /></>}
          validate={(f) => (f.variety.trim().length < 2 ? 'Enter the variety.' : !(Number(f.tons) > 0) ? 'Enter the quantity.' : !f.sampledAt ? 'Enter the sampling date.' : !f.validUntil ? 'Enter how long it is valid.' : !f.ok ? 'Confirm that your laboratory took the sample.' : null)} confirmLabel="Issue certificate" confirmingLabel="Issuing…"
          onConfirm={({ state: f }) => apiIssueCertificate({ requestId: issue.id, variety: f.variety.trim(), certifiedTons: Number(f.tons), sampledAt: f.sampledAt, validUntil: endOfDay(f.validUntil), sampledByLab: true })} success={(c) => ({ title: 'Certificate issued', reference: c.certificateNumber, message: 'The owner of the goods has been told.' })} onClose={() => { setIssue(null); load(); }}
        />
      )}
      {change && <ConfirmDialog title={{ VALID: 'Restore certificate', SUSPENDED: 'Suspend certificate', REVOKED: 'Revoke certificate' }[change.status]} danger={change.status === 'REVOKED'} rows={[{ label: 'Certificate', value: change.c.certificateNumber }]} consequences={change.status === 'VALID' ? ['It can be used for auctions again.'] : ['A live auction that uses it is cancelled.', 'The owner of the goods is told your reason.']} reasonLabel="Reason" reasonRequired validate={(_, r) => (r.length < 5 ? 'Give a reason of at least 5 characters.' : null)} confirmLabel={{ VALID: 'Restore', SUSPENDED: 'Suspend', REVOKED: 'Revoke' }[change.status]} onConfirm={({ reason }) => apiSetCertificateStatus(change.c.id, change.status, reason).then(() => undefined)} onClose={() => { setChange(null); load(); }} />}
    </div>
  );
}

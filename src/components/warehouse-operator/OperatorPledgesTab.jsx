// Goods held for a bank under eLoan. The warehouse confirms the hold, and later the bank's release.
// It never sees the loan amount.
import { useCallback, useEffect, useState } from 'react';
import { apiConfirmPledge, apiConfirmPledgeRelease, apiGetWarehousePledges, apiReportPledgeProblem, apiSetReceiptEwr } from '../../lib/api';
import { describeError } from '../../lib/errors';
import { PLEDGE_STATUS, day } from '../../lib/loans';
import { Alert, Btn, Card, ConfirmDialog, EmptyState, ErrorState, LoadingState, PanelTitle } from '../ui';
import { Area, Facts, Input, Status } from '../loans/shared';

export default function OperatorPledgesTab({ focusId, onChanged }) {
  const [state, setState] = useState({ loading: true });
  const [dialog, setDialog] = useState(null); // { kind, p, r }
  const load = useCallback(() => apiGetWarehousePledges().then((r) => setState({ rows: Array.isArray(r) ? r : [] })).catch((e) => setState({ error: describeError(e).message })), []);
  useEffect(() => { load(); }, [load]);
  if (state.loading) return <LoadingState label="Loading pledged goods…" />;
  if (state.error) return <ErrorState message={state.error} onRetry={load} />;
  if (!state.rows.length) return <EmptyState icon="bank" title="No goods pledged to a bank" subtitle="When a depositor uses stored goods for a loan, they appear here." />;
  const close = () => { setDialog(null); load(); onChanged?.(); };
  const { p, r, kind } = dialog || {};
  const about = p && [{ label: 'Bank', value: p.bank }, { label: 'Depositor', value: p.borrower }, { label: 'Receipt', value: p.receipt.receiptNumber }, { label: 'Commodity', value: p.receipt.commodity }];
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      {state.rows.map((x) => {
        const release = x.releases.find((y) => y.status === 'INSTRUCTED');
        return (
          <Card key={x.id} style={focusId === x.applicationId ? { outline: '2px solid currentColor' } : undefined}>
            <PanelTitle action={<Status map={PLEDGE_STATUS} value={x.status} />}>{x.status === 'RELEASED' ? `${x.receipt.commodity}, all released` : `${x.quantityTons} tons of ${x.receipt.commodity}`}</PanelTitle>
            {x.needsAcknowledgement && <Alert tone="warn" title="Confirm that you hold these goods" style={{ marginBottom: 12 }}>The bank sends the loan only after you confirm.</Alert>}
            {release && <Alert tone="warn" title={`The bank released ${release.quantityTons} tons`} style={{ marginBottom: 12 }}>Release {release.releaseNumber}. The goods stay on hold until you confirm.{release.note ? ` Note: ${release.note}` : ''}</Alert>}
            <Facts rows={[['Bank', x.bank], ['Depositor', x.borrower], ['Receipt', x.receipt.receiptNumber], ['EWR number', x.receipt.externalEwrNumber || 'Not recorded'], ['Warehouse', x.warehouse.name], ['On hold since', day(x.createdAt)], ['Confirmed', x.acknowledgedAt && day(x.acknowledgedAt)], ['Released', x.releasedAt && day(x.releasedAt)]]} />
            {x.status !== 'RELEASED' && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
                {x.needsAcknowledgement && <Btn onClick={() => setDialog({ kind: 'confirm', p: x })}>Confirm goods held</Btn>}{release && <Btn onClick={() => setDialog({ kind: 'release', p: x, r: release })}>Confirm release</Btn>}
                <Btn variant="ghost" onClick={() => setDialog({ kind: 'ewr', p: x })}>Record EWR number</Btn>{x.loan && <Btn variant="ghost" onClick={() => setDialog({ kind: 'problem', p: x })}>Report a problem</Btn>}
              </div>
            )}
          </Card>
        );
      })}
      {kind === 'confirm' && <ConfirmDialog title="Confirm goods held" rows={[...about, { label: 'Quantity', value: `${p.quantityTons} tons` }]} consequences={['You checked that these goods are in your warehouse.', 'You will not release them until the bank tells you to.']} confirmLabel="Confirm goods held" onConfirm={() => apiConfirmPledge(p.id)} success={() => ({ title: 'Confirmed', message: 'The bank and the depositor were notified.' })} onClose={close} />}
      {kind === 'release' && <ConfirmDialog title="Confirm release" rows={[...about, { label: 'Release', value: r.releaseNumber }, { label: 'Quantity', value: `${r.quantityTons} tons` }]} consequences={['The depositor can sell or collect this quantity.']} confirmLabel="Confirm release" onConfirm={() => apiConfirmPledgeRelease(p.id, r.id)} success={() => ({ title: 'Goods released', reference: r.releaseNumber, message: 'The depositor and the bank were notified.' })} onClose={close} />}
      {kind === 'ewr' && <ConfirmDialog title="Record EWR number" description="The number of the electronic warehouse receipt issued for these goods, if there is one." confirmLabel="Save" initialState={{ n: p.receipt.externalEwrNumber || '' }} renderFields={(s, set) => <Input id="ewr-n" label="EWR number" value={s.n} onChange={(v) => set({ n: v })} maxLength={60} />} onConfirm={({ state: s }) => apiSetReceiptEwr(p.receipt.id, s.n.trim())} onClose={close} />}
      {kind === 'problem' && <ConfirmDialog title="Report a problem" description="The bank and AgriConnect are told. The goods stay on hold." confirmLabel="Send" initialState={{ subject: '', description: '' }} renderFields={(s, set) => <><Input id="pb-s" label="Subject" value={s.subject} onChange={(v) => set({ subject: v })} maxLength={120} /><Area id="pb-d" label="What is wrong" rows={4} value={s.description} onChange={(v) => set({ description: v })} /></>} validate={(s) => (s.subject.trim().length < 3 ? 'Enter a subject.' : s.description.trim().length < 10 ? 'Describe the problem.' : null)} onConfirm={({ state: s }) => apiReportPledgeProblem(p.id, { subject: s.subject.trim(), description: s.description.trim() })} success={() => ({ title: 'Sent' })} onClose={close} />}
    </div>
  );
}

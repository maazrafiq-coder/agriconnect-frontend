// Partner bank: deposits paid to this bank for auctions. Only the bank confirms money.
import { useCallback, useEffect, useState } from 'react';
import { apiBankDeposits, apiDepositOutcome, apiGetDepositProof, apiVerifyDeposit } from '../../lib/api';
import { describeError } from '../../lib/errors';
import { DEPOSIT_STATUS, day, pkr } from '../../lib/auctions';
import { Btn, Card, ConfirmDialog, DataTable, EmptyState, ErrorState, LoadingState, PanelTitle } from '../ui';
import { Input, Select, Status, Two, openSigned } from './shared';

export default function BankDepositsTab({ decider }) {
  const [s, setS] = useState({ loading: true });
  const [dialog, setDialog] = useState(null); // { kind, d }
  const load = useCallback(() => apiBankDeposits().then((r) => setS({ rows: Array.isArray(r) ? r : [] })).catch((e) => setS({ error: describeError(e).message })), []);
  useEffect(() => { load(); }, [load]);
  if (s.loading) return <LoadingState label="Loading deposits…" />;
  if (s.error) return <ErrorState message={s.error} onRetry={load} />;
  const { kind, d } = dialog || {};
  const rows = d && [{ label: 'Deposit', value: d.depositNumber }, { label: 'Paid by', value: d.payer }, { label: 'Amount', value: pkr(d.amount) }, { label: 'Reference', value: d.reference }];
  const close = () => { setDialog(null); load(); };
  return (
    <Card>
      <PanelTitle>Auction deposits</PanelTitle>
      {s.rows.length === 0 ? <EmptyState icon="wallet" title="No deposits" subtitle="Deposits that auction participants pay to your bank appear here." /> : <DataTable ariaLabel="Auction deposits" rows={s.rows} columns={[
        { key: 'n', header: 'Deposit', render: (x) => <Two a={x.depositNumber} b={`${x.auction.auctionNumber}, ${x.payer}`} /> }, { key: 'a', header: 'Amount', render: (x) => pkr(x.amount) }, { key: 'p', header: 'Paid', render: (x) => <Two a={day(x.paidOn)} b={`Ref. ${x.reference}`} /> }, { key: 's', header: 'Status', render: (x) => <Status map={DEPOSIT_STATUS} value={x.status} /> },
        { key: 'go', header: 'Actions', hideHeader: true, render: (x) => <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><Btn size="sm" variant="ghost" onClick={() => openSigned(() => apiGetDepositProof(x.id))}>Proof</Btn>{decider && x.status === 'REPORTED' && <><Btn size="sm" onClick={() => setDialog({ kind: 'VERIFY', d: x })}>Payment received</Btn><Btn size="sm" variant="ghost" onClick={() => setDialog({ kind: 'REJECT', d: x })}>Not received</Btn></>}{decider && x.status === 'REFUND_DUE' && <Btn size="sm" onClick={() => setDialog({ kind: 'refund', d: x })}>Record refund</Btn>}{decider && x.status === 'FORFEIT_DUE' && <Btn size="sm" onClick={() => setDialog({ kind: 'forfeit', d: x })}>Record forfeiture</Btn>}</span> },
      ]} />}
      {kind === 'VERIFY' && <ConfirmDialog title="Confirm payment" rows={rows} consequences={['You checked that this amount reached your bank.', 'The participant can bid.']} confirmLabel="Payment received" onConfirm={() => apiVerifyDeposit(d.id, 'VERIFY').then(() => undefined)} onClose={close} />}
      {kind === 'REJECT' && <ConfirmDialog title="Payment not received" rows={rows} reasonLabel="Reason, shown to the payer" reasonRequired validate={(_, r) => (r.length < 5 ? 'Give a reason of at least 5 characters.' : null)} confirmLabel="Not received" onConfirm={({ reason }) => apiVerifyDeposit(d.id, 'REJECT', reason).then(() => undefined)} onClose={close} />}
      {['refund', 'forfeit'].includes(kind) && <ConfirmDialog title={kind === 'refund' ? 'Record refund' : 'Record forfeiture'} description="Record this only after your bank has done it. AgriConnect does not move money." rows={rows} initialState={{ o: kind === 'refund' ? 'REFUNDED' : 'FORFEITED', ref: '' }} renderFields={(f, set) => <>{kind === 'refund' && <Select id="bd-o" label="What happened" value={f.o} onChange={(o) => set({ o })} options={[['REFUNDED', 'Refunded to the payer'], ['ADJUSTED', 'Used towards the winner’s price']]} />}<Input id="bd-r" label="Bank reference" value={f.ref} onChange={(ref) => set({ ref })} maxLength={120} /></>} validate={(f) => (f.ref.trim().length < 3 ? 'Enter the bank reference.' : null)} confirmLabel="Save" onConfirm={({ state: f }) => apiDepositOutcome(d.id, f.o, f.ref.trim()).then(() => undefined)} onClose={close} />}
    </Card>
  );
}

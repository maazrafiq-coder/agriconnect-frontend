// Procurement: the buyer compares the closed offers and chooses one or several.
import { useCallback, useEffect, useState } from 'react';
import { apiAwardAuction, apiDeclineAuctionOffers, apiGetAuctionOffers } from '../../lib/api';
import { describeError } from '../../lib/errors';
import { amountOf, moment, pkr, withUnit } from '../../lib/auctions';
import { Alert, Btn, Card, ConfirmDialog, DataTable, EmptyState, ErrorState, LoadingState, Modal, PanelTitle } from '../ui';
import { inputStyle } from '../ui/formStyles';
import { CertificatePanel, Muted } from './shared';
import T from '../../theme';

export default function OffersPanel({ auction: a, onChanged }) {
  const [offers, setOffers] = useState(null);
  const [error, setError] = useState('');
  const [picked, setPicked] = useState({}); // offer id -> quantity
  const [open, setOpen] = useState(null);
  const [dialog, setDialog] = useState(null);
  const load = useCallback(() => { setError(''); return apiGetAuctionOffers(a.id).then((r) => setOffers(Array.isArray(r) ? r : [])).catch((e) => setError(describeError(e).message)); }, [a.id]);
  useEffect(() => { load(); }, [load, a.status]);
  const choosing = a.status === 'CLOSED';
  const chosen = (offers || []).filter((o) => picked[o.id] !== undefined).map((o) => ({ ...o, take: Number(picked[o.id]) }));
  const total = chosen.reduce((t, o) => t + o.take, 0);
  const wrong = chosen.length === 0 ? 'Choose at least one offer.' : chosen.some((o) => !(o.take > 0 && o.take <= o.quantity)) ? 'Check the quantities.' : total > a.quantity + 1e-9 ? `You need ${amountOf(a.quantity, a.unit)}, but chose ${amountOf(total, a.unit)}.` : '';
  const toggle = (o, on) => setPicked((p) => { const n = { ...p }; if (on) n[o.id] = String(o.acceptsPartial ? Math.min(o.quantity, Math.max(a.quantity - total, 0)) || o.quantity : o.quantity); else delete n[o.id]; return n; });
  return (
    <Card style={{ marginBottom: 16 }}>
      <PanelTitle>Offers</PanelTitle>
      {error && <ErrorState message={error} onRetry={load} />}
      {!offers && !error && <LoadingState label="Loading offers…" />}
      {offers?.length === 0 && <EmptyState icon="message" title="No offers" />}
      {choosing && offers?.length > 0 && <Alert tone="warn" style={{ marginBottom: 12 }}>Choose by {moment(a.decideBy)}. After that the sellers are free again and the auction ends without an award.</Alert>}
      {offers?.length > 0 && (
        <DataTable ariaLabel="Offers" rows={offers} columns={[
          ...(choosing ? [{ key: 'pick', header: 'Choose', render: (o) => <input type="checkbox" aria-label={`Choose the offer of bidder ${o.bidder}`} disabled={!!o.problem} checked={picked[o.id] !== undefined} onChange={(e) => toggle(o, e.target.checked)} style={{ width: 18, height: 18 }} /> }] : []),
          { key: 'bidder', header: 'Seller', render: (o) => <span>Bidder {o.bidder}<br /><Muted>{o.from?.city}</Muted></span> }, { key: 'price', header: 'Price', render: (o) => <strong>{pkr(o.price)} per {a.unit}</strong> },
          { key: 'quantity', header: 'Quantity', render: (o) => <span>{amountOf(o.quantity, a.unit)}<br /><Muted>{o.acceptsPartial ? 'accepts less' : 'all or nothing'}</Muted></span> }, { key: 'amount', header: 'Total', render: (o) => pkr(o.amount) },
          { key: 'quality', header: 'Quality', render: (o) => <span style={{ fontSize: 12 }}>{o.certificate?.results.map((r) => `${r.name} ${withUnit(r.value, r.unit)}`).join(', ')}{o.problem && <span style={{ display: 'block', color: T.dangerText }}>{o.problem}</span>}{o.note && <span style={{ display: 'block' }}>Note: {o.note}</span>}</span> },
          ...(choosing ? [{ key: 'take', header: `Take (${a.unit})`, render: (o) => (picked[o.id] === undefined ? '—' : o.acceptsPartial ? <input aria-label={`Quantity from bidder ${o.bidder}`} type="number" min="0" max={o.quantity} step="0.001" value={picked[o.id]} onChange={(e) => setPicked((p) => ({ ...p, [o.id]: e.target.value }))} style={{ ...inputStyle, width: 110 }} /> : o.quantity) }] : []),
          { key: 'go', header: 'Actions', hideHeader: true, render: (o) => <Btn size="sm" variant="ghost" onClick={() => setOpen(o)} aria-label={`Certificate of bidder ${o.bidder}`}>Certificate</Btn> },
        ]} />
      )}
      {choosing && offers?.length > 0 && (
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginTop: 14 }}>
          <Btn disabled={!!wrong} onClick={() => setDialog('award')}>Accept chosen offers</Btn><Btn variant="ghost" onClick={() => setDialog('decline')}>Accept none</Btn>
          <span role="status" style={{ fontSize: 13, color: T.muted }}>{chosen.length ? wrong || `${amountOf(total, a.unit)} of ${amountOf(a.quantity, a.unit)} chosen, ${pkr(chosen.reduce((t, o) => t + o.take * o.price, 0))}` : ''}</span>
        </div>
      )}
      {open && <Modal title={`Bidder ${open.bidder}`} onClose={() => setOpen(null)} width={680}><CertificatePanel c={open.certificate} tolerances={a.tolerances} /></Modal>}
      {dialog === 'award' && <ConfirmDialog title="Accept offers" rows={chosen.map((o) => ({ label: `Bidder ${o.bidder}`, value: `${amountOf(o.take, a.unit)} at ${pkr(o.price)} = ${pkr(o.take * o.price)}` }))} consequences={['This is binding. An order is created with each seller.', 'You pay each seller directly.', 'The other sellers are told they were not chosen.']} reasonLabel="Why you chose these offers" reasonRequired validate={(_, r) => (r.length < 5 ? 'Give a reason of at least 5 characters.' : null)} confirmLabel="Accept offers" onConfirm={async ({ reason }) => { onChanged(await apiAwardAuction(a.id, chosen.map((o) => ({ bidId: o.id, quantity: o.take })), reason)); }} onClose={() => { setDialog(null); load(); }} />}
      {dialog === 'decline' && <ConfirmDialog title="Accept no offer" consequences={['The auction ends without an award.', 'The sellers can use their goods again.']} reasonLabel="Reason, shown to the sellers" reasonRequired validate={(_, r) => (r.length < 5 ? 'Give a reason of at least 5 characters.' : null)} confirmLabel="End without award" onConfirm={async ({ reason }) => { await apiDeclineAuctionOffers(a.id, reason); onChanged(); }} onClose={() => setDialog(null)} />}
    </Card>
  );
}

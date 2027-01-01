// Warehouse: goods sold by auction that still have to leave. Shows no prices.
import { useCallback, useEffect, useState } from 'react';
import { apiRequestGateOut, apiWarehouseAuctionReleases } from '../../lib/api';
import { day, tonnes } from '../../lib/auctions';
import { Btn, Card, ConfirmDialog, DataTable, PanelTitle } from '../ui';
import { Input, Muted, Two } from './shared';

export default function AuctionReleases() {
  const [rows, setRows] = useState([]);
  const [ask, setAsk] = useState(null);
  const load = useCallback(() => apiWarehouseAuctionReleases().then((r) => setRows(Array.isArray(r) ? r : [])).catch(() => setRows([])), []);
  useEffect(() => { load(); }, [load]);
  if (!rows.length) return null;
  return (
    <Card style={{ marginBottom: 16 }}>
      <PanelTitle>Sold by auction, waiting to leave</PanelTitle>
      <DataTable ariaLabel="Auction releases" rowKey={(r) => r.awardId} rows={rows} columns={[
        { key: 'a', header: 'Award', render: (r) => <Two a={r.awardNumber} b={`Receipt ${r.receiptNumber}`} /> }, { key: 'g', header: 'Goods', render: (r) => <Two a={`${tonnes(r.tons)} of ${r.commodity}`} b={r.warehouse} /> }, { key: 'b', header: 'Release to', render: (r) => r.buyer }, { key: 'd', header: 'Deliver by', render: (r) => day(r.deliveryBy) },
        { key: 'go', header: 'Actions', hideHeader: true, render: (r) => (r.pending ? <Muted>Waiting for the owner’s approval</Muted> : <Btn size="sm" onClick={() => setAsk(r)} aria-label={`Request gate-out for ${r.awardNumber}`}>Request gate-out</Btn>) },
      ]} />
      {ask && <ConfirmDialog title="Request gate-out" rows={[{ label: 'Award', value: ask.awardNumber }, { label: 'Release to', value: ask.buyer }, { label: 'Reserved', value: tonnes(ask.tons) }]} consequences={['The seller, who owns the goods, is asked to approve.', 'The gate-out pass names the buyer.']} initialState={{ tons: String(ask.tons) }} renderFields={(s, set) => <Input id="ar-t" label="Tons leaving now" type="number" min="0" max={ask.tons} step="0.001" value={s.tons} onChange={(tons) => set({ tons })} />} validate={(s) => (Number(s.tons) > 0 && Number(s.tons) <= ask.tons ? null : `Enter up to ${ask.tons} tons.`)} confirmLabel="Send request" onConfirm={({ state: s }) => apiRequestGateOut(ask.bookingId, { quantityTons: Number(s.tons), auctionAwardId: ask.awardId }).then(() => undefined)} onClose={() => { setAsk(null); load(); }} />}
    </Card>
  );
}

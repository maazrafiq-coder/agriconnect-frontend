// Joining, paying a deposit and bidding. The server checks every bid again and has the last word on time and price.
import { useEffect, useState } from 'react';
import { apiGetAuctionDepositInfo, apiGetDepositProof, apiJoinAuction, apiMyCertificates, apiPlaceBid, apiReportAuctionDeposit } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useApprovalGate } from '../../context/ApprovalGate';
import useRequestId from '../../lib/useRequestId';
import { DEPOSIT_STATUS, amountOf, day, pkr, todayInput } from '../../lib/auctions';
import { Alert, Btn, ConfirmDialog } from '../ui';
import { Check, FileInput, Input, Select, Status, fileProblem, openSigned } from './shared';
import T from '../../theme';

export function DepositBox({ auction, onChanged }) {
  const { me } = auction;
  const [info, setInfo] = useState(null);
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState(null);
  const last = me.deposits[0];
  const owing = !last || last.status === 'REJECTED';
  const canPay = me.isCreator ? auction.status === 'SUBMITTED' : ['SCHEDULED', 'LIVE'].includes(auction.status);
  useEffect(() => { if (owing && canPay && me.depositRequired > 0) apiGetAuctionDepositInfo(auction.id).then(setInfo).catch(() => setInfo(null)); }, [owing, canPay, me.depositRequired, auction.id]);
  if (!me.depositRequired) return null;
  return (
    <div style={{ border: `1px solid ${T.border}`, borderRadius: T.radius, padding: 14, fontSize: 13, display: 'grid', gap: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}><strong>Deposit: {pkr(me.depositRequired)}</strong>{last && <Status map={DEPOSIT_STATUS} value={last.status} />}</div>
      {last?.statusNote && <span>{last.statusNote}</span>}
      {last && <span style={{ color: T.muted }}>{last.depositNumber}, reference {last.reference}, paid {day(last.paidOn)}{last.outcomeReference ? `. Bank reference ${last.outcomeReference}` : ''}</span>}
      {owing && canPay && info && <><span>Pay {info.bankName}, then report the payment here. AgriConnect does not hold this money.</span><span style={{ whiteSpace: 'pre-wrap' }}>{info.instructions}</span></>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {owing && canPay && <Btn size="sm" onClick={() => setOpen(true)}>Report deposit payment</Btn>}
        {last && <Btn size="sm" variant="ghost" onClick={() => openSigned(() => apiGetDepositProof(last.id))}>Open proof</Btn>}
      </div>
      {open && (
        <ConfirmDialog
          title="Report deposit payment" rows={[{ label: 'Bank', value: info?.bankName }, { label: 'Amount', value: pkr(me.depositRequired) }]} initialState={{ paidOn: todayInput(), reference: '' }} confirmLabel="Send to the bank" confirmingLabel="Sending…"
          renderFields={(s, set) => <><Input id="dep-on" label="Paid on" type="date" max={todayInput()} value={s.paidOn} onChange={(v) => set({ paidOn: v })} /><Input id="dep-ref" label="Payment reference" value={s.reference} onChange={(v) => set({ reference: v })} maxLength={120} /><FileInput id="dep-file" label="Proof of payment" file={file} onChange={setFile} /></>}
          validate={(s) => (!s.paidOn ? 'Enter the payment date.' : s.reference.trim().length < 3 ? 'Enter the payment reference.' : !file ? 'Add the proof of payment.' : fileProblem(file))}
          onConfirm={async ({ state: s }) => { onChanged(await apiReportAuctionDeposit(auction.id, { paidOn: s.paidOn, reference: s.reference.trim() }, file)); }}
          onClose={() => { setOpen(false); setFile(null); }}
        />
      )}
    </div>
  );
}

export default function BidPanel({ auction: a, live, onChanged }) {
  const { user, openLogin } = useAuth();
  const gate = useApprovalGate();
  const buying = a.type === 'PROCUREMENT';
  const me = a.me;
  const own = me?.bid;
  const word = buying ? 'offer' : 'bid';
  // What the server will accept next from this person; it moves with every bid that arrives.
  const next = own ? (buying ? Math.max(own.price - a.increment, 0) : Math.max(live.nextPrice ?? 0, own.price + a.increment)) : live.nextPrice;
  const atLimit = live.nextPrice == null || (a.limitPrice != null && own && own.price === a.limitPrice);
  const [price, setPrice] = useState('');
  const [quantity, setQuantity] = useState(String(own?.quantity ?? a.quantity));
  const [partial, setPartial] = useState(!!own?.acceptsPartial);
  const [certificateId, setCertificateId] = useState(own?.certificateId || '');
  const [certificates, setCertificates] = useState(null);
  const [problem, setProblem] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [joining, setJoining] = useState(false);
  const key = useRequestId(`${own?.id}|${price}|${quantity}|${partial}|${certificateId}`);
  const needsLot = buying && me?.joined;
  useEffect(() => { if (needsLot) apiMyCertificates().then((r) => setCertificates((r.certificates || []).filter((c) => c.cropId === a.cropId && !c.problem))).catch(() => setCertificates([])); }, [needsLot, a.cropId]);

  if (!user) return <div style={{ display: 'grid', gap: 10 }}><p style={{ margin: 0, fontSize: 14 }}>Log in to take part.</p><Btn onClick={openLogin}>Log in</Btn></div>;
  if (me?.isCreator) return <div style={{ display: 'grid', gap: 10 }}><Alert tone="info">This is your auction. You cannot {word} in it.</Alert><DepositBox auction={a} onChanged={onChanged} /></div>;
  if (me?.suspended) return <Alert tone="danger" title="You cannot take part in auctions">{me.suspended}</Alert>;
  if (me?.blocked) return <Alert tone="danger" title="You were removed from this auction">{me.blocked}</Alert>;
  if (!me?.eligible) return <Alert tone="info">{buying ? 'Only farmers, traders, millers and exporters can send offers here.' : 'Your account type cannot bid in auctions.'}</Alert>;

  if (!me.joined) {
    return (
      <div style={{ display: 'grid', gap: 10 }}>
        <p style={{ margin: 0, fontSize: 14 }}>Accept the auction rules to take part.{me.depositRequired > 0 ? ` A deposit of ${pkr(me.depositRequired)} is needed before you can ${word}.` : ''}</p>
        <Btn onClick={gate(() => setJoining(true), 'take part in an auction')}>Take part</Btn>
        {joining && (
          <ConfirmDialog
            title="Auction rules" width={620} confirmLabel="Accept and take part" initialState={{ ok: false }} confirmDisabled={(s) => !s.ok}
            renderFields={(s, set) => <><div tabIndex={0} role="region" aria-label="Rules" style={{ whiteSpace: 'pre-wrap', fontSize: 13, lineHeight: 1.6, maxHeight: 300, overflowY: 'auto', background: T.surface, borderRadius: 8, padding: 14, marginBottom: 12 }}>{a.rules?.publishedRules}{a.conditions ? `\n\nConditions of this auction:\n${a.conditions}` : ''}</div><Check checked={s.ok} onChange={(ok) => set({ ok })} label={`I have read the rules and understand that every ${word} is binding.`} /></>}
            onConfirm={async () => { onChanged(await apiJoinAuction(a.id)); }} onClose={() => setJoining(false)}
          />
        )}
      </div>
    );
  }

  const depositOk = !me.depositRequired || me.deposits.some((d) => d.status === 'VERIFIED');
  const winning = !buying && live.leaders.find((l) => l.bidder === me.bidder);
  const position = own && (buying
    ? <Alert tone="success" title={`Your offer: ${pkr(own.price)} per ${a.unit}`}>For {amountOf(own.quantity, a.unit)}. The buyer compares all offers after closing.</Alert>
    : winning ? <Alert tone="success" title="You are winning">{pkr(own.price)} per {a.unit} for {amountOf(winning.quantity, a.unit)}{winning.quantity < own.quantity ? ` of the ${amountOf(own.quantity, a.unit)} you asked for` : ''}.</Alert>
      : <Alert tone="warn" title="You have been outbid">Your bid is {pkr(own.price)} per {a.unit}. Bid higher to lead again.</Alert>);
  const head = <><p style={{ margin: 0, fontSize: 13, color: T.muted }}>You are bidder {me.bidder}. Others see only this number.</p>{position}</>;
  if (a.status === 'SCHEDULED') return <div style={{ display: 'grid', gap: 10 }}>{head}<DepositBox auction={a} onChanged={onChanged} /><p style={{ margin: 0, fontSize: 14 }}>You can {word} as soon as the auction starts.</p></div>;
  if (a.status !== 'LIVE' || live.status !== 'LIVE') return <div style={{ display: 'grid', gap: 10 }}>{head}<DepositBox auction={a} onChanged={onChanged} /></div>;
  if (!depositOk) return <div style={{ display: 'grid', gap: 10 }}>{head}<DepositBox auction={a} onChanged={onChanged} /><p style={{ margin: 0, fontSize: 14 }}>You can {word} once the bank confirms your deposit.</p></div>;

  const review = () => {
    const p = Number(price), q = a.allowPartial ? Number(quantity) : a.quantity;
    const wrong = !(p > 0) ? `Enter your price per ${a.unit}.`
      : !buying && p < next ? `Your bid must be at least ${pkr(next)}.` : buying && p > next ? `Your offer must be ${pkr(next)} or less.`
        : a.limitPrice != null && !buying && p > a.limitPrice ? `The highest price allowed is ${pkr(a.limitPrice)}.` : !(q > 0 && q <= a.quantity) ? `Enter a quantity up to ${amountOf(a.quantity, a.unit)}.`
          : a.minBidQuantity && q < a.minBidQuantity ? `The smallest quantity is ${amountOf(a.minBidQuantity, a.unit)}.` : buying && !certificateId ? 'Choose the certified goods you are offering.' : '';
    setProblem(wrong); if (!wrong) setConfirming(true);
  };
  const q = a.allowPartial ? Number(quantity) : a.quantity;
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {head}
      {atLimit ? <Alert tone="info">The price has reached its limit. No further {word}s are possible.</Alert> : (
        <form onSubmit={(e) => { e.preventDefault(); review(); }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 160px' }}><Input id="bid-price" label={`Your price per ${a.unit} (₨)`} type="number" min="0" step="0.01" inputMode="decimal" value={price} onChange={setPrice} hint={buying ? `${pkr(next)} or less` : `${pkr(next)} or more`} /></div>
            <Btn variant="ghost" style={{ marginBottom: 34 }} onClick={() => setPrice(String(next))}>Use {pkr(next)}</Btn>
          </div>
          {a.allowPartial && <><Input id="bid-qty" label={`Quantity (${a.unit})`} type="number" min={a.minBidQuantity || 0} max={a.quantity} step="0.001" value={quantity} onChange={setQuantity} hint={`Up to ${a.quantity}${a.minBidQuantity ? `, at least ${a.minBidQuantity}` : ''}`} /><Check checked={partial} onChange={setPartial} label={`I also accept a smaller quantity if my full quantity is not available.`} /></>}
          {buying && (certificates === null ? null : certificates.length === 0 ? <Alert tone="warn" style={{ marginBottom: 12 }}>You need goods in an AgriConnect warehouse with a valid laboratory certificate for this crop. Request a test under Auctions in your portal.</Alert>
            : <Select id="bid-lot" label="Goods you are offering" value={certificateId} onChange={setCertificateId} options={[['', 'Choose certified goods'], ...certificates.map((c) => [c.id, `${c.variety}, ${c.certifiedTons} tons certified, receipt ${c.receiptNumber}`])]} />)}
          {problem && <div role="alert" style={{ color: T.dangerText, fontSize: 13, marginBottom: 10 }}>{problem}</div>}
          <Btn type="submit" style={{ width: '100%', padding: 12 }}>Review {word}</Btn>
        </form>
      )}
      <DepositBox auction={a} onChanged={onChanged} />
      {confirming && (
        <ConfirmDialog
          title={`Confirm your ${word}`} confirmLabel={`Place ${word}`} confirmingLabel="Placing…"
          rows={[{ label: `Price per ${a.unit}`, value: pkr(price) }, { label: 'Quantity', value: amountOf(q, a.unit) }, { label: 'Total', value: pkr(Number(price) * q) }, a.allowPartial && { label: 'Smaller quantity', value: partial ? 'Accepted' : 'Not accepted' }].filter(Boolean)}
          consequences={[`This ${word} is binding. You cannot withdraw or ${buying ? 'raise' : 'lower'} it.`, buying ? 'Your goods stay reserved until the auction is decided.' : 'If you win, an order is created and you pay the seller directly.']}
          onConfirm={async () => { const r = await apiPlaceBid(a.id, { price: Number(price), quantity: q, ...(a.allowPartial && { acceptsPartial: partial }), ...(buying && { certificateId }) }, key()); setPrice(''); onChanged(r.auction); }}
          onClose={() => setConfirming(false)}
        />
      )}
    </div>
  );
}

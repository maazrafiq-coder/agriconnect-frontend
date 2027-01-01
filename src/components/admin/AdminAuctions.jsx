// Administrators: approve and watch auctions, results, quality cases, participants and the service settings.
import { useCallback, useEffect, useState } from 'react';
import {
  apiAdminAuction, apiAdminAuctionConfig, apiAdminAuctionSuspensions, apiAdminAuctions, apiAdminCancelAuction, apiAdminInstitutions, apiAdminQualityCases, apiAdminRestoreBidder, apiAdminReviewAuction, apiAdminSaveAuctionConfig, apiAdminSetAuctionMetrics, apiAdminSetEauction, apiAdminSuspendBidder, apiAdminVoidAward, apiAdminVoidBid,
} from '../../lib/api';
import { describeError } from '../../lib/errors';
import { notify } from '../../lib/notify';
import { AUCTION_STATUS, AWARD_STATUS, CASE_STATUS, DEPOSIT_STATUS, amountOf, day, extensionLabel, isOver, moment, pkr, requirementLabel, toleranceLabel, typeLabel } from '../../lib/auctions';
import { ActionRequired, Alert, Btn, Card, ConfirmDialog, DataTable, EmptyState, ErrorState, LoadingState, Modal, PanelTitle, StatCard, StatusBadge, Tabs } from '../ui';
import { Area, AuctionStatus, CertificatePanel, Check, Events, Facts, Grid, Heading, Input, Muted, Select, Status, Two, cards } from '../auctions/shared';
import QualityCaseModal from '../auctions/QualityCaseModal';

const min5 = (_, r) => (r.length < 5 ? 'Give a reason of at least 5 characters.' : null);

function Record({ id, onClose }) {
  const [a, setA] = useState(null);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(null); // { kind, x }
  const load = useCallback(() => apiAdminAuction(id).then((r) => { setA(r); setError(''); }).catch((e) => setError(describeError(e).message)), [id]);
  useEffect(() => { load(); }, [load]);
  const { kind, x } = dialog || {};
  const act = (fn) => async (arg) => { await fn(arg); await load(); };
  const close = () => setDialog(null);
  const who = (n) => a.participants.find((p) => p.number === n)?.name;
  const running = a && ['SCHEDULED', 'LIVE', 'CLOSED'].includes(a.status);
  return (
    <Modal title={a ? `${a.auctionNumber || 'Auction'}: ${a.title}` : 'Auction'} onClose={onClose} width={860}>
      {error && <ErrorState message={error} onRetry={load} />}{!a && !error && <LoadingState label="Loading auction…" />}
      {a && (
        <>
          {a.certificateProblem && <Alert tone="danger" title="Certificate problem" style={{ marginBottom: 14 }}>{a.certificateProblem}</Alert>}
          <Facts rows={[
            ['Status', <AuctionStatus key="s" value={a.status} type={a.type} />], ['Type', typeLabel(a.type)], ['Created by', a.creator.name], ['Crop', [a.cropName, a.variety, a.stageName].filter(Boolean).join(', ')], ['Quantity', amountOf(a.quantity, a.unit)], ['Location', a.receipt ? `${a.receipt.warehouse.name}, receipt ${a.receipt.receiptNumber}` : a.locationCity],
            ['Opening price', pkr(a.openingPrice)], ['Reserve price', a.reservePrice != null ? pkr(a.reservePrice) : 'None'], ['Price limit', a.limitPrice != null ? pkr(a.limitPrice) : undefined], ['Step', pkr(a.increment)], ['Best price', a.live.bestPrice != null ? pkr(a.live.bestPrice) : 'None yet'], ['Starts', moment(a.startsAt)], ['Closes', moment(a.closesAt)], ['Extensions', extensionLabel(a)],
            ['Payment', a.paymentTermsText], ['Transport', a.transportBy === 'BUYER' ? 'Buyer arranges' : 'Seller arranges'], ['Deliver by', day(a.deliveryBy)], ['Participant deposit', a.participantDeposit > 0 ? pkr(a.participantDeposit) : 'None'], ['Creator deposit', a.creatorDeposit > 0 ? pkr(a.creatorDeposit) : 'None'], ['Outcome', a.outcomeNote || a.cancelReason || a.reviewNote],
          ]} />
          {[a.deliveryTerms, a.conditions].filter(Boolean).map((t) => <p key={t} style={{ fontSize: 13, whiteSpace: 'pre-wrap' }}>{t}</p>)}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16 }}>
            {a.status === 'SUBMITTED' && <><Btn onClick={() => setDialog({ kind: 'approve' })}>Approve</Btn><Btn variant="ghost" onClick={() => setDialog({ kind: 'reject' })}>Ask for changes</Btn></>}{running && <Btn variant="danger" onClick={() => setDialog({ kind: 'cancel' })}>Cancel auction</Btn>}
          </div>
          {a.certificate && <><Heading>Certificate</Heading><CertificatePanel c={a.certificate} tolerances={a.tolerances} /></>}
          {!a.certificate && <><Heading>Quality</Heading><Facts rows={a.tolerances.map((t) => { const r = a.requirements?.find((y) => y.metricId === t.metricId); return [t.name, [r && requirementLabel(r), `difference: ${toleranceLabel(t).toLowerCase()}`].filter(Boolean).join('; ')]; })} /></>}
          {a.awards.length > 0 && <><Heading>Results</Heading><DataTable ariaLabel="Awards" rows={a.awards} columns={[{ key: 'n', header: 'Award', render: (w) => <Two a={w.awardNumber} b={`${w.seller} to ${w.buyer}`} /> }, { key: 'q', header: 'Quantity', render: (w) => amountOf(w.quantity, a.unit) }, { key: 'a', header: 'Total', render: (w) => pkr(w.amount) }, { key: 's', header: 'Status', render: (w) => <span>{w.status === 'CONFIRMED' && w.order ? <StatusBadge status={w.order.status} /> : <Status map={AWARD_STATUS} value={w.status} />}{(w.problemNote || w.voidReason) && <span style={{ display: 'block' }}><Muted>{w.voidReason || `Problem: ${w.problemNote}`}</Muted></span>}</span> }, { key: 'go', header: 'Actions', hideHeader: true, render: (w) => (w.status === 'CONFIRMED' && !['COMPLETED', 'CANCELLED'].includes(w.order?.status) ? <Btn size="sm" variant="ghost" onClick={() => setDialog({ kind: 'void', x: w })}>Cancel award</Btn> : null) }]} /></>}
          <Heading>Participants</Heading>
          {a.participants.length === 0 ? <Muted>Nobody has joined yet.</Muted> : <DataTable ariaLabel="Participants" rows={a.participants} columns={[{ key: 'n', header: 'Bidder', render: (p) => <Two a={`${p.number}: ${p.name}`} b={p.role.toLowerCase()} /> }, { key: 'j', header: 'Joined', render: (p) => moment(p.joinedAt) }, { key: 's', header: 'Note', render: (p) => (p.blockedReason ? `Removed: ${p.blockedReason}` : '—') }, { key: 'go', header: 'Actions', hideHeader: true, render: (p) => (p.blockedReason ? null : <Btn size="sm" variant="ghost" onClick={() => setDialog({ kind: 'suspend', x: p })}>Bar from auctions</Btn>) }]} />}
          <Heading>Bids</Heading>
          {a.bids.length === 0 ? <Muted>No bids yet.</Muted> : <DataTable ariaLabel="Bids" rows={a.bids} columns={[{ key: 'b', header: 'Bidder', render: (b) => <Two a={`${b.bidder}: ${who(b.bidder)}`} b={moment(b.at)} /> }, { key: 'p', header: 'Price', render: (b) => pkr(b.price) }, { key: 'q', header: 'Quantity', render: (b) => amountOf(b.quantity, a.unit) }, { key: 'go', header: 'Actions', render: (b) => (b.voidReason ? <Muted>Removed: {b.voidReason}</Muted> : a.status === 'LIVE' ? <Btn size="sm" variant="ghost" onClick={() => setDialog({ kind: 'bid', x: b })}>Remove</Btn> : '—') }]} />}
          {a.deposits.length > 0 && <><Heading>Deposits</Heading><DataTable ariaLabel="Deposits" rows={a.deposits} columns={[{ key: 'n', header: 'Deposit', render: (d) => <Two a={d.depositNumber} b={d.name} /> }, { key: 'a', header: 'Amount', render: (d) => pkr(d.amount) }, { key: 's', header: 'Status', render: (d) => <Status map={DEPOSIT_STATUS} value={d.status} /> }]} /></>}
          <Heading>Record</Heading><Events events={a.events} />
        </>
      )}
      {kind === 'approve' && <ConfirmDialog title="Approve auction" consequences={['Everyone can see the auction and join.', 'Its terms and rules can no longer be changed.']} confirmLabel="Approve" onConfirm={act(() => apiAdminReviewAuction(id, 'APPROVE'))} onClose={close} />}
      {kind === 'reject' && <ConfirmDialog title="Ask for changes" consequences={['The auction goes back to its owner and reserved goods become free.']} reasonLabel="What must change" reasonRequired validate={min5} confirmLabel="Send back" onConfirm={act(({ reason }) => apiAdminReviewAuction(id, 'REJECT', reason))} onClose={close} />}
      {kind === 'cancel' && <ConfirmDialog title="Cancel auction" danger consequences={['All bids end without a winner.', 'Reserved goods become free and everyone is told your reason.']} reasonLabel="Reason, shown to everyone" reasonRequired validate={min5} cancelLabel="Keep auction" confirmLabel="Cancel auction" onConfirm={act(({ reason }) => apiAdminCancelAuction(id, reason))} onClose={close} />}
      {kind === 'bid' && <ConfirmDialog title="Remove bid" danger rows={[{ label: 'Bidder', value: who(x.bidder) }, { label: 'Price', value: pkr(x.price) }]} consequences={['The bid stays in the record but no longer counts.', 'The bidder’s earlier bid, if any, counts again.']} reasonLabel="Reason, shown to everyone" reasonRequired validate={min5} confirmLabel="Remove bid" onConfirm={act(({ reason }) => apiAdminVoidBid(id, x.id, reason))} onClose={close} />}
      {kind === 'suspend' && <ConfirmDialog title="Bar from auctions" rows={[{ label: 'Person', value: x.name }]} consequences={['Their bids in all open auctions stop counting.', 'They cannot join auctions until you lift this.', 'Awards they already have are not affected.']} reasonLabel="Reason, shown to this person" reasonRequired validate={min5} confirmLabel="Bar from auctions" onConfirm={act(({ reason }) => apiAdminSuspendBidder(x.userId, reason))} onClose={close} />}
      {kind === 'void' && <ConfirmDialog title="Cancel award" danger rows={[{ label: 'Award', value: x.awardNumber }]} consequences={['The order is cancelled and goods still in the warehouse become free.', 'Money already paid is settled between the parties.', 'For a quality dispute, decide the quality case instead.']} initialState={{ fault: '', forfeit: false }} renderFields={(s, set) => <><Select id="av-f" label="Who did not meet the terms" value={s.fault} onChange={(fault) => set({ fault, forfeit: false })} options={[['', 'Choose'], ['BUYER', 'Buyer'], ['SELLER', 'Seller'], ['NONE', 'Neither']]} />{['BUYER', 'SELLER'].includes(s.fault) && <Check checked={s.forfeit} onChange={(forfeit) => set({ forfeit })} label="Their deposit, if there is one, is forfeited under the published rules." />}</>} reasonLabel="Reason, shown to both sides" reasonRequired validate={(s, r) => (!s.fault ? 'Choose who did not meet the terms.' : min5(s, r))} cancelLabel="Keep award" confirmLabel="Cancel award" onConfirm={act(({ state: s, reason }) => apiAdminVoidAward(x.id, { reason, faultParty: s.fault, forfeitDeposit: s.forfeit }))} onClose={close} />}
    </Modal>
  );
}

const NUMBERS = [['minDurationMinutes', 'Shortest auction (minutes)'], ['maxDurationDays', 'Longest auction (days)'], ['extensionWindowSec', 'Extend when a bid arrives in the last … seconds'], ['extensionSec', 'Extend by (seconds)'], ['maxExtensions', 'Most extensions'], ['certificateMaxDays', 'Longest certificate validity (days)'], ['inspectionDays', 'Suggested days to order an inspection'], ['decisionDays', 'Days a buyer has to choose offers'], ['caseResponseDays', 'Days a seller has to answer a finding']];
function Settings() {
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  const [f, setF] = useState({});
  const [banks, setBanks] = useState([]);
  const [toggle, setToggle] = useState(null);
  const [busy, setBusy] = useState(false);
  const [cropId, setCropId] = useState('');
  const load = useCallback(() => apiAdminAuctionConfig().then((r) => { setS(r); setF(r.config); setError(''); }).catch((e) => setError(describeError(e).message)), []);
  useEffect(() => { load(); apiAdminInstitutions().then((r) => setBanks((Array.isArray(r) ? r : []).filter((b) => b.type === 'BANK' && b.status === 'APPROVED'))).catch(() => {}); }, [load]);
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!s) return <LoadingState label="Loading settings…" />;
  const crop = s.crops.find((c) => c.id === cropId);
  const save = async () => {
    setBusy(true);
    try { await apiAdminSaveAuctionConfig({ ...Object.fromEntries(NUMBERS.map(([k]) => [k, Number(f[k])])), depositsEnabled: !!f.depositsEnabled, ...(f.depositInstitutionId && { depositInstitutionId: f.depositInstitutionId }), depositInstructions: f.depositInstructions || '', publishedRules: f.publishedRules }); await load(); notify('Auction settings saved. They apply to auctions approved from now on.', 'success'); }
    catch (e) { notify(describeError(e).message); } finally { setBusy(false); }
  };
  const setMetric = async (id, on) => { const metricIds = crop.metrics.filter((m) => (m.id === id ? on : m.required)).map((m) => m.id); try { const c = await apiAdminSetAuctionMetrics(crop.id, metricIds); setS((x) => ({ ...x, crops: x.crops.map((y) => (y.id === c.id ? c : y)) })); } catch (e) { notify(describeError(e).message); } };
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Card><PanelTitle>Service</PanelTitle><p style={{ fontSize: 13, margin: '0 0 12px' }}>{s.enabled ? 'ON: auctions are public and approved users can create them.' : 'OFF: no one can see or create auctions. Running auctions continue.'}</p><Btn variant={s.enabled ? 'ghost' : 'primary'} onClick={() => setToggle(!s.enabled)}>{s.enabled ? 'Turn off eAuction' : 'Turn on eAuction'}</Btn></Card>
      <Card>
        <PanelTitle>Rules</PanelTitle>
        <Grid>{NUMBERS.map(([k, label]) => <Input key={k} id={`ac-${k}`} label={label} type="number" min="0" value={f[k]} onChange={(v) => setF({ ...f, [k]: v })} />)}</Grid>
        <Area id="ac-rules" label="Published rules every participant accepts" rows={9} value={f.publishedRules} onChange={(v) => setF({ ...f, publishedRules: v })} />
        <Heading>Deposits</Heading>
        <Check checked={f.depositsEnabled} onChange={(v) => setF({ ...f, depositsEnabled: v })} label="Allow deposits, paid to a partner bank. AgriConnect never receives them." />
        {f.depositsEnabled && <><Select id="ac-bank" label="Partner bank" value={f.depositInstitutionId || ''} onChange={(v) => setF({ ...f, depositInstitutionId: v })} options={[['', banks.length ? 'Choose a bank' : 'No approved bank yet'], ...banks.map((b) => [b.id, b.name])]} /><Area id="ac-ins" label="Payment instructions from that bank" value={f.depositInstructions} onChange={(v) => setF({ ...f, depositInstructions: v })} /></>}
        <Btn onClick={save} disabled={busy} aria-busy={busy}>{busy ? 'Saving…' : 'Save rules'}</Btn>
      </Card>
      <Card>
        <PanelTitle>Measurements a certificate must include</PanelTitle>
        <p style={{ fontSize: 13, margin: '0 0 12px' }}>A crop without any cannot be auctioned.</p>
        <Select id="ac-crop" label="Crop" value={cropId} onChange={setCropId} options={[['', 'Choose a crop'], ...s.crops.map((c) => [c.id, `${c.name} (${c.metrics.filter((m) => m.required).length})`])]} />
        {crop?.metrics.map((m) => <Check key={m.id} checked={m.required} onChange={(on) => setMetric(m.id, on)} label={m.name} />)}
      </Card>
      {toggle !== null && <ConfirmDialog title={toggle ? 'Turn on eAuction' : 'Turn off eAuction'} consequences={toggle ? ['The public can see approved auctions.', 'Approved users can create auctions for you to review.', 'Make sure you have the legal advice you need first.'] : ['No new auctions can be created or seen.', 'Auctions already running continue to their result.']} confirmLabel={toggle ? 'Turn on' : 'Turn off'} onConfirm={async () => { await apiAdminSetEauction(toggle); await load(); }} onClose={() => setToggle(null)} />}
    </div>
  );
}

export default function AdminAuctions({ link = {} }) {
  const [s, setS] = useState({ loading: true });
  const [tab, setTab] = useState('auctions');
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState(null);
  const [kase, setKase] = useState(null);
  const [restore, setRestore] = useState(null);
  const load = useCallback(() => Promise.all([apiAdminAuctions(status), apiAdminQualityCases(), apiAdminAuctionSuspensions()]).then(([o, cases, barred]) => setS({ o: o || {}, cases: cases || [], barred: barred || [] })).catch((e) => setS({ error: describeError(e).message })), [status]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (link.type === 'auction') setOpen(link.id); if (link.type === 'qualitycase') setKase(link.id); }, [link.type, link.id]);
  if (s.loading) return <LoadingState label="Loading auctions…" />;
  if (s.error) return <ErrorState message={s.error} onRetry={load} />;
  const { data = [], counts = {}, awarded = {}, openCases = 0 } = s.o;
  return (
    <div>
      <div style={cards}><StatCard label="Live" value={counts.LIVE || 0} icon="chart" /><StatCard label="To approve" value={counts.SUBMITTED || 0} icon="pending" /><StatCard label="Upcoming" value={counts.SCHEDULED || 0} icon="calendar" /><StatCard label="Awards" value={awarded.count || 0} hint={pkr(awarded.amount)} icon="success" /><StatCard label="Quality cases" value={openCases} icon="warning" tone={openCases > 0 ? 'danger' : undefined} /></div>
      <ActionRequired items={[...data.filter((a) => a.status === 'SUBMITTED').map((a) => ({ key: a.id, icon: 'pending', text: `${a.title} from ${a.creatorName} is waiting for approval`, cta: 'Review', go: () => setOpen(a.id) })), ...s.cases.filter((c) => c.status === 'UNDER_REVIEW').map((c) => ({ key: c.id, icon: 'lab', text: `Quality case ${c.caseNumber} needs a decision`, cta: 'Open case', go: () => setKase(c.id) }))]} />
      <Tabs active={tab} onChange={setTab} tabs={[['auctions', 'Auctions'], ['cases', `Quality cases (${s.cases.length})`], ['barred', `Barred people (${s.barred.length})`], ['settings', 'Settings']]} />
      {tab === 'auctions' && (
        <Card>
          <div style={{ maxWidth: 260 }}><Select id="aa-st" label="Status" value={status} onChange={setStatus} options={[['', 'All'], ...Object.entries(AUCTION_STATUS).filter(([k]) => k !== 'DRAFT').map(([k, [l]]) => [k, l])]} /></div>
          {data.length === 0 ? <EmptyState icon="chart" title="No auctions" /> : <DataTable ariaLabel="Auctions" rows={data} columns={[{ key: 't', header: 'Auction', render: (a) => <Two a={a.title} b={`${a.auctionNumber || 'No number yet'}, ${a.creatorName}`} /> }, { key: 'k', header: 'Type', render: (a) => typeLabel(a.type) }, { key: 'q', header: 'Quantity', render: (a) => amountOf(a.quantity, a.unit) }, { key: 'p', header: 'Best price', render: (a) => (a.bestPrice != null ? pkr(a.bestPrice) : '—') }, { key: 'c', header: 'Time', render: (a) => (isOver(a.status) || a.status === 'LIVE' ? `Closes ${moment(a.closesAt)}` : `Starts ${moment(a.startsAt)}`) }, { key: 's', header: 'Status', render: (a) => <AuctionStatus value={a.status} type={a.type} /> }, { key: 'go', header: 'Actions', hideHeader: true, render: (a) => <Btn size="sm" variant="ghost" onClick={() => setOpen(a.id)} aria-label={`Open ${a.title}`}>Open</Btn> }]} />}
        </Card>
      )}
      {tab === 'cases' && <Card>{s.cases.length === 0 ? <EmptyState icon="lab" title="No quality cases" /> : <DataTable ariaLabel="Quality cases" rows={s.cases} columns={[{ key: 'n', header: 'Case', render: (c) => <Two a={c.caseNumber} b={`${c.awardNumber}, ${c.title}`} /> }, { key: 'v', header: 'Value', render: (c) => pkr(c.amount) }, { key: 'r', header: 'Laboratory', render: (c) => (c.beyond == null ? 'No result yet' : c.beyond ? 'Beyond limits' : 'Within limits') }, { key: 's', header: 'Status', render: (c) => <Status map={CASE_STATUS} value={c.status} /> }, { key: 'go', header: 'Actions', hideHeader: true, render: (c) => <Btn size="sm" variant="ghost" onClick={() => setKase(c.id)} aria-label={`Open case ${c.caseNumber}`}>Open</Btn> }]} />}</Card>}
      {tab === 'barred' && <Card>{s.barred.length === 0 ? <EmptyState icon="users" title="Nobody is barred" subtitle="Open an auction to bar one of its participants." /> : <DataTable ariaLabel="Barred people" rowKey={(b) => b.userId} rows={s.barred} columns={[{ key: 'name', header: 'Person' }, { key: 'reason', header: 'Reason' }, { key: 'c', header: 'Since', render: (b) => day(b.createdAt) }, { key: 'go', header: 'Actions', hideHeader: true, render: (b) => <Btn size="sm" variant="ghost" onClick={() => setRestore(b)}>Lift</Btn> }]} />}</Card>}
      {tab === 'settings' && <Settings />}
      {open && <Record id={open} onClose={() => { setOpen(null); load(); }} />}
      {kase && <QualityCaseModal id={kase} onClose={() => { setKase(null); load(); }} />}
      {restore && <ConfirmDialog title="Allow auctions again" rows={[{ label: 'Person', value: restore.name }]} consequences={['They can join new auctions. Auctions they were removed from stay closed to them.']} confirmLabel="Allow again" onConfirm={() => apiAdminRestoreBidder(restore.userId).then(() => undefined)} onClose={() => { setRestore(null); load(); }} />}
    </div>
  );
}

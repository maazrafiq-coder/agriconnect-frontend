// One result: what was sold, where the goods are, and the quality check after delivery.
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiGetAward, apiGetAwardContract, apiReportAwardProblem } from '../../lib/api';
import { describeError } from '../../lib/errors';
import { AWARD_STATUS, CASE_STATUS, amountOf, day, moment, pkr, toleranceLabel, tonnes } from '../../lib/auctions';
import { Alert, Btn, ConfirmDialog, ErrorState, LoadingState, Modal, StatusBadge } from '../ui';
import { CertificatePanel, Facts, Heading, Status, openSigned } from './shared';
import InspectionModal from './InspectionModal';

export default function AwardModal({ id, onCase, onClose }) {
  const navigate = useNavigate();
  const [w, setW] = useState(null);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(null);
  const load = useCallback(() => apiGetAward(id).then((r) => { setW(r); setError(''); }).catch((e) => setError(describeError(e).message)), [id]);
  useEffect(() => { load(); }, [load]);
  const buyer = w?.side === 'BUYER';
  const live = w?.status === 'CONFIRMED' && w.order && !['COMPLETED', 'CANCELLED'].includes(w.order.status);
  return (
    <Modal title={w ? `Award ${w.awardNumber}` : 'Award'} onClose={onClose} width={700}>
      {error && <ErrorState message={error} onRetry={load} />}{!w && !error && <LoadingState label="Loading award…" />}
      {w && (
        <>
          {w.status === 'VOIDED' && <Alert tone="danger" title="This award was cancelled" style={{ marginBottom: 14 }}>{w.voidReason}</Alert>}
          {w.problem && w.status !== 'VOIDED' && <Alert tone="warn" title="Problem reported to AgriConnect" style={{ marginBottom: 14 }}>{w.problem.note}</Alert>}
          <Facts rows={[
            ['Auction', w.auction.title], ['Status', <Status key="s" map={AWARD_STATUS} value={w.status} />], ['Quantity', amountOf(w.quantity, w.unit)], ['Price', `${pkr(w.price)} per ${w.unit}`], ['Total', pkr(w.amount)], ['Seller', [w.seller.name, w.seller.city].filter(Boolean).join(', ')], ['Buyer', [w.buyer.name, w.buyer.city].filter(Boolean).join(', ')],
            ['Payment', w.auction.paymentTermsText], ['Transport arranged by', w.auction.transportBy === 'BUYER' ? 'Buyer' : 'Seller'], ['Deliver by', day(w.auction.deliveryBy)], ['Order', w.order?.orderNumber || (w.order && 'Created')], ['Order status', w.order && <StatusBadge key="o" status={w.order.status} />], ['Still in the warehouse', w.status === 'CONFIRMED' && w.heldTons > 0 ? tonnes(w.heldTons) : undefined], ['Order inspection by', w.inspectBy && moment(w.inspectBy)],
          ]} />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '16px 0' }}>
            {w.order && <Btn onClick={() => navigate(`${buyer ? '/buyer' : '/seller'}?tab=orders&type=order&id=${w.order.id}`)}>Open order</Btn>}
            <Btn variant="ghost" onClick={() => openSigned(() => apiGetAwardContract(w.id))}>Download award contract</Btn>
            {w.canInspect && <Btn variant="secondary" onClick={() => setDialog('inspect')}>Order an inspection</Btn>}
            {live && !w.problem && <Btn variant="ghost" onClick={() => setDialog('problem')}>Report a problem</Btn>}
          </div>
          {live && w.heldTons > 0 && <Alert tone="info" style={{ marginBottom: 14 }}>The warehouse must release the goods before the order can be marked as in transit. {buyer ? 'The seller approves the gate-out.' : 'Ask the warehouse to request the gate-out, then approve it under Warehouse.'}</Alert>}
          {live && ['PENDING', 'CONFIRMED'].includes(w.order.status) && w.side !== 'ADMIN' && <Alert tone="info" style={{ marginBottom: 14 }}>{w.auction.transportBy === w.side ? 'You arrange the transport: open the order and book it there.' : `The ${buyer ? 'seller' : 'buyer'} arranges the transport.`} Once a transporter is booked, either of you can insure the shipment from the booking, before the goods leave.</Alert>}
          {w.cases.length > 0 && <><Heading>Quality cases</Heading>{w.cases.map((c) => <div key={c.id} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', fontSize: 13, marginBottom: 8 }}><strong>{c.caseNumber}</strong><Status map={CASE_STATUS} value={c.status} /><Btn size="sm" variant="ghost" onClick={() => onCase(c.id)}>Open</Btn></div>)}</>}
          <Heading>Agreed quality</Heading>
          <CertificatePanel c={w.certificate} tolerances={w.auction.tolerances} />
        </>
      )}
      {dialog === 'inspect' && <InspectionModal awardId={w.id} notice={`Limits agreed before the auction: ${w.auction.tolerances.map((t) => `${t.name} ${toleranceLabel(t).toLowerCase()}`).join('; ')}.`} onDone={(c) => onCase(c.id)} onClose={() => { setDialog(null); load(); }} />}
      {dialog === 'problem' && <ConfirmDialog title="Report a problem" description="Use this if the other side does not pay, release or deliver. AgriConnect contacts both sides and decides." consequences={['The award stays in force until AgriConnect decides.']} reasonLabel="What is wrong" reasonRequired validate={(_, r) => (r.length < 5 ? 'Describe the problem.' : null)} confirmLabel="Send to AgriConnect" onConfirm={async ({ reason }) => { await apiReportAwardProblem(w.id, reason); await load(); }} onClose={() => setDialog(null)} />}
    </Modal>
  );
}

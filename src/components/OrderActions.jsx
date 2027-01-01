import { Fragment, useState } from 'react';
import { Btn } from './ui';
import TextPromptModal from './ui/TextPromptModal';
import ConfirmDialog from './ui/ConfirmDialog';
import { apiUpdateOrderStatus, apiAcceptOrder, apiDeclineOrder } from '../lib/api';
import T from '../theme';
import OrderLogisticsDialog from './orders/OrderLogisticsDialog';
import { logisticsActionKeys } from '../lib/orderLogistics';

import Icon from './ui/Icon';
// Which moves each party may make from each order status. This mirrors the
// backend state machine (ORDER_TRANSITIONS in offers.service.ts) — the
// server is the authority; this only decides which buttons to show.
//   [target status, label, button variant, needs a written reason?]
// "ACCEPT" and "DECLINE" are not order statuses: they are the seller's answer to an order that is
// awaiting acceptance (pending), sent to their own endpoints.
const ACTIONS = {
  seller: {
    pending:    [['ACCEPT', 'Accept order', 'primary'], ['DECLINE', 'Decline order', 'ghost', true]],
    confirmed:  [['IN_TRANSIT', 'Mark In Transit', 'primary'], ['CANCELLED', 'Cancel order', 'ghost', true], ['DISPUTED', 'Raise dispute', 'ghost', true]],
    in_transit: [['DISPUTED', 'Raise dispute', 'ghost', true]],
    delivered:  [['DISPUTED', 'Raise dispute', 'ghost', true]],
  },
  buyer: {
    pending:    [['CANCELLED', 'Withdraw order', 'ghost', true]],
    confirmed:  [['CANCELLED', 'Cancel order', 'ghost', true], ['DISPUTED', 'Raise dispute', 'ghost', true]],
    in_transit: [['DELIVERED', 'Confirm Delivery', 'primary'], ['DISPUTED', 'Raise dispute', 'ghost', true]],
    delivered:  [['COMPLETED', 'Complete Order', 'primary'], ['DISPUTED', 'Raise dispute', 'ghost', true]],
  },
};

const CONFIRM = {
  ACCEPT: 'Accept this order? It becomes confirmed and you can then invoice the buyer.',
  IN_TRANSIT: 'Mark this order as shipped / in transit?',
  DELIVERED: 'Confirm that you have received the goods?',
  COMPLETED: 'Complete this order? This closes it as successfully fulfilled.',
};

const REASON_COPY = {
  DECLINE:   { title: 'Decline order', label: 'Reason for declining', submit: 'Decline order', description: 'The buyer will see this reason, and the quantity goes back on your listing.' },
  WITHDRAW:  { title: 'Withdraw order', label: 'Reason for withdrawing', submit: 'Withdraw order', description: 'The seller will see this reason, and the quantity goes back on the listing.' },
  CANCELLED: { title: 'Cancel order', label: 'Reason for cancelling', submit: 'Cancel order', description: 'The other party will see this reason, and the quantity goes back on the listing.' },
  DISPUTED:  { title: 'Raise a dispute', label: 'What went wrong?', submit: 'Raise dispute', description: 'An admin will review the dispute and resolve it. The order is frozen until then.' },
};

// order: adapted order (lowercase .status, ._raw.id); role: 'seller' | 'buyer'
// layout="stack": render only the buttons (and dialogs) so the caller can place them in an
// equal-width vertical Actions stack; default keeps the original right-aligned row.
export default function OrderActions({ order, role, onChanged, layout = 'row' }) {
  const [prompt, setPrompt] = useState(null); // target status needing a reason
  const [confirming, setConfirming] = useState(null); // [status, label]
  const busy = false;
  const [error, setError] = useState('');
  const [logistics, setLogistics] = useState(null); // 'warehouse' | 'transport'

  const orderId = order._raw?.id || order.id;

  if (order.status === 'disputed') {
    if (layout === 'stack') return <span className="ac-actions-note"><Icon name="scale" /> Under dispute — an admin will review it</span>;
    return <span style={{ fontSize: 12, color: '#9B2C24', fontWeight: 600 }}><Icon name="scale" /> Under dispute — an admin will review it</span>;
  }
  // An auction order is binding: neither side can cancel it. Problems are reported on the auction award.
  const actions = (ACTIONS[role]?.[order.status] || []).filter(([status]) => !(order.award && status === 'CANCELLED'));
  // Milestone 4: either party can ask for a warehouse or a transporter once the order is accepted and open.
  const logisticsKeys = logisticsActionKeys(order);
  if (!actions.length && !logisticsKeys.length) return null;

  const run = async (status, note) => {
    if (status === 'ACCEPT') await apiAcceptOrder(orderId);
    else if (status === 'DECLINE') await apiDeclineOrder(orderId, note);
    else await apiUpdateOrderStatus(orderId, status, note);
    onChanged?.();
  };

  const a_label = (st) => actions.find(a => a[0] === st)?.[1] || 'Confirm';
  const click = ([status, , , needsReason]) => {
    setError('');
    if (needsReason) { setPrompt(status); return; }
    setConfirming([status, a_label(status)]);
  };

  const copy = prompt ? REASON_COPY[prompt === 'CANCELLED' && order.status === 'pending' ? 'WITHDRAW' : prompt] : null;
  const stack = layout === 'stack';
  const Wrap = stack ? Fragment : 'div';
  const wrapProps = stack ? {} : { style: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 } };
  return (
    <Wrap {...wrapProps}>
      {stack
        ? <>
            {actions.map(a => <Btn key={a[0]} variant={a[2]} size="sm" disabled={busy} onClick={() => click(a)}>{a[1]}</Btn>)}
            {logisticsKeys.map(k => <Btn key={k} variant="ghost" size="sm" onClick={() => setLogistics(k)}>{k === 'warehouse' ? 'Request warehouse' : 'Request transport'}</Btn>)}
          </>
        : (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {actions.map(a => (
              <Btn key={a[0]} variant={a[2]} size="sm" disabled={busy} onClick={() => click(a)}>{a[1]}</Btn>
            ))}
            {logisticsKeys.map(k => <Btn key={k} variant="ghost" size="sm" onClick={() => setLogistics(k)}>{k === 'warehouse' ? 'Request warehouse' : 'Request transport'}</Btn>)}
          </div>
        )}
      {logistics && <OrderLogisticsDialog kind={logistics} order={order} onClose={() => setLogistics(null)} onChanged={onChanged} />}
      {error && <div style={{ fontSize: 12, color: T.danger, maxWidth: 260, textAlign: 'right' }}>{error}</div>}
      {confirming && (
        <ConfirmDialog
          title={confirming[1]}
          description={CONFIRM[confirming[0]]}
          confirmLabel={confirming[1]}
          onConfirm={() => run(confirming[0])}
          onClose={() => setConfirming(null)}
        />
      )}
      {prompt && copy && (
        <TextPromptModal
          title={copy.title}
          description={copy.description}
          label={copy.label}
          submitLabel={copy.submit}
          onSubmit={(text) => run(prompt, text)}
          onClose={() => setPrompt(null)}
        />
      )}
    </Wrap>
  );
}

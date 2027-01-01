// Details of one order, arranged in labelled sections (summary, parties, payment, invoice,
// status history). It only DISPLAYS information: every action (issue invoice, cancel, dispute,
// confirm payment...) lives in the order's Actions column, never in here.
import PaymentTermsView from '../PaymentTermsView';
import OrderTermsAndInvoices from '../invoices/OrderTermsAndInvoices';
import { STATUS_COLORS as SC } from '../ui/statusColors';
import { orderStatusLabel } from '../../lib/orderFilters';
import T from '../../theme';
import OrderActivity from './OrderActivity';
import { orderBooking, orderTransport, orderIsOpenForLogistics, bookingStatusLabel } from '../../lib/orderLogistics';

const fmtDate = (d) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const cap = (s) => (s ? String(s).replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()) : '—');

function Row({ label, children }) {
  return (<><dt>{label}</dt><dd>{children}</dd></>);
}

function LogisticsSection({ order }) {
  const booking = orderBooking(order);
  const transport = orderTransport(order);
  if (!booking && !transport) {
    return <span style={{ color: T.muted, fontSize: 13 }}>{orderIsOpenForLogistics(order)
      ? 'Nothing requested yet. Use "Request warehouse" or "Request transport" in this order\'s actions.'
      : 'No warehouse or transport requested for this order.'}</span>;
  }
  return (
    <dl className="ac-kv" data-testid="order-logistics">
      {booking && <>
        <Row label="Warehouse">{booking.warehouse?.name || '—'}{booking.warehouse?.city ? ` · ${booking.warehouse.city}` : ''}</Row>
        <Row label="Booking">{booking.bookingReference || '—'} · {bookingStatusLabel(booking.status)}</Row>
      </>}
      {transport && <>
        <Row label="Transport request">{transport.requestNumber || '—'} · {cap(transport.status)}</Row>
        <Row label="Delivery">{order.delivery?.label || 'Not scheduled'}</Row>
      </>}
    </dl>
  );
}

export default function OrderDetail({ order, role, invoices = [], focusInvoiceId }) {
  const raw = order._raw || {};
  const total = Number(raw.totalAmount || 0);
  const terms = raw.paymentTermsSnapshot || order.terms || null;

  return (
    <div className="ac-order-detail" data-testid="order-detail">
      <section className="ac-order-section" aria-label="Order summary">
        <h3>Order summary</h3>
        <dl className="ac-kv">
          <Row label="Order number"><span className="ac-order-ref" title={order.id}>{order.ref}</span></Row>
          <Row label="Product">{order.product || '—'}</Row>
          <Row label="Quantity">{order.qtyNum != null ? `${Number(order.qtyNum).toLocaleString()}${order.unit ? ` ${order.unit}` : ''}` : '—'}</Row>
          <Row label="Unit price">{order.unitPriceLabel || '—'}</Row>
          <Row label="Order total">{order.value}</Row>
          {order.award?.reduction > 0 && <Row label="Agreed reduction">₨{order.award.reduction.toLocaleString()} after the inspection. Now due: ₨{(total - order.award.reduction).toLocaleString()}. If more was already paid, the seller returns the difference directly.</Row>}
          {order.award && <Row label="Auction award"><a href={`${role === 'seller' ? '/seller' : '/buyer'}?tab=auctions&type=award&id=${order.award.id}`}>{order.award.number}</a></Row>}
          <Row label="Ordered">{order.createdAtLabel || order.date || '—'}</Row>
          <Row label="Delivery">{order.delivery?.label || 'Not scheduled'}</Row>
          <Row label="Status">{orderStatusLabel(order.status) || SC[order.status]?.l || cap(order.status)}</Row>
        </dl>
      </section>

      <section className="ac-order-section" aria-label="Parties">
        <h3>Buyer and seller</h3>
        <dl className="ac-kv">
          <Row label="Buyer">{order.buyer || '—'}{order.buyerCity ? ` · ${order.buyerCity}` : ''}</Row>
          <Row label="Seller">{order.seller || '—'}{order.sellerCity ? ` · ${order.sellerCity}` : ''}</Row>
        </dl>
      </section>

      <section className="ac-order-section" aria-label="Payment">
        <h3>Payment</h3>
        <dl className="ac-kv" style={{ marginBottom: 8 }}>
          <Row label="Payment status">{cap(order.payStatus)}</Row>
        </dl>
        <div data-testid="order-terms">
          <PaymentTermsView terms={terms} total={total} />
          {raw.termsAcceptedAt && <div style={{ color: T.muted, fontSize: 12, marginTop: 4 }}>Accepted {fmtDate(raw.termsAcceptedAt)} · fixed for this order</div>}
        </div>
      </section>

      <section className="ac-order-section" aria-label="Invoice">
        <h3>Invoice</h3>
        <OrderTermsAndInvoices order={order} role={role} invoices={invoices} showActions={false} showTerms={false} focusInvoiceId={focusInvoiceId} />
      </section>

      <section className="ac-order-section" aria-label="Warehouse and transport">
        <h3>Warehouse and transport</h3>
        <LogisticsSection order={order} />
      </section>

      <section className="ac-order-section ac-order-section--wide" aria-label="Activity trail">
        <h3>Activity trail</h3>
        <OrderActivity orderId={order._raw?.id || order.id} />
      </section>

      <section className="ac-order-section ac-order-section--wide" aria-label="Status history">
        <h3>Status history</h3>
        {order.timeline?.length ? (
          <ol className="ac-order-timeline">
            {order.timeline.map((h, i) => (
              <li key={i}>
                <span style={{ color: T.muted }}>{h.dateTime || h.date}</span>
                <span><strong>{orderStatusLabel(h.status) || SC[h.status]?.l || cap(h.status)}</strong>{h.note ? ` — ${h.note}` : ''}</span>
              </li>
            ))}
          </ol>
        ) : <span style={{ color: T.muted, fontSize: 13 }}>No status history recorded yet.</span>}
      </section>
    </div>
  );
}

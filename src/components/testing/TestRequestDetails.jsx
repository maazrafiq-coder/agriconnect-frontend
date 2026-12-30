// Buyer Portal -> Testing: the facts of one test request at a glance. Names open a profile where there is one.
import { Link } from 'react-router-dom';
import T from '../../theme';
import { latestQuote, isActiveQuote, rs, dt } from './quoteFormat';

export function ProfileName({ party, base }) {
  if (!party) return null;
  return party.profileId
    ? <Link to={`${base}/${party.profileId}`} style={{ color: T.green, fontWeight: 600 }}>{party.name}</Link>
    : <span title="No public profile available">{party.name}</span>;
}

const CLOSED = ['cancelled', 'seller_rejected', 'lab_rejected'];
const QUOTE_TEXT = { SENT: 'awaiting your answer', APPROVED: 'approved', REJECTED: 'declined', EXPIRED: 'expired', SUPERSEDED: 'replaced', WITHDRAWN: 'withdrawn' };

export function quotationText(t) {
  const q = latestQuote(t.quotes);
  if (q) return `Version ${q.version} · ${rs(q.total)} · ${QUOTE_TEXT[q.status] || q.status}${isActiveQuote(q) ? '' : ' (not active)'}`;
  if (CLOSED.includes(t.status)) return 'None';
  return t.awaitingSeller ? 'Follows once the seller confirms' : 'Not received yet';
}
export function reportText(t) {
  if (t.reportVersion > 1) return `Corrected report available (version ${t.reportVersion})`;
  if (t.reportVersion === 1) return 'Final report available';
  return CLOSED.includes(t.status) ? 'None' : 'Not available yet';
}

function Fact({ label, children }) {
  return (
    <div style={{ minWidth: 0 }}>
      <dt style={{ fontSize: 12, color: T.muted }}>{label}</dt>
      <dd style={{ margin: 0, fontSize: 13, overflowWrap: 'anywhere' }}>{children}</dd>
    </div>
  );
}

// t: adapted testing request (lib/adapters.adaptTestingRequest)
export default function TestRequestDetails({ t }) {
  const { seller, laboratory, transporter } = t.parties;
  return (
    <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: '10px 16px', margin: '12px 0' }}>
      <Fact label="Seller">{seller ? <ProfileName party={seller} base="/seller" /> : 'Not linked to a seller'}</Fact>
      <Fact label="Laboratory"><ProfileName party={laboratory} base="/lab" />{t.agencyCity ? `, ${t.agencyCity}` : ''}</Fact>
      {t.sample.method === 'TRANSPORT' && (
        <Fact label="Transporter">{transporter ? <><ProfileName party={transporter} base="/transporter" />{transporter.preferred ? ' (preferred, not booked)' : ''}</> : 'Not chosen yet'}</Fact>
      )}
      <Fact label="Requested on">{dt(t.requestedAt)}</Fact>
      <Fact label="Expected test date">{t.scheduledAt ? dt(t.scheduledAt) : 'Not set'}</Fact>
      <Fact label="Quotation">{quotationText(t)}</Fact>
      <Fact label="Report">{reportText(t)}</Fact>
    </dl>
  );
}

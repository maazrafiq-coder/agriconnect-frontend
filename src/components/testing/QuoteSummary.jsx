import T from '../../theme';
import { rs, dt, dtm, QUOTE_STATUS, isActiveQuote } from './quoteFormat';

// Read-only quotation breakdown. Only ever rendered for the buyer and the quoting laboratory.
// The active version is always labelled; showStatus also labels the versions that are only history.
export default function QuoteSummary({ quote, showStatus = false }) {
  if (!quote) return null;
  const active = isActiveQuote(quote);
  return (
    <div style={{ border: `1px solid ${T.border || '#E2E8E2'}`, borderRadius: 8, padding: 12, marginTop: 8, fontSize: 13 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontWeight: 600, marginBottom: 6 }}>
        <span>Quotation v{quote.version}</span><span>Valid until {dt(quote.validUntil)}</span>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', color: T.muted, marginBottom: 6 }}>
        {(active || showStatus) && <span style={{ background: active ? '#EAF1EB' : '#F2F5F1', color: active ? '#256B4A' : '#66736B', fontSize: 12, fontWeight: 600, padding: '2px 9px', borderRadius: 999 }}>{QUOTE_STATUS[quote.status] || quote.status}</span>}
        {quote.createdAt && <span>Sent {dtm(quote.createdAt)}</span>}
      </div>
      {quote.revisionReason && <div style={{ marginBottom: 6 }}><strong>Reason for revision:</strong> {quote.revisionReason}</div>}
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <tbody>
          {quote.lines.map(l => (
            <tr key={l.metricId}><td style={{ padding: '2px 0' }}>{l.name}</td><td style={{ textAlign: 'right' }}>{rs(l.price)}</td></tr>
          ))}
          {Number(quote.otherCharges) > 0 && <tr><td style={{ padding: '2px 0' }}>{quote.otherChargesLabel || 'Other charges'}</td><td style={{ textAlign: 'right' }}>{rs(quote.otherCharges)}</td></tr>}
          <tr style={{ fontWeight: 700, borderTop: '1px solid #ddd' }}><td style={{ paddingTop: 4 }}>Total</td><td style={{ textAlign: 'right', paddingTop: 4 }}>{rs(quote.total)}</td></tr>
        </tbody>
      </table>
      {quote.turnaroundDays != null && <div style={{ color: T.muted, marginTop: 6 }}>Report within {quote.turnaroundDays} day{quote.turnaroundDays === 1 ? '' : 's'} of sample collection</div>}
      {quote.note && <div style={{ color: T.muted, marginTop: 4 }}>Lab note: {quote.note}</div>}
      {quote.status === 'REJECTED' && quote.responseNote && <div style={{ color: T.dangerText, marginTop: 4 }}>Declined: {quote.responseNote}</div>}
    </div>
  );
}

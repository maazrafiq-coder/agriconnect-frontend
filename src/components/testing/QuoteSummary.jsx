import T from '../../theme';
import { rs, dt } from './quoteFormat';

// Read-only quotation breakdown. Only ever rendered for the buyer and the quoting laboratory.
export default function QuoteSummary({ quote }) {
  if (!quote) return null;
  return (
    <div style={{ border: `1px solid ${T.border || '#E2E8E2'}`, borderRadius: 8, padding: 12, marginTop: 8, fontSize: 13 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, marginBottom: 6 }}>
        <span>Quotation v{quote.version}</span><span>Valid until {dt(quote.validUntil)}</span>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <tbody>
          {quote.lines.map(l => (
            <tr key={l.metricId}><td style={{ padding: '2px 0' }}>{l.name}</td><td style={{ textAlign: 'right' }}>{rs(l.price)}</td></tr>
          ))}
          {quote.otherCharges > 0 && <tr><td style={{ padding: '2px 0' }}>{quote.otherChargesLabel || 'Other charges'}</td><td style={{ textAlign: 'right' }}>{rs(quote.otherCharges)}</td></tr>}
          <tr style={{ fontWeight: 700, borderTop: '1px solid #ddd' }}><td style={{ paddingTop: 4 }}>Total</td><td style={{ textAlign: 'right', paddingTop: 4 }}>{rs(quote.total)}</td></tr>
        </tbody>
      </table>
      {quote.turnaroundDays != null && <div style={{ color: T.muted, marginTop: 6 }}>Report within {quote.turnaroundDays} day{quote.turnaroundDays === 1 ? '' : 's'} of sample collection</div>}
      {quote.note && <div style={{ color: T.muted, marginTop: 4 }}>Lab note: {quote.note}</div>}
      {quote.status === 'REJECTED' && quote.responseNote && <div style={{ color: T.dangerText, marginTop: 4 }}>Declined: {quote.responseNote}</div>}
    </div>
  );
}

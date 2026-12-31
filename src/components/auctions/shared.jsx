// Pieces shared by the auction screens.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiGetCertificateDocument } from '../../lib/api';
import { AUCTION_STATUS, CERTIFICATE_STATUS, amountOf, day, eventName, moment, pkr, timeLeft, toleranceLabel, tonnes, typeLabel, withUnit } from '../../lib/auctions';
import { Badge, Btn, Card, DataTable } from '../ui';
import { Facts, Status, openSigned } from '../loans/shared';
import T from '../../theme';

export { Area, Check, Facts, Field, FileInput, Grid, Heading, Input, Select, Status, fileProblem, openSigned } from '../loans/shared';
export const AuctionStatus = ({ value, type }) => (value === 'UNSUCCESSFUL' && type === 'PROCUREMENT' ? <Badge label="No award" type="gray" /> : <Status map={AUCTION_STATUS} value={value} />);
export const Muted = ({ children, style }) => <span style={{ color: T.muted, fontSize: 12, ...style }}>{children}</span>;
export const Two = ({ a, b }) => <span><strong>{a}</strong><br /><Muted>{b}</Muted></span>;
export const cards = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 12, marginBottom: 20 };

/** Re-renders once a second against the server's clock. */
export function Countdown({ to, now, prefix, onEnd, style }) {
  const [, tick] = useState(0);
  const left = new Date(to).getTime() - now();
  const ended = left <= 0;
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { if (ended) onEnd?.(); }, [ended]); // eslint-disable-line react-hooks/exhaustive-deps
  return <span role="timer" style={{ fontVariantNumeric: 'tabular-nums', color: !ended && left < 60000 ? T.dangerText : undefined, ...style }}>{prefix}{ended ? 'any moment' : timeLeft(left)}</span>;
}
const browserNow = () => Date.now();

export function AuctionCard({ a }) {
  const navigate = useNavigate();
  const buying = a.type === 'PROCUREMENT';
  return (
    <Card style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
        <div style={{ minWidth: 0 }}><h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: T.green, overflowWrap: 'anywhere' }}>{a.title}</h2><Muted>{typeLabel(a.type)}, {a.auctionNumber}</Muted></div>
        <AuctionStatus value={a.status} type={a.type} />
      </div>
      <Facts rows={[
        ['Crop', [a.cropName, a.variety].filter(Boolean).join(', ')], [buying ? 'Quantity needed' : 'Quantity', amountOf(a.quantity, a.unit)], ['Location', a.locationCity],
        [a.bestPrice != null ? (buying ? 'Lowest offer' : 'Highest bid') : buying ? 'Highest price accepted' : 'Opening price', `${pkr(a.bestPrice ?? a.openingPrice)} per ${a.unit}`],
        [buying ? 'Sellers' : 'Bidders', a.bidders],
        a.status === 'LIVE' && ['Closes in', <Countdown key="c" to={a.closesAt} now={browserNow} />], a.status === 'SCHEDULED' && ['Starts', moment(a.startsAt)], !['LIVE', 'SCHEDULED'].includes(a.status) && ['Closed', moment(a.closesAt)],
      ].filter(Boolean)} />
      <div style={{ marginTop: 'auto' }}><Btn onClick={() => navigate(`/auctions/${a.id}`)} aria-label={`Open auction ${a.auctionNumber || a.title}`}>{a.status === 'LIVE' ? 'Open live auction' : 'View auction'}</Btn></div>
    </Card>
  );
}

export async function openCertificate(id, part = 'certificate') {
  return openSigned(async () => { const d = await apiGetCertificateDocument(id); if (part === 'certificate') return d; if (!d.report) throw new Error('The laboratory did not attach a separate report file. The results are on the certificate.'); return d.report; });
}
export function CertificatePanel({ c, tolerances, canOpen = true }) {
  const limit = (id) => tolerances?.find((t) => t.metricId === id);
  return (
    <div>
      <Facts rows={[['Laboratory', c.labName], ['Accreditation', c.labAccreditations?.join(', ')], ['Certificate', c.certificateNumber], ['Sample taken', day(c.sampledAt)], ['Valid until', day(c.validUntil)], ['Certified quantity', tonnes(c.certifiedTons)], ['Variety', c.variety], ['Status', <Status key="s" map={CERTIFICATE_STATUS} value={c.status} />]]} />
      <div style={{ marginTop: 14 }}>
        <DataTable ariaLabel="Laboratory results" rowKey={(r) => r.metricId} rows={c.results} columns={[
          { key: 'name', header: 'Measurement' }, { key: 'value', header: 'Result', render: (r) => <strong>{withUnit(r.value, r.unit)}</strong> },
          ...(tolerances?.length ? [{ key: 'limit', header: 'Accepted difference after delivery', render: (r) => (limit(r.metricId) ? toleranceLabel(limit(r.metricId)) : 'For information only') }] : []),
        ]} />
      </div>
      {canOpen
        ? <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}><Btn size="sm" variant="ghost" onClick={() => openCertificate(c.id)}>Download certificate</Btn><Btn size="sm" variant="ghost" onClick={() => openCertificate(c.id, 'report')}>Laboratory report</Btn></div>
        : <p style={{ fontSize: 13, color: T.muted, margin: '12px 0 0' }}>Log in with an approved account to download the certificate.</p>}
    </div>
  );
}

export const Events = ({ events = [] }) => (
  <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
    {events.map((e, i) => (
      <li key={`${e.at}-${i}`} style={{ borderLeft: `2px solid ${T.border}`, padding: '0 0 12px 14px', fontSize: 13 }}>
        <strong>{eventName(e.type)}</strong> <Muted>{moment(e.at)}{e.by ? `, ${e.by}` : ''}</Muted>{e.note && <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{e.note}</div>}
      </li>
    ))}
  </ol>
);

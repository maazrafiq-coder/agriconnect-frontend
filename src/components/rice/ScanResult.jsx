// One scan's results. Measured figures and Claude's estimates by eye are kept apart, and neither is ever called certified.
import { apiRiceScanReport } from '../../lib/api';
import { INDICATIVE, SAMPLES, SCAN_STATUS, mm, pct } from '../../lib/riceScan';
import { moment } from '../../lib/loans';
import { Alert, Btn, DataTable } from '../ui';
import { Facts, Heading, Status, openSigned } from '../loans/shared';
import T from '../../theme';

export const ScanStatus = ({ value }) => <Status map={SCAN_STATUS} value={value} />;
export const Indicative = ({ style }) => <Alert tone="warn" style={style}><strong>{INDICATIVE}</strong> For a sale that needs certified quality, ask an approved laboratory.</Alert>;
export const openReport = (id) => openSigned(() => apiRiceScanReport(id));
const Para = ({ title, children }) => (children ? <><Heading>{title}</Heading><p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{children}</p></> : null);

export default function ScanResult({ scan: s }) {
  const r = s.results, a = s.assessment || {}, v = a.variety || {};
  return (
    <div>
      <Indicative style={{ marginBottom: 16 }} />
      <Facts rows={[['Scan', s.scanNumber], ['Sample', SAMPLES[s.sampleType]], ['Reference', s.sampleReference], ['Declared variety', s.variety], ['Scanned', moment(s.createdAt)], ['Moisture, stated by the user', pct(s.moisturePct)]]} />
      <div style={{ background: T.surface, borderRadius: T.radius, padding: 16, marginTop: 16 }}>
        <div style={{ fontSize: 13, color: T.muted }}>Indicative score</div>
        {s.score === null
          ? <div style={{ fontSize: 14, fontWeight: 600 }}>No score or grade. {r ? 'Chalky or damaged grains could not be judged from the photo.' : 'The grains were not measured.'}</div>
          : <><div style={{ fontSize: 24, fontWeight: 700, color: T.green }}>{s.score} of 100</div><div style={{ fontSize: 14, fontWeight: 600 }}>{s.grade}</div>{a.scoreBasis?.length > 0 && <div style={{ fontSize: 12, color: T.muted, marginTop: 4 }}>Starts at 100. {a.scoreBasis.join(', ')}.</div>}</>}
      </div>
      <Heading>Measured from the photo</Heading>
      {r ? (
        <>
          <Facts rows={[['Average length', mm(r.avgLengthMm)], ['Average width', mm(r.avgWidthMm)], ['Length to width', r.lwRatio], ['Whole grains', pct(r.wholePct)], ['Head broken', pct(r.headBrokenPct)], ['Broken', pct(r.brokenPct)], ['Head rice (whole and head broken)', pct(r.headRicePct)], ['Grains measured', r.grainCount]]} />
          <div style={{ marginTop: 14 }}><DataTable ariaLabel="Grain groups" rowKey={(g) => g[0]} rows={[['Whole', '85% or more', r.counts.whole, r.wholePct], ['Head broken', '65 to 84%', r.counts.headBroken, r.headBrokenPct], ['B1', '50 to 64%', r.counts.b1, r.b1Pct], ['B2', '25 to 49%', r.counts.b2, r.b2Pct], ['B3', 'Under 25%', r.counts.b3, r.b3Pct]]}
            columns={[{ key: 'g', header: 'Group', render: (g) => g[0] }, { key: 'l', header: 'Share of a whole grain', render: (g) => g[1] }, { key: 'n', header: 'Grains', render: (g) => g[2] }, { key: 'p', header: 'Percent', render: (g) => pct(g[3]) }]} /></div>
          <p style={{ fontSize: 12, color: T.muted, margin: '8px 0 0' }}>Percentages are by number of grains, not weight. Whole grains: {r.sizes.extraLongPct}% over 7 mm, {r.sizes.longPct}% 6 to 7 mm, {r.sizes.mediumPct}% 5 to 6 mm, {r.sizes.shortPct}% under 5 mm. Left out: {r.touching} touching, {r.cut} cut off by the edge.</p>
        </>
      ) : <p style={{ margin: 0, fontSize: 14 }}>Not measured. {s.measuring?.reason} Sizes and broken grains are not given.</p>}
      <Heading>Estimated by eye (artificial intelligence)</Heading>
      <Facts rows={[
        ['Likely variety', v.name && `${v.name}${v.confidence ? ` (${v.confidence.toLowerCase()} confidence)` : ''}`], ['Looks the same as', v.sameLookAs], ['Could also be', v.alternatives?.join(', ')], ...(a.otherVarieties || []).map((o) => ['Possible other variety', `${o.name}${o.pct == null ? '' : `, about ${o.pct}%`}`]),
        ['Chalky', a.chalkyPct != null && `${a.chalkyPct}%${a.chalkType ? `, ${a.chalkType.toLowerCase()}` : ''}`], ['Damaged', pct(a.damagedPct)], ['Discoloured', pct(a.discolouredPct)], ['Yellow', pct(a.yellowPct)], ['Immature', pct(a.immaturePct)], ['Foreign matter', pct(a.foreignMatterPct)],
        ['Uniformity', a.uniformity != null && `${a.uniformity} of 100`], ['Whiteness', a.whiteness != null && `${a.whiteness} of 100`], ['Colour', a.colour], ['Shape', a.shape], ['Surface', a.surface], ['Milling', a.millingDegree], ['Husk colour', a.paddy?.huskColour], ['Husk condition', a.paddy?.huskCondition], ['Filled grains', pct(a.paddy?.filledPct)], ['Photo quality', a.imageQuality],
      ].filter((x) => x[1])} />
      <Para title="Why this variety">{v.reasoning}</Para><Para title="Colour">{a.colourNote}</Para><Para title="Observations">{a.observations}</Para><Para title="Conclusion">{a.conclusion}</Para>
    </div>
  );
}
export const ReportButton = ({ scan, ...rest }) => <Btn variant="ghost" onClick={() => openReport(scan.id)} aria-label={`Download report ${scan.scanNumber}`} {...rest}>Download report</Btn>;

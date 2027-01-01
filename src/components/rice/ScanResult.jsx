// One scan's report, in the section order of the original RiceAnalyzer v21 and AgriConnect's colours.
// Measured figures, estimates by eye and Claude's opinion are kept apart, and none is ever called certified.
import { useState } from 'react';
import { apiRiceScanReport } from '../../lib/api';
import { GROUPS, INDICATIVE, SAMPLES, SCAN_STATUS, lengthName, mm, pct, shapeName } from '../../lib/riceScan';
import { moment } from '../../lib/loans';
import { Alert, Badge, Btn, Icon } from '../ui';
import { Facts, Status, openSigned } from '../loans/shared';
import T from '../../theme';

export const ScanStatus = ({ value }) => <Status map={SCAN_STATUS} value={value} />;
export const Indicative = ({ style }) => <Alert tone="warn" style={style}><strong>{INDICATIVE}</strong> For a sale that needs certified quality, ask an approved laboratory.</Alert>;
export const openReport = (id, format = 'pdf') => openSigned(() => apiRiceScanReport(id, format));
export const ReportButton = ({ scan, ...rest }) => (
  <>
    <Btn variant="ghost" onClick={() => openReport(scan.id)} aria-label={`Download PDF report ${scan.scanNumber}`} {...rest}>Download PDF</Btn>
    <Btn variant="ghost" onClick={() => openReport(scan.id, 'xlsx')} aria-label={`Download Excel report ${scan.scanNumber}`} {...rest}>Download Excel</Btn>
  </>
);

const AMBER = '#D9A441', ORANGE = '#CC7A3B', VIOLET = '#7C6BA6';
const has = (v) => v !== null && v !== undefined;
const EYE = <Badge label="By eye" type="gold" />, MEASURED = <Badge label="Measured" type="green" />;

const Section = ({ title, tag, children }) => (
  <section style={{ border: `1px solid ${T.border}`, borderRadius: T.radiusLg, padding: 16, marginTop: 14, background: T.white }}>
    <h4 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 600, color: T.green, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>{title}{tag}</h4>
    {children}
  </section>
);
const Tiles = ({ min = 120, children }) => <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fit,minmax(min(${min}px,100%),1fr))`, gap: 8 }}>{children}</div>;
const Tile = ({ label, value, note, edge, empty = 'Not assessed' }) => (
  <div style={{ background: T.surface, borderRadius: T.radius, padding: '10px 12px', borderTop: edge && `4px solid ${edge}` }}>
    <div style={{ fontSize: 12, color: T.muted }}>{label}</div>
    <div style={{ fontSize: has(value) ? 18 : 13, fontWeight: 700, color: has(value) ? T.green : T.muted, overflowWrap: 'anywhere' }}>{has(value) ? value : empty}</div>
    {note && <div style={{ fontSize: 12, color: T.muted }}>{note}</div>}
  </div>
);
/** The figure is always written out, so the colour and length only help. */
const Bar = ({ label, value, colour }) => (
  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.4fr) 82px', gap: 8, alignItems: 'center', fontSize: 13, padding: '4px 0' }}>
    <span>{label}</span>
    <span aria-hidden="true" style={{ height: 8, borderRadius: 4, background: T.border, overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${Math.min(100, value || 0)}%`, minWidth: value ? 3 : 0, background: colour }} /></span>
    <span style={{ textAlign: 'right', fontWeight: has(value) ? 600 : 400, color: has(value) ? T.text : T.muted }}>{has(value) ? `${value}%` : 'Not assessed'}</span>
  </div>
);
const Text = ({ children, style }) => <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', ...style }}>{children}</p>;
const Small = ({ children }) => <p style={{ fontSize: 12, color: T.muted, margin: '8px 0 0' }}>{children}</p>;

const CHECK = { PASS: ['check', 'Passed', T.tealText], WARN: ['warning', 'Warning', T.warnText], FAIL: ['error', 'Problem', T.dangerText] };
const OVERALL = { PASS: ['All checks passed', T.successBg, T.successBorder], WARN: ['Passed with warnings', T.warnBg, T.warnBorder], FAIL: ['Some figures do not fit together', T.dangerBg, T.dangerBorder] };
function Validation({ checks }) {
  const [all, setAll] = useState(false);
  if (!checks?.items?.length) return null;
  const [title, background, border] = OVERALL[checks.overall]; let passed = 0;
  const shown = all ? checks.items : checks.items.filter((c) => c.level !== 'PASS' || passed++ < 3), more = checks.items.length - shown.length;
  return (
    <section style={{ background, border: `1px solid ${border}`, borderRadius: T.radiusLg, padding: 16, marginTop: 14 }}>
      <h4 style={{ margin: '0 0 8px', fontSize: 15, fontWeight: 600 }}>Validation: {title}</h4>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, fontSize: 13 }}>{shown.map((c) => <li key={c.text} style={{ display: 'flex', gap: 8, padding: '3px 0' }}><span style={{ color: CHECK[c.level][2], flexShrink: 0 }}><Icon name={CHECK[c.level][0]} size={15} /><span className="ac-sr-only">{CHECK[c.level][1]}: </span></span><span>{c.text}</span></li>)}</ul>
      {more > 0 && <Btn size="sm" variant="ghost" style={{ marginTop: 8 }} onClick={() => setAll(true)}>Show {more} more checks</Btn>}
    </section>
  );
}

const FIRST = 60;
function Grains({ grains }) {
  const [all, setAll] = useState(false);
  return (
    <Section title={`Individual grains (${grains.length})`} tag={MEASURED}>
      <ul aria-label="Individual grains" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(92px,1fr))', gap: 6 }}>
        {(all ? grains : grains.slice(0, FIRST)).map(([l, w, group], i) => (
          <li key={i} style={{ border: `1px solid ${T.border}`, borderLeft: `5px solid ${GROUPS.find((g) => g.name === group)?.colour || T.border}`, borderRadius: T.radius, padding: '6px 8px' }}>
            <div style={{ fontSize: 12, color: T.muted }}>No. {i + 1}</div><div style={{ fontSize: 14, fontWeight: 700 }}>{l} mm</div><div style={{ fontSize: 12, color: T.muted }}>{w} mm wide</div><div style={{ fontSize: 12, fontWeight: 600 }}>{group}</div>
          </li>
        ))}
      </ul>
      {!all && grains.length > FIRST && <Btn size="sm" variant="ghost" style={{ marginTop: 10 }} onClick={() => setAll(true)}>Show all {grains.length} grains</Btn>}
    </Section>
  );
}

export default function ScanResult({ scan: s }) {
  const r = s.results, a = s.assessment || {}, v = a.variety || {}, main = a.mainVariety || {}, o = a.opinion || {}, paddy = s.sampleType === 'PADDY', other = a.otherVarieties || [], guess = !has(s.moisturePct) && a.moistureEstimate;
  return (
    <div>
      <Indicative />
      <Validation checks={s.checks} />
      <Section title="Sample information">
        <Facts rows={[['Scan', s.scanNumber], ['Scanned', moment(s.createdAt)], ['Sample', SAMPLES[s.sampleType]], ['Declared variety', s.variety], ['Reference', s.sampleReference], ['Contact', s.contact?.name], ['Phone', s.contact?.phone]]} />
      </Section>
      <Section title="Photo and measurement">
        <Tiles min={180}><Tile label="Photo quality" value={a.imageQuality} /><Tile label="Ruler" value={r ? 'Yes' : 'No measurement'} note={r && `${r.pxPerMm} pixels per mm, set by the user`} /><Tile label="Grains measured" value={r?.grainCount} empty="None" note={r && `Left out: ${r.touching} touching, ${r.cut} cut off by the edge`} /></Tiles>
        {!r && <Text style={{ marginTop: 10 }}>Not measured. {s.measuring?.reason} Sizes and broken grains are not given.</Text>}
      </Section>
      <Section title="Main figures">
        <Tiles>
          {r && <><Tile label="Average length" value={mm(r.avgLengthMm)} note="Measured" /><Tile label="Average width" value={mm(r.avgWidthMm)} note="Measured" /><Tile label="Length to width" value={r.lwRatio} note={paddy ? 'Measured' : `${lengthName(r)}, ${shapeName(r).toLowerCase()}`} /></>}
          <Tile label="Moisture" value={has(s.moisturePct) ? pct(s.moisturePct) : guess ? `about ${guess.pct}%` : null} empty="Use a meter" note={has(s.moisturePct) ? 'Stated by the user' : guess ? `Guessed by eye. ${guess.cues || ''}` : 'Not given'} />
          <Tile label="Whiteness, of 100" value={a.whiteness} note="By eye" /><Tile label="Uniformity, of 100" value={a.uniformity} note="By eye" /><Tile label="Milling" value={a.millingDegree} note="By eye" /><Tile label="Grain curve" value={a.shape} note="By eye" /><Tile label="Surface" value={a.surface} note="By eye" />
        </Tiles>
      </Section>
      {paddy && a.paddy && (
        <Section title="Paddy" tag={EYE}>
          <Tiles min={180}><Tile label="Husk colour" value={a.paddy.huskColour} /><Tile label="Husk condition" value={a.paddy.huskCondition} /></Tiles>
          <div style={{ marginTop: 10 }}><Bar label="Green or immature" value={a.paddy.greenPct} colour="#6E9E4F" /><Bar label="Filled grains" value={a.paddy.filledPct} colour={T.teal} /><Bar label="Empty or light grains" value={a.paddy.unfilledPct} colour={T.danger} /><Bar label="Anything that is not paddy" value={a.paddy.otherMatterPct} colour={T.danger} /></div>
          <Small>A photo cannot show how much rice the paddy will give. That needs a milling test.</Small>
        </Section>
      )}
      <Section title="Quality">
        {s.score === null
          ? <Text style={{ fontWeight: 600 }}>No score or grade. {r ? 'Chalky or damaged grains could not be judged from the photo.' : 'The grains were not measured.'}</Text>
          : (
            <>
              <div style={{ fontSize: 13, color: T.muted }}>Indicative score</div>
              <div style={{ display: 'flex', gap: 12, alignItems: 'baseline', flexWrap: 'wrap' }}><span style={{ fontSize: 24, fontWeight: 700, color: T.green }}>{s.score} of 100</span><span style={{ fontSize: 15, fontWeight: 600 }}>{s.grade}</span></div>
              <div aria-hidden="true" style={{ height: 10, borderRadius: 5, background: T.border, overflow: 'hidden', margin: '8px 0' }}><div style={{ height: '100%', width: `${s.score}%`, background: s.score >= 75 ? T.teal : s.score >= 60 ? AMBER : T.danger }} /></div>
              {a.scoreBasis?.length > 0 && <Small>Starts at 100. {a.scoreBasis.join(', ')}.</Small>}
            </>
          )}
        {(o.priceTier || o.market) && <div style={{ marginTop: 12, paddingTop: 12, borderTop: `1px solid ${T.border}` }}><Facts rows={[['Price level', o.priceTier], ['Market', o.market]]} /><Small>Claude&apos;s opinion from the photo. It is not an official grade or price.</Small></div>}
      </Section>
      <Section title="Variety" tag={EYE}>
        <div style={{ fontSize: 18, fontWeight: 700 }}>{v.name || 'Cannot be determined'}</div>
        <div style={{ margin: '8px 0 0' }}><Facts rows={[['Confidence', v.confidence], ['Category', v.category], ['Origin', v.origin], ['Looks the same as', v.sameLookAs], ['Could also be', v.alternatives?.join(', ')]]} /></div>
        {v.confidenceReason && <Small>Reason for confidence: {v.confidenceReason}</Small>}
        {v.reasoning && <Text style={{ marginTop: 10 }}>{v.reasoning}</Text>}
      </Section>
      <Section title="Main and other varieties" tag={EYE}>
        <Tiles min={200}><Tile label="Main variety" value={main.name || v.name} empty="Cannot be determined" note={[has(main.pct) && `about ${main.pct}%`, main.basis].filter(Boolean).join('. ')} />{other.map((x) => <Tile key={x.name} label={`${x.kind || 'Other'} variety mixed in`} value={x.name} note={[has(x.pct) && `about ${x.pct}%`, x.cues].filter(Boolean).join('. ')} />)}</Tiles>
        {other.length === 0 && <Text style={{ marginTop: 10 }}>No clearly different variety was seen.</Text>}
        {a.otherVarietiesNote && <Small>{a.otherVarietiesNote}</Small>}
      </Section>
      {s.grains?.length > 0 && <Grains grains={s.grains} />}
      {r && (
        <Section title="Broken grains" tag={MEASURED}>
          <Tiles min={100}>{GROUPS.map((g) => <Tile key={g.key} label={g.name} value={pct(r[`${g.key}Pct`])} note={`${g.share} of length, ${r.counts[g.key]} grains`} edge={g.colour} />)}</Tiles>
          <div style={{ marginTop: 12 }}>{GROUPS.map((g) => <Bar key={g.key} label={g.name} value={r[`${g.key}Pct`]} colour={g.colour} />)}<Bar label="Total broken (B1, B2, B3)" value={r.brokenPct} colour={T.danger} /><Bar label="Head rice (whole, head broken)" value={r.headRicePct} colour={T.teal} /></div>
          <Small>Each group is a share of a whole grain&apos;s length. Percentages are by number of grains, not weight.{has(o.tipBrokenPct) && ` Tip broken, by eye: ${o.tipBrokenPct}%.`}</Small>
        </Section>
      )}
      <Section title="Defects" tag={EYE}>
        <Bar label="Chalky" value={a.chalkyPct} colour={VIOLET} /><Bar label="Yellow" value={a.yellowPct} colour={AMBER} /><Bar label="Discoloured" value={a.discolouredPct} colour={AMBER} /><Bar label="Immature" value={a.immaturePct} colour={T.muted} /><Bar label="Damaged or insect-eaten" value={a.damagedPct} colour={ORANGE} /><Bar label="Dead grains" value={a.deadPct} colour={T.danger} /><Bar label="Foreign matter" value={a.foreignMatterPct} colour={T.danger} />
        {!paddy && <Bar label="Paddy or husk" value={a.paddyHuskPct} colour={ORANGE} />}<Bar label="Total mixed in" value={a.admixturePct} colour={T.info} />
        {a.chalkType && <Small>Chalk type: {a.chalkType}</Small>}
      </Section>
      {r && <Section title="Size of whole grains" tag={MEASURED}><Bar label="Extra long (over 7 mm)" value={r.sizes.extraLongPct} colour={T.info} /><Bar label="Long (6 to 7 mm)" value={r.sizes.longPct} colour={VIOLET} /><Bar label="Medium (5 to 6 mm)" value={r.sizes.mediumPct} colour={T.teal} /><Bar label="Short (under 5 mm)" value={r.sizes.shortPct} colour={AMBER} /></Section>}
      {(a.colour || a.colours?.length > 0) && <Section title={a.colour ? `Colour: ${a.colour}` : 'Colour'} tag={EYE}>{a.colours?.map((c) => <Bar key={c.label} label={c.label} value={c.pct} colour={T.muted} />)}{a.colourNote && <Small>{a.colourNote}</Small>}</Section>}
      {a.cannotAssess?.length > 0 && <Section title="Cannot be judged from a photo"><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{a.cannotAssess.map((x) => <Badge key={x} label={x} type="gold" />)}</div><Small>These need a laboratory or an instrument.</Small></Section>}
      {a.observations && <Section title="Observations" tag={EYE}><Text>{a.observations}</Text></Section>}
      {a.conclusion && <section style={{ background: T.soft, borderLeft: `4px solid ${T.green}`, borderRadius: T.radius, padding: 16, marginTop: 14 }}><h4 style={{ margin: '0 0 6px', fontSize: 15, fontWeight: 600, color: T.green }}>Conclusion</h4><Text>{a.conclusion}</Text></section>}
    </div>
  );
}

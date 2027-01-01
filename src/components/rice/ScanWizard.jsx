// New scan: photo and details, set the scale, review and agree, result.
import { useEffect, useRef, useState } from 'react';
import { apiCreateRiceScan, apiGetRiceScan } from '../../lib/api';
import { describeError } from '../../lib/errors';
import useRequestId from '../../lib/useRequestId';
import { MAX_FILE_MB, NO_RULER, SAMPLES, loadPhoto, markProblem, measurePhoto, photoToSend } from '../../lib/riceScan';
import { Alert, Btn, Card, FlowError, FlowProgress, LoadingState, SummaryRows } from '../ui';
import { Check, Grid, Input, Select } from '../loans/shared';
import { labelStyle } from '../ui/formStyles';
import PhotoMarker from './PhotoMarker';
import ScanResult, { ReportButton } from './ScanResult';
import T from '../../theme';

const START = { a: { x: 0.08, y: 0.2 }, b: { x: 0.08, y: 0.8 }, mm: '50', confirmed: false, area: { x: 0.2, y: 0.08, w: 0.72, h: 0.84 } };
const POLL_MS = 3000;

export default function ScanWizard({ info, onDone, onOpen }) {
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ sampleType: 'MILLED_RICE', sampleReference: '', variety: '', moisturePct: '' });
  const [photo, setPhoto] = useState(null);
  const [marks, setMarks] = useState(START);
  const [measured, setMeasured] = useState(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState(null);
  const [scan, setScan] = useState(null);
  const lock = useRef(false), heading = useRef(null), photoNo = useRef(0);
  const key = useRequestId(JSON.stringify([f, photoNo.current, measured?.grains, measured?.reason]));
  useEffect(() => { heading.current?.focus(); }, [step]);
  useEffect(() => {
    if (scan?.status !== 'PROCESSING') return undefined;
    let live = true, timer;
    const look = () => { timer = setTimeout(() => apiGetRiceScan(scan.id).then((s) => { if (!live) return; if (s.status === 'PROCESSING') look(); else { setScan(s); onDone?.(); } }).catch(() => live && look()), POLL_MS); };
    look();
    return () => { live = false; clearTimeout(timer); };
  }, [scan?.id, scan?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const say = (message) => setError({ kind: 'validation', message });
  const run = (label, work) => async () => { if (lock.current) return; lock.current = true; setBusy(label); setError(null); try { await work(); } catch (e) { setError(e.name === 'Error' && !e.status ? { kind: 'validation', message: e.message } : describeError(e)); } finally { lock.current = false; setBusy(''); } };
  const choose = (file) => file && run('Opening the photo…', async () => { const p = await loadPhoto(file); photoNo.current += 1; setPhoto({ ...p, name: file.name }); setMarks(START); setMeasured(null); setConsent(false); })();
  const change = (patch) => { setMarks((m) => ({ ...m, ...patch })); setMeasured(null); };
  const next = () => { if (!photo) return say('Choose a photo first.'); if (f.moisturePct !== '' && !(Number(f.moisturePct) >= 0 && Number(f.moisturePct) <= 40)) return say('Moisture must be between 0 and 40%.'); setError(null); return setStep(1); };
  const measure = () => { const problem = markProblem(photo, marks); if (problem) return say(problem); return run('Measuring the grains…', async () => setMeasured(await measurePhoto(photo, marks)))(); };
  const skip = (reason) => { setMeasured({ ok: false, reason, grains: [], touching: 0, cut: 0 }); setError(null); setStep(2); };
  const send = run('Sending…', async () => {
    const file = await photoToSend(photo);
    const created = await apiCreateRiceScan({ sampleType: f.sampleType, sampleReference: f.sampleReference.trim() || undefined, variety: f.variety.trim() || undefined, moisturePct: f.moisturePct === '' ? undefined : f.moisturePct, measurement: JSON.stringify(measured), consent: 'true' }, file, key());
    setScan(created); setStep(3); onDone?.();
  });
  const again = () => { setStep(0); setPhoto(null); setMeasured(null); setConsent(false); setScan(null); setMarks(START); setError(null); };
  const left = Math.max(0, info.dailyLimit - (info.usedToday || 0));
  const title = (text) => <h2 ref={heading} tabIndex={-1} style={{ margin: '0 0 12px', fontSize: 18, fontWeight: 600, color: T.green, outline: 'none' }}>{text}</h2>;
  const row = { display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16 };

  return (
    <Card>
      <FlowProgress labels={['Photo', 'Scale', 'Review', 'Result']} current={step === 3 && scan?.status !== 'PROCESSING' ? 4 : step} />
      {step === 0 && (
        <>
          {title('Your sample')}
          <ul style={{ margin: '0 0 16px', paddingLeft: 18, fontSize: 14, lineHeight: 1.7 }}><li>Spread at least 50 grains on a plain, dark surface so that none touch.</li><li>Lay a flat ruler beside them and take the photo from straight above.</li><li>A flatbed scan at 300 dpi or more gives the best result.</li></ul>
          <Grid><Select id="rs-type" label="Sample" value={f.sampleType} onChange={(v) => setF({ ...f, sampleType: v })} options={Object.entries(SAMPLES)} /><Input id="rs-ref" label="Your reference (optional)" value={f.sampleReference} onChange={(v) => setF({ ...f, sampleReference: v })} maxLength={80} /><Input id="rs-var" label="Variety, if you know it (optional)" value={f.variety} onChange={(v) => setF({ ...f, variety: v })} maxLength={80} /><Input id="rs-moist" label="Moisture from your meter, % (optional)" type="number" min="0" max="40" step="0.1" value={f.moisturePct} onChange={(v) => setF({ ...f, moisturePct: v })} /></Grid>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'end' }}>
            <div><label htmlFor="rs-file" style={labelStyle}>Photo or scan</label><input id="rs-file" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => choose(e.target.files?.[0])} style={{ fontSize: 14, maxWidth: '100%' }} /></div>
            <div><label htmlFor="rs-cam" style={labelStyle}>Or take a photo (phone)</label><input id="rs-cam" type="file" accept="image/*" capture="environment" onChange={(e) => choose(e.target.files?.[0])} style={{ fontSize: 14, maxWidth: '100%' }} /></div>
          </div>
          <p style={{ fontSize: 12, color: T.muted, margin: '6px 0 12px' }}>JPG, PNG or WebP, up to {MAX_FILE_MB} MB. You have {left} of {info.dailyLimit} scans left today.</p>
          {photo && <img src={photo.url} alt="Chosen sample" style={{ maxWidth: '100%', maxHeight: 320, borderRadius: T.radius, display: 'block', marginBottom: 12 }} />}
          <FlowError error={error} />
          <Btn onClick={next} disabled={!!busy || !left}>{busy || 'Next: set the scale'}</Btn>{!left && <p style={{ fontSize: 13, margin: '8px 0 0' }}>You have used today&apos;s scans. Try again tomorrow.</p>}
        </>
      )}
      {step === 1 && (
        <>
          {title('Set the scale')}
          <ol style={{ margin: '0 0 14px', paddingLeft: 18, fontSize: 14, lineHeight: 1.7 }}><li>Drag the two red points onto two marks of the ruler, as far apart as you can.</li><li>Enter the distance between those marks.</li><li>Drag the white corners around the grains only. Keep the ruler outside.</li></ol>
          <PhotoMarker photo={photo} marks={marks} onChange={change} />
          <div style={{ marginTop: 14, maxWidth: 340 }}><Input id="rs-mm" label="Distance between the red points (mm)" hint="10 mm is 1 cm. 1 inch is 25.4 mm." type="number" min="10" step="0.1" value={marks.mm} onChange={(v) => change({ mm: v, confirmed: false })} /></div>
          <Check checked={marks.confirmed} onChange={(v) => change({ confirmed: v })} label="The red lines, one every centimetre, sit on the centimetre marks of the ruler." />
          <FlowError error={error} />
          {measured && (measured.ok
            ? <Alert tone="success" title={`${measured.grains.length} grains measured`} style={{ marginTop: 12 }}>A whole grain is about {measured.typicalLengthMm} mm long. {measured.touching} touching and {measured.cut} cut-off grains were left out. If this does not look right, adjust the marks and measure again.</Alert>
            : <Alert tone="warn" title="The grains could not be measured" style={{ marginTop: 12 }}>{measured.reason}</Alert>)}
          <div style={row}>
            <Btn variant="ghost" onClick={() => { setError(null); setStep(0); }} disabled={!!busy}>Back</Btn>
            {measured?.ok ? <Btn onClick={() => { setError(null); setStep(2); }}>Next: review</Btn> : <Btn onClick={measure} disabled={!!busy} aria-busy={!!busy}>{busy || 'Measure the grains'}</Btn>}
            {!measured?.ok && <Btn variant="ghost" disabled={!!busy} onClick={() => skip(measured?.reason || NO_RULER)}>{measured ? 'Continue without sizes' : 'My photo has no ruler'}</Btn>}
          </div>
        </>
      )}
      {step === 2 && (
        <>
          {title('Review and send')}
          <SummaryRows rows={[{ label: 'Sample', value: SAMPLES[f.sampleType] }, { label: 'Reference', value: f.sampleReference }, { label: 'Variety', value: f.variety }, { label: 'Moisture', value: f.moisturePct && `${f.moisturePct}%` }, { label: 'Photo', value: photo.name }, { label: 'Measured', value: measured.ok ? `${measured.grains.length} grains, about ${measured.typicalLengthMm} mm long` : `No. ${measured.reason}` }]} />
          {!measured.ok && <Alert tone="warn" style={{ margin: '12px 0' }}>You will get an opinion on variety, colour and defects, but no sizes, broken grains, score or grade.</Alert>}
          <Alert tone="info" title="Where your photo goes" style={{ margin: '12px 0' }}>The photo is sent to Anthropic, an artificial intelligence company outside Pakistan, to be analysed. Your name, phone number and reference are not sent, but anything visible in the photo is. AgriConnect deletes its copy after {info.imageRetentionDays} days, or earlier if you ask. The results stay in your history.</Alert>
          <Check checked={consent} onChange={setConsent} label="I agree to this photo being sent for analysis, and I understand that the result is not a laboratory certificate." />
          <FlowError error={error} />
          <div style={row}><Btn variant="ghost" onClick={() => { setError(null); setStep(1); }} disabled={!!busy}>Back</Btn><Btn onClick={send} disabled={!consent || !!busy} aria-busy={!!busy}>{busy || 'Analyse this photo'}</Btn></div>
        </>
      )}
      {step === 3 && scan && (
        <>
          {title(scan.status === 'PROCESSING' ? 'Being analysed' : scan.status === 'FAILED' ? 'The analysis failed' : 'Result')}
          {scan.status === 'PROCESSING' && <><LoadingState label={`Analysing scan ${scan.scanNumber}…`} /><p style={{ fontSize: 14, textAlign: 'center' }}>This can take a minute or two. You can leave this page: we will notify you, and the result will be under My scans.</p></>}
          {scan.status === 'FAILED' && <Alert tone="danger" title={scan.scanNumber}>{scan.failureReason}</Alert>}
          {scan.status === 'COMPLETED' && <ScanResult scan={scan} />}
          {scan.status !== 'PROCESSING' && <div style={row}><Btn onClick={again}>New scan</Btn>{scan.status === 'COMPLETED' && <><ReportButton scan={scan} /><Btn variant="ghost" onClick={() => onOpen(scan.id)}>Show it on a listing or auction</Btn></>}</div>}
        </>
      )}
    </Card>
  );
}

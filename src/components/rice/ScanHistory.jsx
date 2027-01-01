// The person's own scans: open, compare, share on a listing or auction, download, delete the photo.
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiCompareRiceScans, apiDeleteRiceScanImage, apiGetRiceScan, apiLinkRiceScan, apiMyRiceScans, apiRiceLinkOptions, apiRiceScanImage, apiUnlinkRiceScan } from '../../lib/api';
import { describeError } from '../../lib/errors';
import { MAX_COMPARE, SAMPLES } from '../../lib/riceScan';
import { day, moment } from '../../lib/loans';
import { Alert, Btn, ConfirmDialog, DataTable, EmptyState, ErrorState, LoadingState, Modal } from '../ui';
import { Check, Heading, Select, openSigned } from '../loans/shared';
import ScanResult, { Indicative, ReportButton, ScanStatus } from './ScanResult';
import T from '../../theme';

function CompareModal({ ids, onClose }) {
  const [c, setC] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => { setError(''); apiCompareRiceScans(ids).then(setC).catch((e) => setError(describeError(e).message)); }, [ids]);
  useEffect(() => { load(); }, [load]);
  const save = (format) => openSigned(() => apiCompareRiceScans(ids, format));
  return (
    <Modal title="Compare scans" onClose={onClose} width={960}>
      <Indicative style={{ marginBottom: 12 }} />
      {error && <ErrorState message={error} onRetry={load} />}
      {!c && !error && <LoadingState label="Comparing…" />}
      {c && (
        <>
          <DataTable ariaLabel="Scan comparison" rowKey={(r) => r.label} rows={c.rows} columns={[{ key: 'x', header: 'Result', render: (r) => <strong>{r.label}</strong> }, ...c.scans.map((s, i) => ({ key: s.id, header: s.reference ? `${s.scanNumber} (${s.reference})` : s.scanNumber,
            render: (r) => (r.values[i] === null ? 'Not available' : r.best.includes(i) ? <strong style={{ color: T.tealText }}>{r.values[i]} (best)</strong> : r.values[i]) }))]} />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}><Btn variant="ghost" onClick={() => save('pdf')}>Download comparison PDF</Btn><Btn variant="ghost" onClick={() => save('xlsx')}>Download comparison Excel</Btn></div>
        </>
      )}
    </Modal>
  );
}

export function ScanModal({ id, onClose, onChanged }) {
  const navigate = useNavigate();
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  const [options, setOptions] = useState(null);
  const [target, setTarget] = useState('');
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(false);
  const load = useCallback(() => { setError(''); apiGetRiceScan(id).then(setS).catch((e) => setError(describeError(e).message)); }, [id]);
  useEffect(() => { load(); apiRiceLinkOptions().then(setOptions).catch(() => setOptions({ products: [], auctions: [] })); }, [load]);
  const act = async (work) => { setBusy(true); setError(''); try { setS(await work()); onChanged?.(); } catch (e) { setError(describeError(e).message); } finally { setBusy(false); } };
  const shown = new Set((s?.links || []).map((l) => l.targetId));
  const choices = [...(options?.products || []).map((p) => [`productId:${p.id}`, `Listing: ${p.name}`, p.id]), ...(options?.auctions || []).map((a) => [`auctionId:${a.id}`, `Auction: ${a.name}`, a.id])].filter((c) => !shown.has(c[2]));
  return (
    <Modal title={s ? `Scan ${s.scanNumber}` : 'Scan'} onClose={onClose} width={820}>
      {error && (s ? <Alert tone="danger" style={{ marginBottom: 12 }}>{error}</Alert> : <ErrorState message={error} onRetry={load} />)}
      {!s && !error && <LoadingState label="Loading scan…" />}
      {s?.status === 'PROCESSING' && <Alert tone="info">This photo is still being analysed. We will notify you.</Alert>}
      {s?.status === 'FAILED' && <Alert tone="danger" title="The analysis failed">{s.failureReason}</Alert>}
      {s?.status === 'COMPLETED' && (
        <>
          <ScanResult scan={s} />
          <Heading>Show it to buyers</Heading>
          <p style={{ fontSize: 13, margin: '0 0 10px' }}>Approved users can then read the results on that page. They never see your photo or reference.</p>
          {s.links.map((l) => <div key={l.id} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', fontSize: 14, padding: '8px 0', borderBottom: `1px solid ${T.border}` }}><span style={{ flex: '1 1 200px' }}>{l.kind === 'LISTING' ? 'Listing' : 'Auction'}: <strong>{l.name}</strong></span><Btn size="sm" variant="ghost" disabled={busy} onClick={() => act(() => apiUnlinkRiceScan(l.id))} aria-label={`Stop showing on ${l.name}`}>Stop showing</Btn></div>)}
          {choices.length > 0
            ? <div style={{ display: 'flex', gap: 10, alignItems: 'end', flexWrap: 'wrap', marginTop: 10 }}><div style={{ flex: '1 1 240px' }}><Select id="rs-target" label="Your rice listing or auction" value={target} onChange={setTarget} options={[['', 'Choose'], ...choices.map((c) => [c[0], c[1]])]} /></div><Btn style={{ marginBottom: 12 }} disabled={!target || busy} onClick={() => { const [k, v] = target.split(':'); act(async () => { const x = await apiLinkRiceScan(id, { [k]: v }); setTarget(''); return x; }); }}>Show it there</Btn></div>
            : options && <p style={{ fontSize: 13, color: T.muted, margin: '10px 0 0' }}>{s.links.length ? 'It is shown on all your open rice listings and auctions.' : 'You have no open rice listing or seller auction yet.'}</p>}
          <Heading>Need certified quality?</Heading>
          <p style={{ fontSize: 13, margin: '0 0 10px' }}>Only an approved laboratory can certify rice. Auctions always need a laboratory certificate.</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><Btn variant="secondary" onClick={() => navigate('/testing')}>Request a laboratory test</Btn><ReportButton scan={s} /></div>
        </>
      )}
      {s && s.status !== 'PROCESSING' && (
        <>
          <Heading>Your photo</Heading>
          {s.hasImage
            ? <><p style={{ fontSize: 13, margin: '0 0 10px' }}>Deleted automatically on {day(s.imageExpiresAt)}. The results stay.</p><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><Btn size="sm" variant="ghost" onClick={() => openSigned(() => apiRiceScanImage(id))}>View photo</Btn><Btn size="sm" variant="ghost" onClick={() => setRemoving(true)}>Delete photo now</Btn></div></>
            : <p style={{ fontSize: 13, margin: 0 }}>The photo has been deleted{s.imageDeletedAt ? ` (${day(s.imageDeletedAt)})` : ''}.</p>}
        </>
      )}
      {removing && <ConfirmDialog title="Delete photo" danger confirmLabel="Delete photo" consequences={['The photo is deleted from AgriConnect and cannot be brought back.', 'The results and report stay in your history.']} onClose={() => setRemoving(false)} onConfirm={async () => { setS(await apiDeleteRiceScanImage(id)); onChanged?.(); }} />}
    </Modal>
  );
}

export default function ScanHistory({ refresh, openId, onOpen, onClose, onNew }) {
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ loading: true });
  const [picked, setPicked] = useState([]);
  const [comparing, setComparing] = useState(null); // the ids being compared
  const load = useCallback(() => apiMyRiceScans(page).then((r) => setState({ rows: r.data || [], meta: r.meta || {} })).catch((e) => setState({ error: describeError(e).message })), [page]);
  useEffect(() => { load(); }, [load, refresh]);
  const has = (s) => picked.some((p) => p.scan.id === s.id);
  return (
    <>
      {state.loading && <LoadingState label="Loading your scans…" />}
      {state.error && <ErrorState message={state.error} onRetry={load} />}
      {state.rows?.length === 0 && <><EmptyState icon="microscope" title="No scans yet" subtitle="Your analysed photos will appear here." />{onNew && <div style={{ textAlign: 'center' }}><Btn onClick={onNew}>New scan</Btn></div>}</>}
      {state.rows?.length > 0 && (
        <>
          <Indicative style={{ marginBottom: 14 }} />
          {picked.length > 1 && <Btn variant="secondary" style={{ marginBottom: 12 }} onClick={() => setComparing(picked.map((p) => p.scan.id))}>Compare {picked.length} scans</Btn>}
          <DataTable ariaLabel="My rice scans" rows={state.rows} columns={[
            { key: 'n', header: 'Scan', render: (s) => <span><strong>{s.scanNumber}</strong><br /><span style={{ fontSize: 12, color: T.muted }}>{moment(s.createdAt)}</span></span> }, { key: 'k', header: 'Sample', render: (s) => <span>{SAMPLES[s.sampleType]}{(s.sampleReference || s.variety) && <><br /><span style={{ fontSize: 12, color: T.muted }}>{[s.sampleReference, s.variety].filter(Boolean).join(', ')}</span></>}</span> },
            { key: 'r', header: 'Indicative result', render: (s) => (s.status !== 'COMPLETED' ? <ScanStatus value={s.status} /> : s.score == null ? 'No score' : `${s.score}, ${s.grade}`) }, { key: 'l', header: 'Shown on', render: (s) => s.links.map((l) => l.name).join(', ') || 'Nowhere' },
            { key: 'c', header: 'Compare', render: (s) => (s.status === 'COMPLETED' ? <Check checked={has(s)} label={`Compare ${s.scanNumber}`} onChange={(on) => setPicked((p) => (on ? [...p, { scan: s }].slice(-MAX_COMPARE) : p.filter((x) => x.scan.id !== s.id)))} /> : null) },
            { key: 'go', header: 'Actions', hideHeader: true, render: (s) => <Btn size="sm" variant="ghost" onClick={() => onOpen(s.id)} aria-label={`Open scan ${s.scanNumber}`}>Open</Btn> },
          ]} />
          {state.meta.totalPages > 1 && <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 12, fontSize: 13 }}><Btn size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Btn>Page {page} of {state.meta.totalPages}<Btn size="sm" variant="ghost" disabled={page >= state.meta.totalPages} onClick={() => setPage(page + 1)}>Next</Btn></div>}
        </>
      )}
      {comparing && <CompareModal ids={comparing} onClose={() => setComparing(null)} />}
      {openId && <ScanModal id={openId} onClose={onClose} onChanged={load} />}
    </>
  );
}

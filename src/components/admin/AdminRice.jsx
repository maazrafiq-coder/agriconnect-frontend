// Administrator view of the e-Rice Analyzer: switch, limits and use. There is no way to open a user's photo here.
import { useCallback, useEffect, useState } from 'react';
import { apiAdminRiceConfig, apiAdminRiceOverview, apiAdminSaveRiceConfig } from '../../lib/api';
import { describeError } from '../../lib/errors';
import { notify } from '../../lib/notify';
import { SAMPLES } from '../../lib/riceScan';
import { moment } from '../../lib/loans';
import { Alert, Btn, Card, ConfirmDialog, DataTable, EmptyState, ErrorState, LoadingState, PanelTitle, StatCard } from '../ui';
import { Grid, Input } from '../loans/shared';
import { ScanStatus } from '../rice/ScanResult';

export default function AdminRice() {
  const [s, setS] = useState(null);
  const [f, setF] = useState({});
  const [error, setError] = useState('');
  const [toggle, setToggle] = useState(null);
  const [saving, setSaving] = useState(false);
  const load = useCallback(() => Promise.all([apiAdminRiceConfig(), apiAdminRiceOverview()]).then(([c, o]) => { setS({ ...c, o }); setF(c.config); setError(''); }).catch((e) => setError(describeError(e).message)), []);
  useEffect(() => { load(); }, [load]);
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!s) return <LoadingState label="Loading the Rice Analyzer…" />;
  const { config: c, o } = s, limit = Number(f.dailyLimit), days = Number(f.imageRetentionDays);
  const problem = !(Number.isInteger(limit) && limit >= 1 && limit <= 200) ? 'The daily limit must be a whole number from 1 to 200.' : !(Number.isInteger(days) && days >= 1 && days <= 730) ? 'Photos can be kept from 1 to 730 days.' : null;
  const save = async () => { setSaving(true); try { await apiAdminSaveRiceConfig({ dailyLimit: limit, imageRetentionDays: days }); await load(); notify('Settings saved.', 'success'); } catch (e) { notify(describeError(e).message); } finally { setSaving(false); } };
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(190px,100%),1fr))', gap: 12 }}>
        <StatCard label="Scans, last 30 days" value={o.last30Days.completed} icon="microscope" /><StatCard label="Failed, last 30 days" value={o.last30Days.failed} icon="error" /><StatCard label="People, last 30 days" value={o.last30Days.users} icon="users" /><StatCard label="Photos stored" value={o.photosStored} icon="image" />
      </div>
      {o.photosOverdue > 0 && <Alert tone="danger" title="Photos not deleted on time">{o.photosOverdue} photos should have been deleted by now. The system keeps trying; ask your developer to check the file storage.</Alert>}
      <Card>
        <PanelTitle>Service</PanelTitle>
        <p style={{ fontSize: 13, margin: '0 0 12px' }}>{c.enabled ? 'ON: approved users can scan rice. AgriConnect pays Anthropic for every scan.' : 'OFF: nobody can start a scan. Earlier results stay available.'} Model: {s.model}.</p>
        {!s.keySet && <Alert tone="warn" title="No Anthropic key" style={{ marginBottom: 12 }}>Add ANTHROPIC_API_KEY to the server settings first. Until then nobody can scan.</Alert>}
        <Btn variant={c.enabled ? 'ghost' : 'primary'} disabled={!c.enabled && !s.keySet} onClick={() => setToggle(!c.enabled)}>{c.enabled ? 'Turn off the Rice Analyzer' : 'Turn on the Rice Analyzer'}</Btn>
        <p style={{ fontSize: 12, margin: '12px 0 0' }}>Used in the last 30 days: {o.last30Days.inputTokens.toLocaleString()} tokens in, {o.last30Days.outputTokens.toLocaleString()} tokens out. The Anthropic Console shows the exact cost.</p>
      </Card>
      <Card>
        <PanelTitle>Limits</PanelTitle>
        <Grid><Input id="ar-limit" label="Scans for each user per day" type="number" min="1" max="200" value={f.dailyLimit} onChange={(v) => setF({ ...f, dailyLimit: v })} /><Input id="ar-days" label="Days to keep a photo" hint="Applies to new scans. Users were told the date when they agreed." type="number" min="1" max="730" value={f.imageRetentionDays} onChange={(v) => setF({ ...f, imageRetentionDays: v })} /></Grid>
        {problem && <Alert tone="warn" style={{ marginBottom: 10 }}>{problem}</Alert>}
        <Btn disabled={!!problem || saving} aria-busy={saving} onClick={save}>Save limits</Btn>
      </Card>
      <Card>
        <PanelTitle>Latest scans</PanelTitle>
        {o.recent.length === 0 ? <EmptyState icon="microscope" title="No scans yet" /> : <DataTable ariaLabel="Latest scans" rows={o.recent} columns={[{ key: 'n', header: 'Scan', render: (r) => r.scanNumber }, { key: 't', header: 'Sample', render: (r) => SAMPLES[r.sampleType] }, { key: 'a', header: 'When', render: (r) => moment(r.createdAt) }, { key: 's', header: 'Status', render: (r) => <span><ScanStatus value={r.status} />{r.failureReason && <span style={{ display: 'block', fontSize: 12 }}>{r.failureReason}</span>}</span> }]} />}
      </Card>
      {toggle !== null && <ConfirmDialog title={toggle ? 'Turn on the Rice Analyzer' : 'Turn off the Rice Analyzer'} consequences={toggle ? ['Approved users can send photos to Anthropic, outside Pakistan, after agreeing each time.', `AgriConnect pays for each scan, up to ${c.dailyLimit} a day for each user.`] : ['New scans stop.', 'Scans being analysed now still finish, and earlier results stay available.']} onClose={() => setToggle(null)} onConfirm={async () => { await apiAdminSaveRiceConfig({ enabled: toggle }); await load(); }} />}
    </div>
  );
}

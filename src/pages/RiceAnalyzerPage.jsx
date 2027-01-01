// e-Rice Analyzer: an indicative look at a rice sample from a photo. Approved users scan and keep their history here.
import { useCallback, useEffect, useState } from 'react';
import { apiMyRiceScans, apiRiceInfo } from '../lib/api';
import { describeError } from '../lib/errors';
import { useAuth } from '../context/AuthContext';
import { useApprovalGate } from '../context/ApprovalGate';
import { useDeepLink } from '../lib/deeplink';
import { Btn, Card, EmptyState, ErrorState, LoadingState, PageHeader, Tabs } from '../components/ui';
import ScanWizard from '../components/rice/ScanWizard';
import ScanHistory from '../components/rice/ScanHistory';
import { Indicative } from '../components/rice/ScanResult';

export default function RiceAnalyzerPage() {
  const { user } = useAuth();
  const gate = useApprovalGate();
  const mine = !!user && gate.approved;
  const [tab, setTab] = useState('new');
  const link = useDeepLink({ validTabs: ['new', 'history'], setTab });
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const [openId, setOpenId] = useState(null);
  const load = useCallback(() => { setError(''); return (mine ? apiMyRiceScans() : apiRiceInfo()).then((r) => setInfo({ enabled: !!r.enabled, dailyLimit: r.dailyLimit, usedToday: r.usedToday || 0, imageRetentionDays: r.imageRetentionDays })).catch((e) => setError(describeError(e).message)); }, [mine]);
  useEffect(() => { setInfo(null); load(); }, [load]);
  const { type, id } = link.params;
  useEffect(() => { if (type === 'ricescan' && id) setOpenId(id); }, [type, id]);
  const changed = () => { setVersion((n) => n + 1); load(); };
  return (
    <div style={{ maxWidth: 1000, margin: '0 auto', padding: '28px 20px 56px' }}>
      <PageHeader icon="microscope" title="e-Rice Analyzer" description="Check grain size, broken grains and visible defects from a photo." />
      {mine && <Tabs active={tab} onChange={setTab} tabs={[['new', 'New scan'], ['history', 'My scans']]} />}
      <div style={{ marginTop: 16 }}>
        {!info && !error && <LoadingState label="Loading…" />}
        {error && <ErrorState message={error} onRetry={load} />}
        {info && mine && tab === 'history' && <ScanHistory refresh={version} openId={openId} onOpen={setOpenId} onClose={() => { setOpenId(null); if (id) link.dismiss(); }} onNew={info.enabled ? () => setTab('new') : undefined} />}
        {info && (!mine || tab === 'new') && !info.enabled && <EmptyState icon="microscope" title="The Rice Analyzer is not open yet" subtitle={mine ? 'Your earlier scans are under My scans.' : 'Please check again later.'} />}
        {info?.enabled && mine && tab === 'new' && <ScanWizard info={info} onDone={changed} onOpen={(scan) => { setOpenId(scan); setTab('history'); }} />}
        {info?.enabled && !mine && (
          <Card>
            <h2 style={{ margin: '0 0 8px', fontSize: 18 }}>How it works</h2>
            <ol style={{ margin: '0 0 16px', paddingLeft: 18, fontSize: 14, lineHeight: 1.8 }}><li>Photograph or scan your rice beside a ruler.</li><li>Mark the ruler and the grains on the photo.</li><li>Get the grain length, width and broken percentage, and an opinion on variety and visible defects.</li><li>Keep the report, or show it on your listing or auction.</li></ol>
            <Indicative style={{ marginBottom: 16 }} />
            <Btn onClick={gate(() => {}, 'scan rice')}>{user ? 'Start a scan' : 'Log in to start'}</Btn>
          </Card>
        )}
      </div>
    </div>
  );
}

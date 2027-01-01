// Scans a seller chose to show on a listing or auction. Extra information for approved users, never a certificate.
import { useEffect, useState } from 'react';
import { apiRiceScansFor } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useApprovalGate } from '../../context/ApprovalGate';
import { day } from '../../lib/loans';
import { Btn, Card, Modal, PanelTitle } from '../ui';
import ScanResult, { Indicative, ReportButton } from './ScanResult';
import T from '../../theme';

export default function RicePanel({ kind, id, style }) {
  const { user } = useAuth();
  const { approved } = useApprovalGate();
  const [scans, setScans] = useState([]);
  const [open, setOpen] = useState(null);
  useEffect(() => { let live = true; setScans([]); if (user && approved) apiRiceScansFor(kind, id).then((r) => live && setScans(Array.isArray(r) ? r : [])).catch(() => {}); return () => { live = false; }; }, [kind, id, user, approved]);
  if (!scans.length) return null; // extra information only: nothing to show, or not allowed to see it
  return (
    <Card style={style}>
      <PanelTitle>Rice photo analysis</PanelTitle>
      <Indicative style={{ marginBottom: 12 }} />
      {scans.map((s) => (
        <div key={s.id} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', padding: '10px 0', borderTop: `1px solid ${T.border}`, fontSize: 14 }}>
          <span style={{ flex: '1 1 220px' }}><strong>{s.results ? `${s.results.avgLengthMm} mm average length, ${s.results.brokenPct}% broken` : 'Grains not measured'}</strong><br /><span style={{ fontSize: 12, color: T.muted }}>{s.scanNumber}, {day(s.createdAt)}, provided by the seller</span></span>
          <Btn size="sm" variant="ghost" onClick={() => setOpen(s)} aria-label={`View scan ${s.scanNumber}`}>View</Btn><ReportButton scan={s} size="sm" />
        </div>
      ))}
      {open && <Modal title={`Scan ${open.scanNumber}`} onClose={() => setOpen(null)} width={820}><ScanResult scan={open} /></Modal>}
    </Card>
  );
}

import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Btn, Stars, LoadingState, ErrorState, EmptyState, InfoRow } from '../components/ui';
import { apiGetAgencyProfile, apiGetTransporterProfile } from '../lib/api';
import { adaptAgency, adaptTransporter } from '../lib/adapters';
import { MapLink } from '../components/ui/LocationPicker';
import T from '../theme';
import Icon from '../components/ui/Icon';

const list = (a) => (a?.length ? a.join(', ') : 'Not listed');
const KINDS = {
  lab: {
    noun: 'laboratory', icon: 'lab', load: (id) => apiGetAgencyProfile(id).then(adaptAgency), directory: '/testing', cta: 'All laboratories',
    place: (p) => [p.city, p.province].filter(Boolean).join(', '),
    rows: (p) => [['Services', list(p.services)], ['Accreditations', list(p.accred)], ['Areas covered', list(p._raw.coverageAreas)], ['Usual turnaround', p.turnaround], ['Basic panel from', `₨${p.price.toLocaleString()}`], ['Sample delivery address', <>{p.sampleAddress || 'Not listed'} <MapLink gps={p.gps} /></>]],
  },
  transporter: {
    noun: 'transporter', icon: 'truck', load: (id) => apiGetTransporterProfile(id).then(adaptTransporter), directory: '/transport', cta: 'All transporters',
    place: () => '',
    rows: (p) => [['Vehicle types', list(p.vehicles)], ['Capacity', p.capacity], ['Provinces covered', list(p.provinces)], ['Indicative rate', p.price], ['GPS tracking', p.gps ? 'Available' : 'Not available'], ['Insurance', p.insurance ? 'Covered' : 'Not covered']],
  },
};

// Public page of a laboratory (/lab/:id) or a transporter (/transporter/:id); :id is the account id.
export default function ProviderProfilePage({ kind }) {
  const k = KINDS[kind];
  const { id } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setState({ status: 'loading' });
    KINDS[kind].load(id)
      .then(p => live && setState({ status: 'ready', p }))
      .catch(e => live && setState({ status: e?.status === 404 ? 'missing' : 'error' }));
    return () => { live = false; };
  }, [kind, id, attempt]);

  const { status, p } = state;
  return (
    <div style={{ maxWidth: 760, margin: '0 auto', padding: '28px 20px' }}>
      {status === 'loading' && <LoadingState label={`Loading ${k.noun} profile…`} />}
      {status === 'error' && <ErrorState message={`Could not load this ${k.noun}.`} onRetry={() => setAttempt(a => a + 1)} />}
      {status === 'missing' && <EmptyState icon={k.icon} title="Profile not available" subtitle={`This ${k.noun} does not have a public profile at the moment.`} />}
      {status === 'ready' && (
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginBottom: 16 }}>
            <div aria-hidden="true" style={{ width: 56, height: 56, borderRadius: 12, background: T.soft, color: T.mid, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, flexShrink: 0 }}><Icon name={k.icon} /></div>
            <div style={{ flex: 1, minWidth: 180 }}>
              <h1 style={{ margin: 0, fontSize: 22, color: T.text, overflowWrap: 'anywhere' }}>{p.name}</h1>
              {k.place(p) && <div style={{ fontSize: 13, color: T.muted }}><Icon name="pin" /> {k.place(p)}</div>}
              {p.reviews > 0 ? <span><Stars rating={p.rating} /><span style={{ fontSize: 12, color: T.muted }}> ({p.reviews})</span></span> : <span style={{ fontSize: 12, color: T.muted }}>No reviews yet</span>}
              {p.isVerified && <div style={{ fontSize: 12, color: T.tealText, fontWeight: 600, marginTop: 4 }}><Icon name="check" /> Platform Verified</div>}
            </div>
          </div>
          {k.rows(p).map(([label, value]) => <InfoRow key={label} label={label} value={value} />)}
          <div style={{ fontSize: 12, color: T.muted, marginTop: 12 }}>On AgriConnect since {new Date(p._raw.createdAt).toLocaleDateString('en-PK', { month: 'short', year: 'numeric' })}</div>
        </Card>
      )}
      {status !== 'loading' && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16 }}>
          <Btn variant="secondary" onClick={() => navigate(-1)}>Back</Btn>
          <Btn variant="ghost" onClick={() => navigate(k.directory)}>{k.cta}</Btn>
        </div>
      )}
    </div>
  );
}

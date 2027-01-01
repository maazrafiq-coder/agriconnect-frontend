import LabServicesPanel from '../components/testing/LabServicesPanel';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDeepLink } from '../lib/deeplink';
import LabCertificatesTab from '../components/auctions/LabCertificatesTab';
import DeepLinkNotice from '../components/DeepLinkNotice';
import {
  apiGetMyAgency, apiGetMyTestingRequests, apiGetTestingReportFile, apiRegisterAgency, apiUpdateMyAgency, apiSubmitTestingReport, apiUploadTestingReportFile,
  apiGetMyProviderClarifications, apiRespondToClarification, apiGetMyTransportRequests,
} from '../lib/api';
import { Card, Btn, Badge, LoadingState, EmptyState, ErrorState, InfoRow, PortalLayout, PanelTitle, StatCard, ActionRequired, DataTable } from '../components/ui';
import LabQuoteModal from '../components/testing/LabQuoteModal';
import LabResultsModal from '../components/testing/LabResultsModal';
import TestRequestTimeline from '../components/testing/TestRequestTimeline';
import LabStatusNoteModal from '../components/testing/LabStatusNoteModal';
import LabDeclineModal from '../components/testing/LabDeclineModal';
import QuoteHistory from '../components/testing/QuoteHistory';
import { latestQuote } from '../components/testing/quoteFormat';
import SampleArrangement from '../components/testing/SampleArrangement';
import LabSampleMethod, { needsSampleMethod } from '../components/testing/LabSampleMethod';
import LabInvoicePanel from '../components/invoices/LabInvoicePanel';
import LocationPicker from '../components/ui/LocationPicker';
import SampleTransport from '../components/testing/SampleTransport';
import TransportRequestCard from '../components/TransportRequestCard';
import { adaptTransportRequests } from '../lib/adapters';
import TestReportModal from '../components/testing/TestReportModal';
import CorrectReportModal from '../components/testing/CorrectReportModal';
import { ResultsTable } from '../components/testing/BuyerResults';
import { AttachmentLink } from '../components/ui/AttachmentPreview';
import RequestFlowModal, { SummaryRows } from '../components/ui/RequestFlowModal';
import MediaManagerModal from '../components/MediaManager';
import ClarificationThread from '../components/ClarificationThread';
import T from '../theme';
import { inputStyle, labelStyle } from '../components/ui/formStyles';

import Icon from '../components/ui/Icon';
const PROVINCES = ['Punjab', 'Sindh', 'KPK', 'Balochistan'];
const SERVICES = [
  'Moisture', 'Grain Size', 'Broken %', 'Whiteness Index', 'Milling Yield',
  'Purity Analysis', 'Full Panel', 'Export Certification', 'Contaminant Screen',
  'Heavy Metals', 'Aflatoxin',
];
const STATUS_FLOW = ['REQUESTED', 'ASSIGNED', 'SAMPLE_COLLECTED', 'IN_PROGRESS', 'COMPLETED'];
const STATUS_BADGE = {
  REQUESTED: 'gold', ASSIGNED: 'blue', SAMPLE_COLLECTED: 'blue',
  IN_PROGRESS: 'blue', COMPLETED: 'green', CANCELLED: 'red',
  QUOTED: 'blue', QUOTE_REJECTED: 'red', QUOTE_EXPIRED: 'gray', LAB_REJECTED: 'red',
};
// Requests that came through the seller step are quoted, not assigned by hand (legacy ones keep the old flow).
const isQuoteFlow = (r) => Array.isArray(r.requestedMetrics); // product-page and direct requests are both quoted
const resultsDone = (r) => (r.requestedMetrics || []).every(m => (r.results || []).some(x => x.metricId === m.id && String(x.value ?? '').trim() !== ''));
const NEEDS_QUOTE = ['REQUESTED', 'QUOTE_REJECTED', 'QUOTE_EXPIRED'];
const statusLabel = (s) => (s || '').replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());

// ─── REGISTER FORM ───────────────────────────────────────────────────────────
function RegisterAgencyForm({ onRegistered, initial, onCancel }) {
  const editing = !!initial;
  const [form, setForm] = useState(initial ? {
    name: initial.name || '', city: initial.city || '', province: initial.province || 'Punjab', services: initial.services || [],
    basePrice: initial.basePrice ?? '', turnaroundHours: String(initial.turnaroundHours ?? '48'),
    accreditations: (initial.accreditations || []).join(', '), coverageAreas: (initial.coverageAreas || []).join(', '), sampleAddress: initial.sampleAddress || '', gpsCoordinates: initial.gpsCoordinates || '',
  } : {
    name: '', city: '', province: 'Punjab', services: [],
    basePrice: '', turnaroundHours: '48', accreditations: '', coverageAreas: '', sampleAddress: '', gpsCoordinates: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const toggleService = (s) => {
    setForm(f => ({
      ...f,
      services: f.services.includes(s) ? f.services.filter(x => x !== s) : [...f.services, s],
    }));
  };

  const goNext = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.name || !form.city) return setError('Name and city are required.');
    if (!form.services.length) return setError('Select at least one testing service you offer.');
    if (!form.basePrice) return setError('Base price is required.');
    if (editing) return submit();   // changes to an existing listing save directly
    setReviewing(true);
  };

  const submit = async () => {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      const save = editing ? apiUpdateMyAgency : apiRegisterAgency;
      await save({
        name: form.name, city: form.city, province: form.province, services: form.services,
        basePrice: Number(form.basePrice), turnaroundHours: Number(form.turnaroundHours),
        accreditations: form.accreditations.split(',').map(s => s.trim()).filter(Boolean),
        coverageAreas: form.coverageAreas.split(',').map(s => s.trim()).filter(Boolean),
        sampleAddress: form.sampleAddress.trim(),
        gpsCoordinates: form.gpsCoordinates,
      });
      if (editing) onRegistered(); else setDone(true);
    } catch (err) {
      setError(err.message || 'Could not register your lab.');
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <Card style={{ maxWidth: 560, margin: '0 auto', textAlign: 'center' }}>
        <div aria-hidden="true" style={{ fontSize: 48, marginBottom: 10 }}><Icon name="lab" /></div>
        <h3 role="status" style={{ margin: '0 0 8px', color: T.green }}>Lab submitted</h3>
        <p style={{ fontSize: 13, color: T.muted, lineHeight: 1.6, margin: '0 0 8px' }}>{form.name} is awaiting verification by AgriConnect. It is not bookable until it is verified; you will be notified of the outcome.</p>
        <Btn variant="primary" onClick={() => onRegistered()}>Done</Btn>
      </Card>
    );
  }

  if (reviewing) {
    return (
      <Card style={{ maxWidth: 560, margin: '0 auto' }}>
        <h3 style={{ margin: '0 0 4px', fontSize: 16, fontWeight: 600, color: T.green }}>Review your lab</h3>
        <p style={{ margin: '0 0 14px', fontSize: 13, color: T.muted }}>Submitting sends this listing to AgriConnect for verification before it can receive bookings.</p>
        <div style={{ background: T.surface, borderRadius: 10, padding: '4px 14px', marginBottom: 14 }}>
          <InfoRow label="Name" value={form.name} />
          <InfoRow label="Location" value={`${form.city}, ${form.province}`} />
          <InfoRow label="Services" value={form.services.join(', ')} />
          <InfoRow label="Base price" value={`₨${Number(form.basePrice).toLocaleString()}`} />
          <InfoRow label="Turnaround" value={`${form.turnaroundHours} hours`} />
          <InfoRow label="Accreditations" value={form.accreditations || 'None listed'} />
          <InfoRow label="Sample delivery address" value={form.sampleAddress || 'Not specified'} />
          <InfoRow label="Map location" value={form.gpsCoordinates || 'Not set'} />
          <InfoRow label="Coverage areas" value={form.coverageAreas || 'Not specified'} />
        </div>
        {error && <p role="alert" style={{ color: T.danger, fontSize: 12, marginBottom: 12 }}>{error}</p>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 8 }}>
          <Btn variant="ghost" onClick={() => { setError(''); setReviewing(false); }} disabled={busy}>Back</Btn>
          <Btn variant="primary" onClick={submit} disabled={busy}>{busy ? 'Submitting…' : 'Submit for verification'}</Btn>
        </div>
      </Card>
    );
  }

  return (
    <Card style={{ maxWidth: 560, margin: '0 auto' }}>
      <h3 style={{ margin: '0 0 4px', fontSize: 16, fontWeight: 600, color: T.green }}>List Your Testing Lab</h3>
      <p style={{ margin: '0 0 20px', fontSize: 13, color: T.muted }}>
        Set up your lab's listing once — buyers and sellers will be able to book tests with you from the marketplace.
      </p>
      <form onSubmit={goNext}>
        <div style={{ marginBottom: 12 }}>
          <label htmlFor="testingagencydashboard-f1" style={labelStyle}>Lab / agency name</label>
          <input id="testingagencydashboard-f1" style={inputStyle} value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Punjab Food Authority Lab" />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 10, marginBottom: 12 }}>
          <div>
            <label htmlFor="testingagencydashboard-f2" style={labelStyle}>City</label>
            <input id="testingagencydashboard-f2" style={inputStyle} value={form.city} onChange={e => set('city', e.target.value)} placeholder="e.g. Lahore" />
          </div>
          <div>
            <label htmlFor="testingagencydashboard-f3" style={labelStyle}>Province</label>
            <select id="testingagencydashboard-f3" style={inputStyle} value={form.province} onChange={e => set('province', e.target.value)}>
              {PROVINCES.map(p => <option key={p}>{p}</option>)}
            </select>
          </div>
        </div>
        <div style={{ marginBottom: 12 }}>
          <div style={labelStyle}>Services offered</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {SERVICES.map(s => (
              <button type="button" key={s} onClick={() => toggleService(s)}
                style={{
                  padding: '5px 12px', borderRadius: 16, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                  border: `1px solid ${form.services.includes(s) ? T.mid : T.border}`,
                  background: form.services.includes(s) ? '#F1F6F2' : '#fff',
                  color: form.services.includes(s) ? T.mid : T.muted,
                }}>
                {s}
              </button>
            ))}
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 10, marginBottom: 12 }}>
          <div>
            <label htmlFor="testingagencydashboard-f4" style={labelStyle}>Base price (₨)</label>
            <input id="testingagencydashboard-f4" type="number" min="0" style={inputStyle} value={form.basePrice} onChange={e => set('basePrice', e.target.value)} />
          </div>
          <div>
            <label htmlFor="testingagencydashboard-f5" style={labelStyle}>Turnaround (hours)</label>
            <input id="testingagencydashboard-f5" type="number" min="1" style={inputStyle} value={form.turnaroundHours} onChange={e => set('turnaroundHours', e.target.value)} />
          </div>
        </div>
        <div style={{ marginBottom: 12 }}>
          <label htmlFor="testingagencydashboard-f6" style={labelStyle}>Accreditations (comma-separated, optional)</label>
          <input id="testingagencydashboard-f6" style={inputStyle} value={form.accreditations} onChange={e => set('accreditations', e.target.value)} placeholder="ISO 17025, PNAC Accredited" />
        </div>
        <div style={{ marginBottom: 12 }}>
          <label htmlFor="testingagencydashboard-address" style={labelStyle}>Address where samples are delivered (optional, shown on your public listing)</label>
          <input id="testingagencydashboard-address" maxLength={300} style={inputStyle} value={form.sampleAddress} onChange={e => set('sampleAddress', e.target.value)} placeholder="e.g. 12 Industrial Estate, Lahore" />
        </div>
        <div style={{ marginBottom: 12 }}>
          <LocationPicker id="testingagencydashboard-map" value={form.gpsCoordinates} onChange={v => set('gpsCoordinates', v)} hint="Shown on your public listing so requesters and transporters can find you." />
        </div>
        <div style={{ marginBottom: 18 }}>
          <label htmlFor="testingagencydashboard-f7" style={labelStyle}>Coverage areas (comma-separated, optional)</label>
          <input id="testingagencydashboard-f7" style={inputStyle} value={form.coverageAreas} onChange={e => set('coverageAreas', e.target.value)} placeholder="Lahore, Sheikhupura, Gujranwala" />
        </div>
        {error && <p style={{ color: T.danger, fontSize: 12, marginBottom: 12 }}>{error}</p>}
        <Btn type="submit" variant="primary" disabled={busy} style={{ width: '100%' }}>{busy ? 'Saving…' : editing ? 'Save Changes' : 'Review'}</Btn>
        {editing && <Btn type="button" variant="ghost" onClick={onCancel} style={{ width: '100%', marginTop: 8 }}>Cancel</Btn>}
      </form>
    </Card>
  );
}

// ─── SUBMIT REPORT MODAL ─────────────────────────────────────────────────────
function SubmitReportModal({ request, onClose, onSubmitted }) {
  const [file, setFile] = useState(null);
  const [reportUrl, setReportUrl] = useState('');
  const [notes, setNotes] = useState('');
  const alreadyUploaded = !!request.reportFileKey;
  const requester = request.requester?.profile?.fullName || 'the requester';
  const services = request.servicesRequested?.join(', ');
  const attached = () => apiGetTestingReportFile(request.id);
  const fileLink = file ? <AttachmentLink file={file} /> : alreadyUploaded ? <AttachmentLink fileName={request.reportFileName || 'report'} load={attached} /> : null;

  const form = (
    <div>
      <p style={{ fontSize: 13, color: T.muted, marginBottom: 16 }}>{services} for {requester}</p>
      <div style={{ marginBottom: 12 }}>
        <label htmlFor="testingagencydashboard-f8" style={labelStyle}>Report file (PDF, JPG or PNG, max 10 MB)</label>
        <input id="testingagencydashboard-f8" type="file" accept="application/pdf,image/jpeg,image/png" onChange={e => setFile(e.target.files?.[0] || null)} style={{ fontSize: 12 }} />
        {alreadyUploaded && !file && <p style={{ fontSize: 12, color: T.tealText, marginTop: 4 }}><Icon name="check" /> A file ({request.reportFileName || 'report'}) is already attached. Choose another to replace it.</p>}
        {fileLink && <div style={{ marginTop: 6 }}>{fileLink}</div>}
      </div>
      <div style={{ marginBottom: 12 }}>
        <label htmlFor="testingagencydashboard-f9" style={labelStyle}>Or a link to the report (optional)</label>
        <input id="testingagencydashboard-f9" style={inputStyle} value={reportUrl} onChange={e => setReportUrl(e.target.value)} placeholder="https://…" />
      </div>
      <div style={{ marginBottom: 16 }}>
        <label htmlFor="testingagencydashboard-f10" style={labelStyle}>Notes / results (optional)</label>
        <textarea id="testingagencydashboard-f10" style={{ ...inputStyle, minHeight: 60, resize: 'vertical' }} value={notes} onChange={e => setNotes(e.target.value)} />
      </div>
    </div>
  );

  return (
    <RequestFlowModal
      title="Submit Test Report"
      stepLabels={['Report', 'Review', 'Submitted']}
      form={form}
      validate={() => (!isQuoteFlow(request) && !file && !alreadyUploaded && !reportUrl.trim() && !notes.trim() ? 'Attach the report file (PDF, JPG or PNG), or enter a link or result notes.' : reportUrl.trim() && !/^https?:\/\//i.test(reportUrl.trim()) ? 'The report link must start with http:// or https://' : null)}
      reviewTitle="Check the report before submitting"
      reviewNotice={`Submitting completes this test request and shares the report with ${requester}. It is a draft until then. Once submitted it cannot be edited, only corrected with a new version.`}
      review={<><SummaryRows rows={[
        { label: 'Request', value: request.requestNumber },
        { label: 'Tests', value: services },
        { label: 'Requester', value: requester },
        { label: 'Report file', value: fileLink || 'None' },
        { label: 'Report link', value: reportUrl.trim() || undefined },
        { label: 'Notes', value: notes.trim() || undefined },
      ]} />{request.results?.length > 0 && <ResultsTable rows={request.results} />}</>}
      confirmLabel="Submit & Complete"
      confirmingLabel="Submitting…"
      onSubmit={async () => {
        // The file is stored permanently; the requester gets a fresh download link each time.
        if (file) await apiUploadTestingReportFile(request.id, file);
        return apiSubmitTestingReport(request.id, {
          reportUrl: reportUrl.trim() || undefined,
          reportData: notes ? { notes } : undefined,
        });
      }}
      success={() => ({
        icon: 'document',
        title: 'Report submitted',
        reference: request.requestNumber,
        referenceLabel: 'Request',
        message: `${requester} can now see the report. The request is marked completed.`,
        status: 'Completed',
      })}
      onClose={onClose}
      onDone={() => onSubmitted()}
    />
  );
}

// ─── MAIN DASHBOARD ──────────────────────────────────────────────────────────
export default function TestingAgencyDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [data, setData] = useState(null);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [reportRequest, setReportRequest] = useState(null);
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState('requests');
  const busyId = null; // status changes now go through the note dialog, which has its own busy state
  const [clarifications, setClarifications] = useState([]);

  const loadClarifications = () => {
    apiGetMyProviderClarifications('TESTING_AGENCY_PROFILE')
      .then(d => setClarifications(Array.isArray(d) ? d : []))
      .catch(() => {});
  };

  const handleRespondToClarification = async (id, message, files, reqId) => {
    const saved = await apiRespondToClarification(id, message, files, reqId);
    loadClarifications();
    return saved;
  };

  // quiet = refresh in place; the full-page loader would close an open dialog
  const load = (quiet) => {
    if (quiet !== true) setLoading(true);
    // The summary only carries the 10 newest requests; the full list keeps every earlier request and report reachable.
    Promise.all([apiGetMyAgency(), apiGetMyTestingRequests('agency').catch(() => [])])
      .then(([d, all]) => setData(all?.length > (d.recentRequests?.length || 0) ? { ...d, recentRequests: all } : d))
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  };

  // Transport this laboratory requested (sample collection).
  const [transport, setTransport] = useState({ state: 'loading', rows: [] });
  const loadTransport = () => {
    apiGetMyTransportRequests('requester')
      .then(d => setTransport({ state: 'ready', rows: adaptTransportRequests(Array.isArray(d) ? d : []) }))
      .catch(() => setTransport({ state: 'error', rows: [] }));
  };

  useEffect(() => { load(); }, []);
  useEffect(loadTransport, []);
  useEffect(loadClarifications, []);

  const [quoteFor, setQuoteFor] = useState(null);
  const [declineFor, setDeclineFor] = useState(null);
  const [resultsFor, setResultsFor] = useState(null);
  const [viewReport, setViewReport] = useState(null);
  const [correcting, setCorrecting] = useState(null); // { request, current }
  const [show, setShow] = useState('all');
  const [noteFor, setNoteFor] = useState(null); // { request, next, label }
  // Notification links (?type=testing&id=…) open the request list and highlight the request.
  const deepLink = useDeepLink({
    validTabs: ['requests', 'certificates', 'transport', 'services', 'review'],
    setTab,
    lookup: { testing: { ready: !loading, ids: (data?.recentRequests || []).map(r => r.id) }, transport: { ready: !loading && transport.state === 'ready', ids: transport.rows.map(r => r.id) } },
  });
  const advanceStatus = async (req) => {
    const idx = STATUS_FLOW.indexOf(req.status);
    const next = STATUS_FLOW[idx + 1];
    if (!next) return;
    if (next === 'COMPLETED') { setReportRequest(req); return; }
    // Milestone 5: ask for an optional note that is stored in the status history.
    setNoteFor({ request: req, next, label: statusLabel(next) });
  };

  if (loading) {
    return <LoadingState label="Loading your lab dashboard…" />;
  }

  if (notFound || !data) {
    return (
      <div style={{ padding: '48px 20px' }}>
        <RegisterAgencyForm onRegistered={load} />
      </div>
    );
  }

  const { agency, stats, recentRequests } = data;

  if (editing) {
    return (
      <div style={{ padding: '48px 20px' }}>
        <RegisterAgencyForm initial={agency} onCancel={() => setEditing(false)} onRegistered={() => { setEditing(false); load(); }} />
      </div>
    );
  }

  const openClar = clarifications.filter(c => c.status === 'OPEN').length;
  const newCount = recentRequests.filter(r => r.status === 'REQUESTED').length;
  const quoteNeeded = (r) => isQuoteFlow(r) && NEEDS_QUOTE.includes(r.status);
  const nav = [
    { id: 'requests', label: 'Test requests', icon: 'lab', badge: newCount },
    { id: 'transport', label: 'Transport', icon: 'truck', badge: transport.rows.filter(r => r.status === 'QUOTED' && r.turn === 'REQUESTER').length },
    { id: 'certificates', label: 'Lot certificates', icon: 'document' },
    { id: 'services', label: 'Test services', icon: 'settings' },
    ...(clarifications.length > 0 ? [{ id: 'review', label: 'Listing Review', icon: 'search', badge: openClar }] : []),
  ];
  const activeTab = nav.some(n => n.id === tab) ? tab : 'requests';
  const visible = recentRequests.filter(r => show === 'all' || (show === 'completed') === (r.status === 'COMPLETED'));
  const focusRequest = (id) => { setTab('requests'); setShow('all'); setTimeout(() => document.querySelector(`[data-focus-id="${CSS.escape(String(id))}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50); };
  const attention = [
    ...recentRequests.filter(r => r.status === 'REQUESTED' || quoteNeeded(r)).map(r => ({ key: `req-${r.id}`, icon: 'lab', text: `${r.status === 'REQUESTED' ? 'New test request' : 'Quotation needed:'}${r.requestNumber ? ` ${r.requestNumber}` : ''} from ${r.requester?.profile?.fullName || 'a requester'}`, cta: 'Review', go: () => focusRequest(r.id) })),
    ...recentRequests.filter(r => ['SAMPLE_COLLECTED', 'IN_PROGRESS'].includes(r.status)).map(r => ({ key: `prog-${r.id}`, icon: 'pending', text: `${statusLabel(r.status)}: ${(r.servicesRequested || []).join(', ') || 'test request'}${r.requestNumber ? ` (${r.requestNumber})` : ''}`, cta: 'Update', go: () => focusRequest(r.id) })),
    ...recentRequests.filter(r => r.status === 'ASSIGNED' && r.sampleArrangedBy === 'LAB' && r.sampleMethod === 'TRANSPORT' && (!r.sampleTransport || r.sampleTransport.status === 'NEEDS_TRANSPORTER'))
      .map(r => ({ key: `trn-${r.id}`, icon: 'truck', text: `Request sample transport: ${r.requestNumber}`, cta: 'Open', go: () => focusRequest(r.id) })),
    ...recentRequests.filter(needsSampleMethod).map(r => ({ key: `col-${r.id}`, icon: 'truck', text: `Choose how to collect the sample: ${r.requestNumber}`, cta: 'Choose', go: () => focusRequest(r.id) })),
    ...recentRequests.filter(r => r.invoices?.some(i => i.status === 'PAYMENT_SUBMITTED')).map(r => ({ key: `pay-${r.id}`, icon: 'receipt', text: `Payment to confirm: ${r.requestNumber}`, cta: 'Check', go: () => focusRequest(r.id) })),
    ...(openClar > 0 ? [{ key: 'clar', icon: 'search', text: `${openClar} listing review question${openClar > 1 ? 's' : ''} from AgriConnect`, cta: 'Open', go: () => setTab('review') }] : []),
  ];

  return (
    <PortalLayout
      title={agency.name} icon="lab"
      banner={<DeepLinkNotice notice={deepLink.notice} onDismiss={deepLink.dismiss} />}
      description={`${agency.city}, ${agency.province} · ${agency.isVerified ? 'Verified' : 'Pending verification'}`}
      actions={<>
        <Btn variant="outline" size="sm" onClick={() => setEditing(true)}><Icon name="edit" /> Edit listing</Btn>
        <Btn variant="outline" size="sm" onClick={() => setMediaOpen(true)}><Icon name="camera" /> Photos & documents</Btn>
        <Btn variant="ghost" size="sm" onClick={() => navigate('/testing')}>View public listing</Btn>
      </>}
      nav={nav} active={activeTab} onChange={setTab}
    >
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 14, marginBottom: 24 }}>
        <StatCard label="Total requests" value={stats.totalRequests} icon="lab" />
        <StatCard label="Pending / in progress" value={stats.pendingRequests} icon="pending" />
        <StatCard label="Completed" value={stats.completedRequests} icon="success" />
        <StatCard label="Rating" value={agency.reviewCount ? `${agency.rating} / 5` : '—'} icon="star" hint={agency.reviewCount ? `${agency.reviewCount} review${agency.reviewCount > 1 ? 's' : ''}` : 'No reviews yet'} />
      </div>

      {activeTab === 'requests' && <ActionRequired items={attention} />}

      {activeTab === 'requests' && (
        <div>
          <PanelTitle>Incoming requests</PanelTitle>
          {recentRequests.length > 0 && (
            <div role="group" aria-label="Filter requests" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              {[['all', 'All'], ['open', 'Not completed'], ['completed', 'Completed reports']].map(([k, l]) => <Btn key={k} size="sm" variant={show === k ? 'primary' : 'secondary'} aria-pressed={show === k} onClick={() => setShow(k)}>{l}</Btn>)}
            </div>
          )}
          {recentRequests.length === 0 ? (
            <Card><EmptyState icon="lab" title="No test requests yet" subtitle="They show up here once a buyer or seller books your lab." /></Card>
          ) : (
            <DataTable
              ariaLabel="Test requests table"
              rows={visible}
              rowProps={(r) => ({ 'data-focus-id': r.id })}
              columns={[
                { key: 'tests', header: 'Tests', render: (r) => (
                  <span style={{ fontWeight: 600 }}>
                    {(r.servicesRequested || []).join(', ')}
                    {r.requestNumber && <div style={{ fontSize: 12, color: T.muted, fontWeight: 400 }}>{r.requestNumber}</div>}
                    <SampleArrangement by={r.sampleArrangedBy} method={r.sampleMethod} transporter={r.sampleTransporter?.companyName} pickup={r.sampleLocation} transport={r.sampleTransport} />
                    <LabSampleMethod request={r} onChanged={() => load(true)} />
                    <SampleTransport viewer="LAB" onOpen={() => setTab('transport')} onChanged={() => { load(true); loadTransport(); }}
                      test={{ id: r.id, ref: r.requestNumber, product: r.productSnapshot?.name || '', status: r.status, by: r.sampleArrangedBy, method: r.sampleMethod, transport: r.sampleTransport, pickup: r.sampleLocation, deliverTo: agency.sampleAddress, labCity: agency.city, scheduledAt: r.scheduledDate }} />
                    {isQuoteFlow(r) && <div style={{ fontWeight: 400 }}><QuoteHistory quotes={r.quotes || []} /><TestRequestTimeline requestId={r.id} /></div>}
                    <LabInvoicePanel role="PROVIDER" id={r.id} requestNumber={r.requestNumber} status={r.status} fee={Number(r.fee)} invoices={r.invoices} onChanged={() => load(true)} />
                  </span>
                ) },
                { key: 'requester', header: 'Requester', render: (r) => (
                  <span>{r.requester?.profile?.fullName || 'Requester'}{r.requester?.profile?.city ? <div style={{ fontSize: 12, color: T.muted }}>{r.requester.profile.city}</div> : null}</span>
                ) },
                { key: 'fee', header: 'Fee', render: (r) => {
                  if (!isQuoteFlow(r)) return `₨${Number(r.fee).toLocaleString()}`;
                  const q = latestQuote(r.quotes);
                  if (['ASSIGNED', 'SAMPLE_COLLECTED', 'IN_PROGRESS', 'COMPLETED'].includes(r.status)) return `₨${Number(r.fee).toLocaleString()}`;
                  return q && r.status === 'QUOTED' ? <span>{`₨${Number(q.total).toLocaleString()}`}<div style={{ fontSize: 12, color: T.muted }}>awaiting buyer</div></span> : '—';
                } },
                { key: 'status', header: 'Status', render: (r) => (
                  <span>
                    <Badge label={statusLabel(r.status)} type={STATUS_BADGE[r.status] || 'gray'} />
                    {['SAMPLE_COLLECTED', 'IN_PROGRESS'].includes(r.status) && (r.results?.length > 0 || r.reportFileKey) && <div style={{ fontSize: 12, color: T.muted }}>Draft report - not submitted</div>}
                    {r.status === 'COMPLETED' && <div style={{ fontSize: 12, color: T.muted }}>{r.reports?.[0]?.version > 1 ? `Corrected report (version ${r.reports[0].version})` : 'Final report'}</div>}
                  </span>
                ) },
                { key: 'action', header: 'Action', hideHeader: true, align: 'right', render: (r) => {
                  if (isQuoteFlow(r) && ['REQUESTED', 'QUOTED', 'QUOTE_REJECTED', 'QUOTE_EXPIRED'].includes(r.status)) {
                    return (
                      <span style={{ display: 'inline-flex', gap: 6 }}>
                        <Btn variant="secondary" size="sm" onClick={() => setQuoteFor(r)}>{r.status === 'REQUESTED' ? 'Send quotation' : 'Revise quotation'}</Btn>
                        <Btn variant="ghost" size="sm" onClick={() => setDeclineFor(r)}>Decline</Btn>
                      </span>
                    );
                  }
                  if (isQuoteFlow(r) && ['SAMPLE_COLLECTED', 'IN_PROGRESS'].includes(r.status)) {
                    const done = resultsDone(r);
                    return (
                      <span style={{ display: 'inline-flex', gap: 6 }}>
                        <Btn variant="secondary" size="sm" onClick={() => setResultsFor(r)}>{done ? 'Edit results' : 'Enter results'}</Btn>
                        {r.status === 'SAMPLE_COLLECTED'
                          ? <Btn variant="secondary" size="sm" disabled={busyId === r.id} onClick={() => advanceStatus(r)}>Mark In Progress</Btn>
                          : <Btn size="sm" disabled={!done} onClick={() => setReportRequest(r)} title={done ? undefined : 'Enter every result first'}>Submit report</Btn>}
                      </span>
                    );
                  }
                  if (r.status === 'COMPLETED') return <Btn variant="secondary" size="sm" onClick={() => setViewReport(r)}>View report</Btn>;
                  const idx = STATUS_FLOW.indexOf(r.status);
                  const nextLabel = idx >= 0 && idx < STATUS_FLOW.length - 1
                    ? (STATUS_FLOW[idx + 1] === 'COMPLETED' ? 'Submit report' : `Mark ${statusLabel(STATUS_FLOW[idx + 1])}`)
                    : null;
                  return nextLabel && r.status !== 'CANCELLED' ? (
                    <Btn variant="secondary" size="sm" disabled={busyId === r.id} onClick={() => advanceStatus(r)}>{busyId === r.id ? '…' : nextLabel}</Btn>
                  ) : null;
                } },
              ]}
            />
          )}
        </div>
      )}

      {activeTab === 'transport' && (
        <div>
          <PanelTitle>Transport requests</PanelTitle>
          {transport.state === 'loading' && <LoadingState label="Loading transport requests…" />}
          {transport.state === 'error' && <ErrorState message="Could not load transport requests." onRetry={loadTransport} />}
          {transport.state === 'ready' && transport.rows.length === 0 && <Card><EmptyState icon="truck" title="No transport requests yet" subtitle="When you arrange a sample with a transport service, request it from the test and follow it here." /></Card>}
          {transport.rows.map(r => <div key={r.id} data-focus-id={r.id}><TransportRequestCard r={r} onChanged={() => { loadTransport(); load(true); }} /></div>)}
        </div>
      )}

      {activeTab === 'certificates' && <LabCertificatesTab />}
      {activeTab === 'services' && <LabServicesPanel />}

      {activeTab === 'review' && (
        <div>
          <PanelTitle>Listing review</PanelTitle>
          <ClarificationThread
            clarifications={clarifications}
            viewerRole="subject"
            onRespond={handleRespondToClarification}
          />
        </div>
      )}

      {mediaOpen && (
        <MediaManagerModal
          mode="listing" entityType="testing_agency" entityId={agency.id}
          title="Lab Photos & Documents"
          onClose={() => setMediaOpen(false)}
        />
      )}

      {viewReport && <TestReportModal request={viewReport} onClose={() => setViewReport(null)} onCorrect={(current) => { setCorrecting({ request: viewReport, current }); setViewReport(null); }} />}
      {correcting && <CorrectReportModal {...correcting} onClose={() => { setCorrecting(null); load(); }} onDone={() => { setCorrecting(null); load(); }} />}
      {noteFor && <LabStatusNoteModal request={noteFor.request} nextStatus={noteFor.next} label={`Mark ${noteFor.label}`} onClose={() => setNoteFor(null)} onDone={() => { setNoteFor(null); load(); }} />}
      {resultsFor && <LabResultsModal request={resultsFor} onClose={() => setResultsFor(null)} onSaved={() => { setResultsFor(null); load(); }} />}
      {quoteFor && <LabQuoteModal request={quoteFor} onClose={() => setQuoteFor(null)} onSent={() => { setQuoteFor(null); load(); }} />}
      {declineFor && <LabDeclineModal request={declineFor} onClose={() => setDeclineFor(null)} onDone={() => { setDeclineFor(null); load(); }} />}

      {reportRequest && (
        <SubmitReportModal
          request={reportRequest}
          onClose={() => { setReportRequest(null); load(); }}
          onSubmitted={() => { setReportRequest(null); load(); }}
        />
      )}
    </PortalLayout>
  );
}

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({ apiGetTestReports: vi.fn(), apiGetTestReportVersionFile: vi.fn(), apiCorrectTestReport: vi.fn(), apiShareTestResults: vi.fn() }));
vi.mock('../../lib/api', () => api);
import AttachmentPreview, { previewKind } from '../ui/AttachmentPreview';
import TestReportModal from './TestReportModal';
import CorrectReportModal from './CorrectReportModal';
import { adaptTestingRequest } from '../../lib/adapters';

const v = (o) => ({ version: 1, isCurrent: true, amendmentReason: null, submittedAt: '2026-12-01T10:00:00Z', results: [{ metricId: 'm1', name: 'Moisture', unit: '%', value: '12.5', remark: null }], notes: 'Good sample', reportUrl: null, hasFile: true, fileName: 'V1.pdf', lab: { name: 'Lab One', city: 'Lahore', accreditations: ['ISO 17025'] }, ...o });
const request = { id: 'r1', requestNumber: 'TST-1', requestedMetrics: [{ id: 'm1', name: 'Moisture', unit: '%' }] };

beforeEach(() => {
  vi.clearAllMocks();
  URL.createObjectURL = vi.fn(() => 'blob:local'); URL.revokeObjectURL = vi.fn();
  api.apiGetTestReportVersionFile.mockResolvedValue({ url: 'https://files.example/a.pdf?sig=1', fileName: 'V1.pdf' });
});

describe('AttachmentPreview', () => {
  it('knows which files can be previewed', () => {
    expect([previewKind('a.PDF'), previewKind('a.jpeg'), previewKind('x', 'image/png'), previewKind('a.docx')]).toEqual(['pdf', 'image', 'image', null]);
  });
  it('previews a chosen image before it is uploaded and releases it afterwards', () => {
    const { unmount } = render(<AttachmentPreview file={new File(['x'], 'photo.png', { type: 'image/png' })} onClose={() => {}} />);
    expect(screen.getByRole('img', { name: 'photo.png' })).toHaveAttribute('src', 'blob:local');
    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:local');
  });
  it('previews a stored PDF, using the stored path when the name has no extension', async () => {
    render(<AttachmentPreview load={() => Promise.resolve({ url: 'https://files.example/a.pdf?sig=1', fileName: 'report' })} onClose={() => {}} />);
    expect(await screen.findByTitle('Preview of report')).toHaveAttribute('src', 'https://files.example/a.pdf?sig=1');
    expect(screen.getByRole('link', { name: 'Open in a new tab' })).toBeInTheDocument();
  });
  it('falls back to a link for other files and broken images, and shows load errors', async () => {
    const { unmount } = render(<AttachmentPreview load={() => Promise.resolve({ url: 'https://files.example/a.docx', fileName: 'a.docx' })} onClose={() => {}} />);
    expect(await screen.findByText(/cannot be previewed here/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open in a new tab' })).toHaveAttribute('href', 'https://files.example/a.docx');
    unmount();
    const second = render(<AttachmentPreview load={() => Promise.resolve({ url: 'https://files.example/a.png', fileName: 'a.png' })} onClose={() => {}} />);
    fireEvent.error(await screen.findByRole('img', { name: 'a.png' }));
    expect(screen.getByText(/cannot be previewed here/)).toBeInTheDocument();
    second.unmount();
    render(<AttachmentPreview load={() => Promise.reject(new Error('No report file found'))} onClose={() => {}} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('No report file found');
  });
});

describe('TestReportModal', () => {
  it('shows every version, labels the current one and opens the file of the version clicked', async () => {
    const u = userEvent.setup();
    api.apiGetTestReports.mockResolvedValue([v({ version: 2, amendmentReason: 'Mistyped', fileName: 'V2.pdf', results: [{ metricId: 'm1', name: 'Moisture', unit: '%', value: '13.1' }] }), v({ isCurrent: false })]);
    render(<TestReportModal request={request} onClose={() => {}} />);
    const latest = await screen.findByRole('region', { name: 'Report version 2' });
    expect(latest).toHaveTextContent(/Current - corrected report/); expect(latest).toHaveTextContent(/Mistyped/); expect(latest).toHaveTextContent('13.1 %');
    const first = screen.getByRole('region', { name: 'Report version 1' });
    expect(first).toHaveTextContent(/Earlier version - replaced/); expect(first).toHaveTextContent('12.5 %'); expect(first).toHaveTextContent(/Lab One, Lahore/);
    expect(screen.queryByRole('button', { name: 'Correct this report' })).toBeNull();
    await u.click(within(first).getByRole('button', { name: /Preview V1\.pdf/ }));
    expect(api.apiGetTestReportVersionFile).toHaveBeenCalledWith('r1', 1);
    expect(await screen.findByTitle('Preview of V1.pdf')).toBeInTheDocument();
  });
  it('never renders an unsafe link', async () => {
    api.apiGetTestReports.mockResolvedValue([v({ reportUrl: 'javascript:alert(1)' })]);
    render(<TestReportModal request={request} onClose={() => {}} />);
    await screen.findByText(/Final report/);
    expect(screen.queryByRole('link')).toBeNull();
  });
});

describe('CorrectReportModal', () => {
  it('needs a reason, then sends the version being corrected with the new values', async () => {
    const u = userEvent.setup(); api.apiCorrectTestReport.mockResolvedValue([]);
    render(<CorrectReportModal request={request} current={v()} onClose={() => {}} onDone={() => {}} />);
    await u.click(screen.getByRole('button', { name: 'Review' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/reason/);
    await u.type(screen.getByLabelText(/Reason for the correction/), 'Mistyped');
    const value = screen.getByLabelText('Result for Moisture'); await u.clear(value); await u.type(value, '13.1');
    await u.click(screen.getByRole('button', { name: 'Review' }));
    expect(screen.getByText(/adds version 2/)).toBeInTheDocument();
    expect(screen.getByText('13.1 %')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Preview V1\.pdf/ })).toBeInTheDocument();
    await u.click(screen.getByRole('button', { name: 'Submit correction' }));
    expect(api.apiCorrectTestReport).toHaveBeenCalledWith('r1', expect.objectContaining({ baseVersion: 1, reason: 'Mistyped', keepFile: true, results: [{ metricId: 'm1', value: '13.1', remark: undefined }] }), null);
    expect(await screen.findByText('Corrected report submitted')).toBeInTheDocument();
  });
});

it('a request only has a report version once it is completed', () => {
  expect(adaptTestingRequest({ id: 'a', status: 'IN_PROGRESS' }).reportVersion).toBe(0);
  expect(adaptTestingRequest({ id: 'a', status: 'COMPLETED' }).reportVersion).toBe(1);
  expect(adaptTestingRequest({ id: 'a', status: 'COMPLETED', reports: [{ version: 3 }] }).reportVersion).toBe(3);
});

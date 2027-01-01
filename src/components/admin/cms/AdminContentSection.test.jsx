import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const api = vi.hoisted(() => ({
  apiCmsListPages: vi.fn(), apiCmsGetPage: vi.fn(), apiCmsSaveDraft: vi.fn(), apiCmsRevisions: vi.fn(),
  apiCmsRevision: vi.fn(), apiCmsPublish: vi.fn(), apiCmsRestore: vi.fn(), apiCmsPreview: vi.fn(),
  apiGetCmsBundle: vi.fn(),
}));
vi.mock('../../../lib/api', async (orig) => ({ ...(await orig()), ...api }));
import AdminContentSection from './AdminContentSection';

const fields = [
  { key: 'title', label: 'Page title', group: 'Heading', max: 20, multiline: false, default: 'Help Center' },
  { key: 'intro', label: 'Intro', group: 'Heading', max: 100, multiline: true, default: 'The basics of trading on AgriConnect.' },
];
const pageBase = { key: 'help', title: 'Help page', route: '/help', latestVersion: 3, fields, published: null, draft: null };

const renderIt = () => render(<MemoryRouter><AdminContentSection /></MemoryRouter>);

beforeEach(() => {
  Object.values(api).forEach(f => f.mockReset());
  api.apiCmsListPages.mockResolvedValue([{ key: 'help', title: 'Help page', route: '/help', fieldCount: 2, publishedVersion: null, publishedAt: null, hasDraft: false, draftVersion: null, draftSavedAt: null }]);
  api.apiCmsGetPage.mockResolvedValue(pageBase);
  api.apiCmsRevisions.mockResolvedValue([]);
});

async function openHelp(user) {
  renderIt();
  await user.click(await screen.findByRole('button', { name: 'Edit' }));
  await screen.findByLabelText('Page title');
}

describe('AdminContentSection', () => {
  it('lists pages and shows built-in text as the placeholder', async () => {
    const user = userEvent.setup();
    renderIt();
    expect(await screen.findByText('Help page')).toBeInTheDocument();
    expect(screen.getByText('Built-in text')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const title = await screen.findByLabelText('Page title');
    expect(title).toHaveValue('');
    expect(title).toHaveAttribute('placeholder', 'Help Center');
  });

  it('saves only non-blank values with the current baseVersion, and keeps Publish disabled until a draft is saved', async () => {
    const user = userEvent.setup();
    await openHelp(user);
    expect(screen.getByRole('button', { name: /Publish/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeDisabled(); // nothing changed yet
    await user.type(screen.getByLabelText('Page title'), '  Support  ');
    api.apiCmsSaveDraft.mockResolvedValue({ key: 'help', revisionId: 'r4', version: 4, unchanged: false });
    api.apiCmsGetPage.mockResolvedValue({ ...pageBase, latestVersion: 4, draft: { id: 'r4', version: 4, status: 'DRAFT', content: { title: 'Support' } } });
    expect(screen.getByRole('button', { name: /Publish/ })).toBeDisabled(); // unsaved edit
    await user.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(api.apiCmsSaveDraft).toHaveBeenCalledWith('help', { content: { title: 'Support' }, baseVersion: 3, note: '' }));
    expect(await screen.findByText(/Draft saved \(v4\)/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: /Publish/ })).toBeEnabled());
  });

  it('blocks saving a value that is too long or contains markup', async () => {
    const user = userEvent.setup();
    await openHelp(user);
    await user.type(screen.getByLabelText('Page title'), 'x'.repeat(21));
    expect(screen.getByText(/1 characters over the 20 limit/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeDisabled();
    await user.clear(screen.getByLabelText('Page title'));
    await user.type(screen.getByLabelText('Page title'), 'a<b');
    expect(screen.getByText(/Plain text only/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeDisabled();
  });

  it('explains a stale-version conflict and offers a reload', async () => {
    const user = userEvent.setup();
    await openHelp(user);
    await user.type(screen.getByLabelText('Page title'), 'New');
    api.apiCmsSaveDraft.mockRejectedValue(Object.assign(new Error('This page was changed by someone else.'), { status: 409 }));
    await user.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(await screen.findByText(/changed by someone else/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
  });

  it('publishes only after an explicit confirmation, naming what changes', async () => {
    const user = userEvent.setup();
    api.apiCmsGetPage.mockResolvedValue({ ...pageBase, latestVersion: 4, draft: { id: 'r4', version: 4, status: 'DRAFT', content: { title: 'Support' } } });
    await openHelp(user);
    await user.click(screen.getByRole('button', { name: /Publish/ }));
    const dlg = await screen.findByText('Publish Help page?');
    expect(dlg).toBeInTheDocument();
    expect(screen.getByText(/Page title: “Support”/)).toBeInTheDocument();
    expect(api.apiCmsPublish).not.toHaveBeenCalled();
    api.apiCmsPublish.mockResolvedValue({ ok: true });
    await user.click(screen.getByRole('button', { name: 'Publish to website' }));
    await waitFor(() => expect(api.apiCmsPublish).toHaveBeenCalledWith('help', 'r4'));
    expect(await screen.findByText('Published')).toBeInTheDocument();
  });

  it('shows history and restores an earlier version as a draft after confirmation', async () => {
    const user = userEvent.setup();
    api.apiCmsRevisions.mockResolvedValue([
      { id: 'r3', version: 3, status: 'PUBLISHED', note: 'Live one', createdAt: '2026-12-01T10:00:00Z', createdBy: 'Admin', publishedAt: '2026-12-01T10:05:00Z', publishedBy: 'Admin' },
      { id: 'r2', version: 2, status: 'SUPERSEDED', note: 'Old', createdAt: '2026-11-01T10:00:00Z', createdBy: 'Admin', publishedAt: null, publishedBy: null },
    ]);
    api.apiCmsRestore.mockResolvedValue({ ok: true });
    await openHelp(user);
    await user.click(screen.getByRole('tab', { name: 'History' }));
    const rows = await screen.findAllByText(/Version \d/);
    expect(rows).toHaveLength(2);
    // The live version cannot be "restored"; the earlier one can
    expect(screen.getAllByRole('button', { name: 'Restore' })).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Restore' }));
    expect(api.apiCmsRestore).not.toHaveBeenCalled();
    await user.click(await screen.findByRole('button', { name: 'Restore as draft' }));
    await waitFor(() => expect(api.apiCmsRestore).toHaveBeenCalledWith('help', 'r2'));
  });

  it('shows a clear error when pages cannot be loaded', async () => {
    api.apiCmsListPages.mockRejectedValue(new Error('Forbidden'));
    renderIt();
    expect(await screen.findByText('Forbidden')).toBeInTheDocument();
  });
});

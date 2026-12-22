import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const api = vi.hoisted(() => ({ apiGetCmsBundle: vi.fn() }));
vi.mock('./api', async (orig) => ({ ...(await orig()), ...api }));
import { CmsProvider, CmsPreviewProvider } from './cms';
import { HelpPage, TermsPage } from '../pages/InfoPages';
import Footer from '../components/Footer';
import { CMS_DEFAULTS } from './cmsDefaults';

const wrap = (ui) => render(<MemoryRouter><CmsProvider>{ui}</CmsProvider></MemoryRouter>);
beforeEach(() => { api.apiGetCmsBundle.mockReset(); });

describe('public pages and the CMS', () => {
  it('shows built-in text when nothing is published', async () => {
    api.apiGetCmsBundle.mockResolvedValue({ pages: {} });
    wrap(<HelpPage />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(CMS_DEFAULTS.help.title);
    expect(screen.getByText(CMS_DEFAULTS.help['buying.text'])).toBeInTheDocument();
  });

  it('keeps built-in text when the CMS request fails', async () => {
    api.apiGetCmsBundle.mockRejectedValue(new Error('Network problem'));
    wrap(<TermsPage />);
    await waitFor(() => expect(api.apiGetCmsBundle).toHaveBeenCalled());
    await act(async () => { await new Promise(r => setTimeout(r, 5)); });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(CMS_DEFAULTS.terms.title);
  });

  it('ignores a malformed bundle', async () => {
    api.apiGetCmsBundle.mockResolvedValue({ pages: 'nope' });
    wrap(<HelpPage />);
    await waitFor(() => expect(api.apiGetCmsBundle).toHaveBeenCalled());
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(CMS_DEFAULTS.help.title);
  });

  it('shows published text key by key and falls back for the rest', async () => {
    api.apiGetCmsBundle.mockResolvedValue({ pages: { help: { title: 'Support Centre', 'buying.heading': '  ' } } });
    wrap(<HelpPage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Support Centre' })).toBeInTheDocument();
    expect(screen.getByText(CMS_DEFAULTS.help['buying.heading'])).toBeInTheDocument(); // blank → built-in
    expect(screen.getByText(CMS_DEFAULTS.help['selling.heading'])).toBeInTheDocument(); // missing → built-in
  });

  it('renders published text as plain text, never as markup', async () => {
    api.apiGetCmsBundle.mockResolvedValue({ pages: { help: { title: '<img src=x onerror=alert(1)>' } } });
    const { container } = wrap(<HelpPage />);
    expect(await screen.findByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
  });

  it('footer takes its link labels from the CMS and keeps the destinations', async () => {
    api.apiGetCmsBundle.mockResolvedValue({ pages: { footer: { 'col.support.1': 'Get help' } } });
    wrap(<Footer />);
    const link = await screen.findByRole('link', { name: 'Get help' });
    expect(link).toHaveAttribute('href', '/help');
    expect(screen.getByRole('link', { name: CMS_DEFAULTS.footer['col.support.2'] })).toHaveAttribute('href', '/disputes');
  });

  it('preview provider shows a draft without touching the network', () => {
    render(<MemoryRouter><CmsPreviewProvider content={{ help: { ...CMS_DEFAULTS.help, title: 'Draft title' } }}><HelpPage /></CmsPreviewProvider></MemoryRouter>);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Draft title');
    expect(api.apiGetCmsBundle).not.toHaveBeenCalled();
  });
});

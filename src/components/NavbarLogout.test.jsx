import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';

const auth = vi.hoisted(() => ({ user: { id: 'u1', role: 'buyer', name: 'Buyer One' }, logout: vi.fn(), openLogin: vi.fn(), openRegister: vi.fn() }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../lib/api', async (orig) => (await import('../test/stubApi')).stubApi(await orig(), {}));
import Navbar from './Navbar';

const Where = () => { const l = useLocation(); return <div data-testid="where">{l.pathname}</div>; };

describe('Log out', () => {
  it.each([
    ['a portal page', '/buyer'],
    ['the account page', '/account'],
  ])('returns to the public home page from %s', async (_n, start) => {
    auth.logout.mockReset().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={[start]}><Navbar /><Routes><Route path="*" element={<Where />} /></Routes></MemoryRouter>);
    expect(screen.getByTestId('where')).toHaveTextContent(start);
    await user.click(screen.getAllByRole('button', { name: /Buyer One|Account|Menu/i })[0]);
    await user.click((await screen.findAllByRole('menuitem', { name: /Log out/ }))[0]);
    expect(auth.logout).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('/', { selector: '[data-testid="where"]' })).toBeInTheDocument();
  });

  it('still lands on home when the logout call fails', async () => {
    auth.logout.mockReset().mockRejectedValue(new Error('network'));
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/buyer']}><Navbar /><Routes><Route path="*" element={<Where />} /></Routes></MemoryRouter>);
    await user.click(screen.getAllByRole('button', { name: /Buyer One|Account|Menu/i })[0]);
    await user.click((await screen.findAllByRole('menuitem', { name: /Log out/ }))[0]);
    await expect(screen.findByText('/', { selector: '[data-testid="where"]' })).resolves.toBeInTheDocument();
  });
});

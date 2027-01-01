import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ActionRequired, DataTable } from './index';

describe('ActionRequired', () => {
  it('lists items with a count and runs the item action', async () => {
    const go = vi.fn();
    render(<ActionRequired items={[{ key: 'a', text: '2 offers waiting', cta: 'Review', go }, { key: 'b', text: 'Invoice unpaid', cta: 'Open', go: () => {} }]} />);
    expect(screen.getByRole('region', { name: 'Action required' })).toBeInTheDocument();
    expect(screen.getByLabelText('2 items')).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Review' }));
    expect(go).toHaveBeenCalledTimes(1);
  });
  it('shows the calm empty message when nothing is waiting', () => {
    render(<ActionRequired items={[]} emptyText="All clear." />);
    expect(screen.getByText(/All clear\./)).toBeInTheDocument();
    expect(screen.queryByLabelText(/items?$/)).toBeNull();
  });
});

describe('DataTable', () => {
  const rows = [{ id: 'o1', name: 'Basmati', qty: '10 t' }, { id: 'o2', name: 'Paddy', qty: '5 t' }];
  const columns = [
    { key: 'name', header: 'Product' },
    { key: 'qty', header: 'Quantity' },
    { key: 'act', header: 'Actions', hideHeader: true, render: (r) => <button>Open {r.id}</button> },
  ];
  it('renders a labelled table with mobile labels on data cells', () => {
    render(<DataTable ariaLabel="Orders" rows={rows} columns={columns} rowProps={(r) => ({ 'data-focus-id': r.id })} />);
    expect(screen.getByRole('region', { name: 'Orders' })).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader')).toHaveLength(3);
    const cell = screen.getByText('Basmati').closest('td');
    expect(cell).toHaveAttribute('data-label', 'Product');
    expect(screen.getByText('Open o1').closest('td')).toHaveAttribute('data-label', '');
    expect(screen.getByText('Basmati').closest('tr')).toHaveAttribute('data-focus-id', 'o1');
  });
  it('shows a full-width detail row only for the expanded id', () => {
    render(<DataTable rows={rows} columns={columns} expandedId="o2" renderExpanded={(r) => <div>Details for {r.name}</div>} />);
    expect(screen.getByText('Details for Paddy')).toBeInTheDocument();
    expect(screen.queryByText('Details for Basmati')).toBeNull();
  });
});

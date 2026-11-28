import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import StackedTable from './StackedTable';

const T = ({ rows }) => (
  <StackedTable>
    <thead><tr><th>WHEN</th><th>Who</th><th><span className="ac-sr-only">Actions</span></th></tr></thead>
    <tbody>
      {rows.map(r => <tr key={r}><td>{r}</td><td>Ali</td><td><button>Open</button></td></tr>)}
      {rows.length === 0 && <tr><td colSpan={3}>No entries yet.</td></tr>}
    </tbody>
  </StackedTable>
);

describe('StackedTable', () => {
  it('copies header text onto cells (tidying ALL-CAPS) and leaves action cells unlabelled', () => {
    render(<T rows={['Mon']} />);
    expect(screen.getByText('Mon').closest('td')).toHaveAttribute('data-label', 'When');
    expect(screen.getByText('Ali').closest('td')).toHaveAttribute('data-label', 'Who');
    expect(screen.getByText('Open').closest('td')).toHaveAttribute('data-label', '');
    expect(screen.getByRole('table')).toHaveClass('ac-table--stack');
  });
  it('labels rows that arrive later and gives message rows an empty label', () => {
    const { rerender } = render(<T rows={[]} />);
    expect(screen.getByText('No entries yet.').closest('td')).toHaveAttribute('data-label', '');
    rerender(<T rows={['Tue']} />);
    expect(screen.getByText('Tue').closest('td')).toHaveAttribute('data-label', 'When');
  });
});

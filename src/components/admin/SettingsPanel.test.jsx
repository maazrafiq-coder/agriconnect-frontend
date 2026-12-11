import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { stubApi } from '../../test/stubApi';

vi.mock('../../lib/api', async (orig) => stubApi(await orig()));
import { SettingsPanel } from './SettingsPanel';

describe('SettingsPanel pending metrics', () => {
  it('shows how many lab-proposed metrics await review', () => {
    render(<SettingsPanel pendingMetrics={3} />);
    expect(screen.getByRole('tab', { name: 'Quality Testing (3 to review)' })).toBeInTheDocument();
  });
  it('shows the plain label when nothing is waiting', () => {
    render(<SettingsPanel pendingMetrics={0} />);
    expect(screen.getByRole('tab', { name: 'Quality Testing' })).toBeInTheDocument();
  });
});

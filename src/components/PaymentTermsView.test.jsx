import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import PaymentTermsView from './PaymentTermsView';

describe('PaymentTermsView', () => {
  it('a full-advance order says so once and shows just the amount', () => {
    render(<PaymentTermsView terms={{ type: 'FULL_ADVANCE' }} total={250000} />);
    expect(screen.getAllByText(/full advance/i)).toHaveLength(1);
    expect(screen.getByText(/250,000/)).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });
});

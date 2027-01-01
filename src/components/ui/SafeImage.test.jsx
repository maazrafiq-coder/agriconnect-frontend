import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SafeImage from './SafeImage';

describe('SafeImage', () => {
  it('lazy-loads a real image with alt text', () => {
    render(<SafeImage src="/a.jpg" alt="Basmati sack" />);
    const img = screen.getByAltText('Basmati sack');
    expect(img).toHaveAttribute('loading', 'lazy');
  });
  it('shows an accessible placeholder when there is no source', () => {
    render(<SafeImage src="" alt="Basmati sack" />);
    expect(screen.getByRole('img', { name: /no photo available/i })).toBeInTheDocument();
  });
  it('falls back to the placeholder when the file fails to load, and recovers for a new src', () => {
    const { rerender } = render(<SafeImage src="/broken.jpg" alt="X" />);
    fireEvent.error(screen.getByAltText('X'));
    expect(screen.getByRole('img', { name: /no photo available/i })).toBeInTheDocument();
    rerender(<SafeImage src="/ok.jpg" alt="X" />);
    expect(screen.getByAltText('X')).toBeInTheDocument();
  });
});

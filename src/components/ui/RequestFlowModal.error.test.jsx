import { afterEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { FlowError } from './RequestFlowModal';

afterEach(() => { delete Element.prototype.scrollIntoView; });

it('brings a new error into view, because a long form can hide it behind the buttons', () => {
  const scroll = vi.fn();
  Element.prototype.scrollIntoView = scroll;
  const { rerender } = render(<FlowError error={null} />);
  expect(scroll).not.toHaveBeenCalled();
  rerender(<FlowError error={{ message: 'Enter the date.' }} />);
  expect(screen.getByRole('alert')).toHaveTextContent('Enter the date.');
  expect(scroll).toHaveBeenCalledWith({ block: 'center' });
});

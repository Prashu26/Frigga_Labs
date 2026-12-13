import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ErrorAlert from './ErrorAlert.jsx';
import { ApiError } from '../../lib/errors.js';

describe('ErrorAlert', () => {
  it('renders the error code, message, details, and retry action', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const error = new ApiError({
      message: 'One or more request fields are invalid.',
      code: 'VALIDATION_ERROR',
      details: [{ field: 'url', message: 'URL must be a valid HTTP or HTTPS URL' }],
      status: 400,
    });

    render(<ErrorAlert error={error} title="Could not save monitor" onRetry={onRetry} />);

    expect(screen.getByRole('alert')).toHaveTextContent('Could not save monitor');
    expect(screen.getByText('VALIDATION_ERROR')).toBeInTheDocument();
    expect(screen.getByText('One or more request fields are invalid.')).toBeInTheDocument();
    expect(
      screen.getByText('url: URL must be a valid HTTP or HTTPS URL'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('accepts a plain string error and hides the code badge', () => {
    render(<ErrorAlert error="Something broke upstream." />);

    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
    expect(screen.getByRole('alert')).toHaveTextContent('Something broke upstream.');
    expect(screen.queryByText('UNKNOWN_ERROR')).not.toBeInTheDocument();
  });
});

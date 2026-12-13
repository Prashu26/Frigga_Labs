import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../lib/errors.js';
import MonitorFormModal from './MonitorFormModal.jsx';

function renderModal({
  onSubmit = vi.fn().mockResolvedValue(undefined),
  onClose = vi.fn(),
  ...props
} = {}) {
  render(<MonitorFormModal open onClose={onClose} onSubmit={onSubmit} {...props} />);

  return { onClose, onSubmit };
}

function submitButton() {
  return screen.getByRole('button', { name: /create monitor|save changes/i });
}

describe('MonitorFormModal', () => {
  it('normalizes the form values into the API payload', async () => {
    const { onSubmit } = renderModal();

    fireEvent.change(screen.getByLabelText('Monitor name'), {
      target: { value: '  Production API  ' },
    });
    fireEvent.change(screen.getByLabelText('Endpoint URL'), {
      target: { value: ' https://api.example.com/health ' },
    });
    fireEvent.change(screen.getByLabelText('Method'), { target: { value: 'POST' } });
    fireEvent.change(screen.getByLabelText('Check interval'), { target: { value: '300' } });
    fireEvent.change(screen.getByLabelText('Expected status'), { target: { value: '204' } });
    fireEvent.change(screen.getByLabelText('Request timeout (ms)'), {
      target: { value: '8000' },
    });
    fireEvent.change(screen.getByLabelText('Slow response threshold (ms)'), {
      target: { value: '2500' },
    });
    fireEvent.change(screen.getByLabelText('Failure threshold'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('checkbox'));

    await userEvent.click(submitButton());

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Production API',
      url: 'https://api.example.com/health',
      method: 'POST',
      expectedStatus: 204,
      timeoutMs: 8000,
      latencyThresholdMs: 2500,
      intervalSec: 300,
      failureThreshold: 4,
      isPaused: true,
    });
  });

  it('disables submission while the request is in flight', async () => {
    let resolveSubmit;
    const onSubmit = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveSubmit = resolve;
        }),
    );

    render(<MonitorFormModal open onClose={vi.fn()} onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText('Monitor name'), {
      target: { value: 'Pending monitor' },
    });
    fireEvent.change(screen.getByLabelText('Endpoint URL'), {
      target: { value: 'https://api.example.com/health' },
    });

    await userEvent.click(submitButton());

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(submitButton()).toBeDisabled();

    resolveSubmit();

    await waitFor(() => expect(submitButton()).not.toBeDisabled());
  });

  it('shows server validation errors in the alert and against the invalid field', async () => {
    const validationError = new ApiError({
      message: 'One or more request fields are invalid.',
      code: 'VALIDATION_ERROR',
      status: 400,
      details: [
        {
          field: 'url',
          message: 'URL must be a valid HTTP or HTTPS URL',
          code: 'custom',
        },
      ],
    });
    const { onSubmit } = renderModal({ onSubmit: vi.fn().mockRejectedValue(validationError) });

    fireEvent.change(screen.getByLabelText('Monitor name'), {
      target: { value: 'Broken monitor' },
    });
    fireEvent.change(screen.getByLabelText('Endpoint URL'), {
      target: { value: 'not-a-valid-url' },
    });

    await userEvent.click(submitButton());

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));

    expect(await screen.findByText('VALIDATION_ERROR')).toBeInTheDocument();
    expect(screen.getByText('One or more request fields are invalid.')).toBeInTheDocument();
    expect(
      screen.getByText('url: URL must be a valid HTTP or HTTPS URL'),
    ).toBeInTheDocument();

    const urlInput = screen.getByLabelText('Endpoint URL');

    expect(urlInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('URL must be a valid HTTP or HTTPS URL')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await waitFor(() => expect(submitButton()).not.toBeDisabled());

    fireEvent.change(urlInput, { target: { value: 'https://api.example.com/health' } });

    expect(screen.queryByText('URL must be a valid HTTP or HTTPS URL')).not.toBeInTheDocument();
  });

  it('prefills an existing monitor and submits edits', async () => {
    const monitor = {
      _id: 'monitor-1',
      name: 'Existing monitor',
      url: 'https://example.com/health',
      method: 'HEAD',
      expectedStatus: 201,
      timeoutMs: 3000,
      latencyThresholdMs: 500,
      intervalSec: 60,
      failureThreshold: 3,
      isPaused: true,
    };
    const { onSubmit } = renderModal({ monitor });

    expect(screen.getByLabelText('Monitor name')).toHaveValue('Existing monitor');
    expect(screen.getByLabelText('Endpoint URL')).toHaveValue('https://example.com/health');
    expect(screen.getByLabelText('Method')).toHaveValue('HEAD');
    expect(screen.getByLabelText('Failure threshold')).toHaveValue(3);
    expect(screen.getByRole('checkbox')).toBeChecked();
    expect(screen.getByText('Monitor is paused')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Monitor name'), {
      target: { value: 'Renamed monitor' },
    });

    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Renamed monitor',
        url: 'https://example.com/health',
        method: 'HEAD',
        expectedStatus: 201,
        timeoutMs: 3000,
        latencyThresholdMs: 500,
        intervalSec: 60,
        failureThreshold: 3,
        isPaused: true,
      }),
    );
  });
});

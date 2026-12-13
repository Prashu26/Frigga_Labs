import { useEffect, useState } from 'react';
import { getFieldErrors } from '../../lib/errors.js';
import { HTTP_METHODS, INTERVAL_OPTIONS } from '../../lib/constants.js';
import Button from '../ui/Button.jsx';
import ErrorAlert from '../ui/ErrorAlert.jsx';
import Input from '../ui/Input.jsx';
import Modal from '../ui/Modal.jsx';
import Select from '../ui/Select.jsx';

const DEFAULTS = {
  name: '',
  url: '',
  method: 'GET',
  expectedStatus: '200',
  timeoutMs: '5000',
  latencyThresholdMs: '1000',
  intervalSec: '60',
  failureThreshold: '2',
  isPaused: false,
};

function toFormState(monitor) {
  if (!monitor) {
    return DEFAULTS;
  }

  return {
    name: monitor.name ?? '',
    url: monitor.url ?? '',
    method: monitor.method ?? 'GET',
    expectedStatus: String(monitor.expectedStatus ?? 200),
    timeoutMs: String(monitor.timeoutMs ?? 5000),
    latencyThresholdMs: String(monitor.latencyThresholdMs ?? 1000),
    intervalSec: String(monitor.intervalSec ?? 60),
    failureThreshold: String(monitor.failureThreshold ?? 2),
    isPaused: Boolean(monitor.isPaused),
  };
}

export default function MonitorFormModal({ open, onClose, monitor = null, onSubmit }) {
  const editing = Boolean(monitor?._id);
  const [form, setForm] = useState(() => toFormState(monitor));
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(toFormState(monitor));
      setFieldErrors({});
      setFormError(null);
      setSubmitting(false);
    }
  }, [open, monitor]);

  const update = (field) => (event) => {
    const { type, checked, value } = event.target;
    setForm((previous) => ({ ...previous, [field]: type === 'checkbox' ? checked : value }));
    setFieldErrors((previous) => {
      if (!previous[field]) {
        return previous;
      }

      const next = { ...previous };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});

    try {
      await onSubmit({
        name: form.name.trim(),
        url: form.url.trim(),
        method: form.method,
        expectedStatus: Number(form.expectedStatus),
        timeoutMs: Number(form.timeoutMs),
        latencyThresholdMs: Number(form.latencyThresholdMs),
        intervalSec: Number(form.intervalSec),
        failureThreshold: Number(form.failureThreshold),
        isPaused: form.isPaused,
      });
    } catch (error) {
      setFormError(error);
      setFieldErrors(getFieldErrors(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit monitor' : 'New monitor'}
      description={
        editing
          ? 'Update how PulseWatch checks this endpoint.'
          : 'Add an endpoint to check on a schedule.'
      }
      size="lg"
      dismissible={!submitting}
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {formError ? <ErrorAlert error={formError} onDismiss={() => setFormError(null)} /> : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Monitor name"
            value={form.name}
            onChange={update('name')}
            error={fieldErrors.name}
            placeholder="Production API"
            autoFocus
            required
            maxLength={100}
            containerClassName="sm:col-span-2"
          />
          <Input
            label="Endpoint URL"
            type="url"
            value={form.url}
            onChange={update('url')}
            error={fieldErrors.url}
            placeholder="https://api.example.com/health"
            required
            containerClassName="sm:col-span-2"
            hint="Only HTTP and HTTPS endpoints are supported."
          />

          <Select label="Method" value={form.method} onChange={update('method')}>
            {HTTP_METHODS.map((method) => (
              <option key={method} value={method}>
                {method}
              </option>
            ))}
          </Select>

          <Select
            label="Check interval"
            value={form.intervalSec}
            onChange={update('intervalSec')}
          >
            {INTERVAL_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>

          <Input
            label="Expected status"
            type="number"
            min="100"
            max="599"
            value={form.expectedStatus}
            onChange={update('expectedStatus')}
            error={fieldErrors.expectedStatus}
            hint="Any other status is treated as a failure."
          />

          <Input
            label="Request timeout (ms)"
            type="number"
            min="500"
            max="15000"
            step="100"
            value={form.timeoutMs}
            onChange={update('timeoutMs')}
            error={fieldErrors.timeoutMs}
          />

          <Input
            label="Slow response threshold (ms)"
            type="number"
            min="1"
            max="60000"
            step="100"
            value={form.latencyThresholdMs}
            onChange={update('latencyThresholdMs')}
            error={fieldErrors.latencyThresholdMs}
            hint="Responses above this are marked degraded."
          />

          <Input
            label="Failure threshold"
            type="number"
            min="1"
            max="10"
            value={form.failureThreshold}
            onChange={update('failureThreshold')}
            error={fieldErrors.failureThreshold}
            hint="Consecutive failures before an incident opens."
          />
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          <input
            type="checkbox"
            checked={form.isPaused}
            onChange={update('isPaused')}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 accent-emerald-600 focus:ring-emerald-500"
          />
          <span>
            <span className="block text-sm font-medium text-slate-800">
              {form.isPaused ? 'Monitor is paused' : 'Start paused'}
            </span>
            <span className="block text-xs text-slate-500">
              Paused monitors keep their configuration but are skipped by the scheduler.
            </span>
          </span>
        </label>

        <div className="flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {editing ? 'Save changes' : 'Create monitor'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

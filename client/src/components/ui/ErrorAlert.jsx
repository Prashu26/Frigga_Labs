import { AlertTriangle, RefreshCw, X } from 'lucide-react';
import { cn } from '../../lib/cn.js';
import Button from './Button.jsx';

function detailText(detail) {
  if (detail === null || detail === undefined) {
    return null;
  }

  if (typeof detail === 'string' || typeof detail === 'number') {
    return String(detail);
  }

  if (Array.isArray(detail)) {
    return detail.map(detailText).filter(Boolean).join(', ');
  }

  if (typeof detail === 'object') {
    if (detail.message) {
      return detail.field ? `${detail.field}: ${detail.message}` : detail.message;
    }

    return Object.entries(detail)
      .map(([key, value]) => `${key}: ${detailText(value)}`)
      .join(' · ');
  }

  return null;
}

export default function ErrorAlert({
  error,
  title = 'Something went wrong',
  onRetry,
  onDismiss,
  className,
}) {
  const message =
    typeof error === 'string'
      ? error
      : error?.message || 'An unexpected error occurred. Please try again.';
  const code = typeof error === 'object' ? error?.code : null;
  const details = Array.isArray(error?.details)
    ? error.details
    : error?.details
      ? [error.details]
      : [];

  return (
    <div
      role="alert"
      className={cn(
        'flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-900',
        className,
      )}
    >
      <AlertTriangle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold">{title}</p>
          {code ? (
            <span className="rounded-md bg-rose-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-rose-700">
              {code}
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-sm text-rose-800">{message}</p>
        {details.length > 0 ? (
          <ul className="mt-2 space-y-1 text-xs text-rose-700">
            {details.map((detail, index) => {
              const text = detailText(detail);

              return text ? (
                <li key={`${text}-${index}`} className="flex gap-1.5">
                  <span aria-hidden="true">•</span>
                  <span>{text}</span>
                </li>
              ) : null;
            })}
          </ul>
        ) : null}
        {onRetry ? (
          <div className="mt-3">
            <Button size="sm" variant="secondary" icon={RefreshCw} onClick={onRetry}>
              Try again
            </Button>
          </div>
        ) : null}
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss error"
          className="rounded-lg p-1 text-rose-500 transition hover:bg-rose-100 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  );
}

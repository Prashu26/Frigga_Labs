const RELATIVE_THRESHOLDS = [
  { limit: 60, unit: 'second', divisor: 1 },
  { limit: 60 * 60, unit: 'minute', divisor: 60 },
  { limit: 60 * 60 * 24, unit: 'hour', divisor: 60 * 60 },
  { limit: 60 * 60 * 24 * 7, unit: 'day', divisor: 60 * 60 * 24 },
  { limit: Infinity, unit: 'week', divisor: 60 * 60 * 24 * 7 },
];

const relativeFormatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const timeFormatter = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit',
});

export function formatDateTime(value) {
  if (!value) {
    return '—';
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? '—' : dateTimeFormatter.format(date);
}

export function formatTime(value) {
  if (!value) {
    return '—';
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? '—' : timeFormatter.format(date);
}

export function formatRelativeTime(value) {
  if (!value) {
    return 'Never';
  }

  const time = new Date(value).getTime();

  if (Number.isNaN(time)) {
    return 'Unknown';
  }

  const seconds = Math.round((time - Date.now()) / 1000);

  for (const threshold of RELATIVE_THRESHOLDS) {
    if (Math.abs(seconds) < threshold.limit) {
      return relativeFormatter.format(Math.round(seconds / threshold.divisor), threshold.unit);
    }
  }

  return 'Unknown';
}

export function formatMs(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—';
  }

  const milliseconds = Number(value);

  if (milliseconds >= 1000) {
    return `${(milliseconds / 1000).toFixed(1)} s`;
  }

  return `${Math.round(milliseconds)} ms`;
}

export function formatPercent(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—';
  }

  const numeric = Number(value);

  return `${numeric >= 99.95 ? '100' : numeric.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')}%`;
}

export function formatDuration(seconds) {
  if (seconds === null || seconds === undefined || Number.isNaN(Number(seconds))) {
    return '—';
  }

  let remaining = Math.max(0, Math.round(Number(seconds)));

  if (remaining < 60) {
    return `${remaining}s`;
  }

  const days = Math.floor(remaining / 86_400);
  remaining %= 86_400;
  const hours = Math.floor(remaining / 3600);
  remaining %= 3600;
  const minutes = Math.floor(remaining / 60);

  const parts = [];

  if (days > 0) {
    parts.push(`${days}d`);
  }

  if (hours > 0) {
    parts.push(`${hours}h`);
  }

  if (minutes > 0 || parts.length === 0) {
    parts.push(`${minutes}m`);
  }

  return parts.join(' ');
}

export function getEndpointLabel(value) {
  if (!value) {
    return 'Unknown endpoint';
  }

  try {
    const url = new URL(value);
    const path = url.pathname === '/' ? '' : url.pathname;

    return `${url.host}${path}`;
  } catch {
    return value;
  }
}

const ROOT_CAUSE_LABELS = {
  TIMEOUT: 'Probe timed out',
  DNS_ERROR: 'DNS resolution failed',
  CONNECTION_REFUSED: 'Connection refused',
  TLS_ERROR: 'TLS handshake failed',
  HTTP_STATUS_MISMATCH: 'Unexpected HTTP status',
  SSRF_BLOCKED: 'Blocked by the URL safety guard',
  NETWORK_ERROR: 'Network error',
  UNKNOWN: 'Unknown failure',
};

export function formatRootCause(value) {
  if (!value) {
    return 'Unknown failure';
  }

  return ROOT_CAUSE_LABELS[value] ?? value.replaceAll('_', ' ').toLowerCase();
}

export function initials(value) {
  if (!value) {
    return '?';
  }

  const parts = String(value).trim().split(/\s+/).slice(0, 2);

  return parts.map((part) => part[0]?.toUpperCase() ?? '').join('') || '?';
}

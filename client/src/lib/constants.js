export const HTTP_METHODS = Object.freeze(['GET', 'HEAD', 'POST']);

export const INTERVAL_OPTIONS = Object.freeze([
  { value: 30, label: 'Every 30 seconds' },
  { value: 60, label: 'Every minute' },
  { value: 300, label: 'Every 5 minutes' },
]);

export const MONITOR_STATUS_FILTERS = Object.freeze([
  { value: '', label: 'All statuses' },
  { value: 'UP', label: 'Up' },
  { value: 'DEGRADED', label: 'Degraded' },
  { value: 'DOWN', label: 'Down' },
  { value: 'PENDING', label: 'Pending' },
]);

export const INCIDENT_STATUS_FILTERS = Object.freeze([
  { value: '', label: 'All incidents' },
  { value: 'OPEN', label: 'Open' },
  { value: 'RESOLVED', label: 'Resolved' },
]);

export const DASHBOARD_REFRESH_MS = 15_000;

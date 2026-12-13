export const HTTP_METHODS = Object.freeze(['GET', 'HEAD', 'POST']);

export const MONITOR_INTERVALS_SEC = Object.freeze([30, 60, 300]);

export const MONITOR_STATUSES = Object.freeze(['PENDING', 'UP', 'DEGRADED', 'DOWN']);

export const CHECK_STATUSES = Object.freeze(['UP', 'DEGRADED', 'DOWN']);

export const INCIDENT_STATUSES = Object.freeze(['OPEN', 'RESOLVED']);

export const CHECK_LOG_TTL_SECONDS = 7 * 24 * 60 * 60;

import { performance } from 'node:perf_hooks';
import axios from 'axios';
import { Monitor } from '../models/Monitor.js';
import { CheckLog } from '../models/CheckLog.js';
import { logger } from '../config/logger.js';
import { AppError } from '../utils/AppError.js';
import { assertSafeUrl, createGuardedAgents } from '../utils/ssrfGuard.js';
import {
  recordIncidentFailure,
  resolveOpenIncidentForMonitor,
} from './incident.service.js';

const DNS_ERROR_CODES = new Set(['ENOTFOUND', 'EAI_AGAIN', 'ENODATA']);
const REFUSED_ERROR_CODES = new Set(['ECONNREFUSED']);
const TIMEOUT_ERROR_CODES = new Set(['ETIMEDOUT', 'ESOCKETTIMEDOUT']);

const inFlightMonitorChecks = new Set();
const { httpAgent, httpsAgent } = createGuardedAgents();

function clampMessage(message) {
  return String(message).slice(0, 1000);
}

function classifyError(error, { didTimeout, timeoutMs }) {
  const cause = error?.cause instanceof Error ? error.cause : error;
  const code = error?.code ?? cause?.code;

  if (didTimeout || code === 'PROBE_TIMEOUT') {
    return {
      rootCause: 'TIMEOUT',
      errorMessage: `Probe timed out after ${timeoutMs} ms.`,
    };
  }

  if (error instanceof AppError || cause instanceof AppError) {
    const appError = error instanceof AppError ? error : cause;

    if (appError.code === 'URL_UNRESOLVABLE') {
      return {
        rootCause: 'DNS_ERROR',
        errorMessage: 'DNS lookup failed for the monitor hostname.',
      };
    }

    return {
      rootCause: 'SSRF_BLOCKED',
      errorMessage: appError.message,
    };
  }

  if (DNS_ERROR_CODES.has(code)) {
    return {
      rootCause: 'DNS_ERROR',
      errorMessage: 'DNS lookup failed for the monitor hostname.',
    };
  }

  if (REFUSED_ERROR_CODES.has(code)) {
    return {
      rootCause: 'CONNECTION_REFUSED',
      errorMessage: 'The target refused the connection.',
    };
  }

  if (TIMEOUT_ERROR_CODES.has(code)) {
    return {
      rootCause: 'TIMEOUT',
      errorMessage: `The connection timed out after ${timeoutMs} ms.`,
    };
  }

  if (
    typeof code === 'string' &&
    (code.startsWith('CERT_') || code.startsWith('ERR_TLS_') || code.includes('SSL'))
  ) {
    return {
      rootCause: 'TLS_ERROR',
      errorMessage: 'The TLS handshake with the target failed.',
    };
  }

  return {
    rootCause: 'NETWORK_ERROR',
    errorMessage: code
      ? `The endpoint could not be reached (${code}).`
      : 'The endpoint could not be reached.',
  };
}

async function performHttpProbe(monitor) {
  const startedAt = performance.now();
  let didTimeout = false;
  let timeoutId;
  const controller = new AbortController();

  const deadline = new Promise((_resolve, reject) => {
    timeoutId = setTimeout(() => {
      didTimeout = true;
      controller.abort();

      const timeoutError = new Error('Probe deadline exceeded');
      timeoutError.code = 'PROBE_TIMEOUT';
      reject(timeoutError);
    }, monitor.timeoutMs);

    timeoutId.unref?.();
  });

  try {
    await Promise.race([assertSafeUrl(monitor.url), deadline]);

    const response = await Promise.race([
      axios.request({
        url: monitor.url,
        method: monitor.method,
        signal: controller.signal,
        validateStatus: () => true,
        maxRedirects: 0,
        proxy: false,
        responseType: 'text',
        maxContentLength: 1024 * 1024,
        headers: {
          Accept: '*/*',
          'User-Agent': 'PulseWatch/1.0 (endpoint uptime monitor)',
        },
        httpAgent,
        httpsAgent,
      }),
      deadline,
    ]);

    const responseTimeMs = Math.max(0, Math.round(performance.now() - startedAt));
    const checkedAt = new Date();

    if (response.status !== monitor.expectedStatus) {
      return {
        checkedAt,
        status: 'DOWN',
        httpStatus: response.status,
        responseTimeMs,
        rootCause: 'HTTP_STATUS_MISMATCH',
        errorMessage: `Expected HTTP ${monitor.expectedStatus} but received ${response.status}.`,
      };
    }

    if (responseTimeMs > monitor.latencyThresholdMs) {
      return {
        checkedAt,
        status: 'DEGRADED',
        httpStatus: response.status,
        responseTimeMs,
        rootCause: null,
        errorMessage: null,
      };
    }

    return {
      checkedAt,
      status: 'UP',
      httpStatus: response.status,
      responseTimeMs,
      rootCause: null,
      errorMessage: null,
    };
  } catch (error) {
    const responseTimeMs = Math.max(0, Math.round(performance.now() - startedAt));
    const classification = classifyError(error, {
      didTimeout,
      timeoutMs: monitor.timeoutMs,
    });

    return {
      checkedAt: new Date(),
      status: 'DOWN',
      httpStatus: null,
      responseTimeMs,
      ...classification,
      errorMessage: clampMessage(classification.errorMessage),
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function persistProbeResult(monitor, result, source) {
  const checkLog = await CheckLog.create({
    monitorId: monitor._id,
    status: result.status,
    httpStatus: result.httpStatus,
    responseTimeMs: result.responseTimeMs,
    errorMessage: result.errorMessage,
    checkedAt: result.checkedAt,
  });

  const isFailure = result.status === 'DOWN';
  const consecutiveFailures = isFailure ? monitor.consecutiveFailures + 1 : 0;
  const thresholdReached = isFailure && consecutiveFailures >= monitor.failureThreshold;
  const nextStatus = isFailure
    ? thresholdReached
      ? 'DOWN'
      : monitor.currentStatus
    : result.status;
  const nextCheckAt = new Date(
    result.checkedAt.getTime() + monitor.intervalSec * 1000,
  );

  const updatedMonitor = await Monitor.findByIdAndUpdate(
    monitor._id,
    {
      $set: {
        currentStatus: nextStatus,
        consecutiveFailures,
        lastCheckedAt: result.checkedAt,
        nextCheckAt,
      },
    },
    { returnDocument: 'after', runValidators: true },
  );

  if (!updatedMonitor) {
    await CheckLog.deleteOne({ _id: checkLog._id });
    return {
      skipped: true,
      reason: 'MONITOR_DELETED',
      monitorId: String(monitor._id),
    };
  }

  let incident = null;
  let incidentOpened = false;
  let incidentResolved = false;

  if (isFailure) {
    const incidentResult = await recordIncidentFailure({
      monitorId: monitor._id,
      userId: monitor.userId,
      rootCause: result.rootCause ?? 'UNKNOWN',
      occurredAt: result.checkedAt,
      initialFailedChecksCount: consecutiveFailures,
      // Open an incident only on the transition into DOWN. This prevents a
      // manually resolved incident from being recreated by every later probe
      // while the monitor is still failing.
      shouldOpen: thresholdReached && monitor.currentStatus !== 'DOWN',
    });

    incident = incidentResult.incident;
    incidentOpened = incidentResult.opened;
  } else {
    incident = await resolveOpenIncidentForMonitor(monitor._id, result.checkedAt);
    incidentResolved = Boolean(incident);
  }

  if (monitor.currentStatus !== nextStatus) {
    logger.info(
      {
        monitorId: String(monitor._id),
        previousStatus: monitor.currentStatus,
        currentStatus: nextStatus,
        source,
      },
      'Monitor state changed',
    );
  }

  if (incidentOpened) {
    logger.warn(
      {
        monitorId: String(monitor._id),
        incidentId: String(incident._id),
        rootCause: result.rootCause,
      },
      'Incident opened',
    );
  }

  if (incidentResolved) {
    logger.info(
      {
        monitorId: String(monitor._id),
        incidentId: String(incident._id),
      },
      'Incident auto-resolved',
    );
  }

  return {
    skipped: false,
    source,
    monitor: updatedMonitor,
    check: checkLog,
    incident,
    incidentOpened,
    incidentResolved,
  };
}

export async function probeMonitor(monitorId, { source = 'scheduler' } = {}) {
  const key = String(monitorId);

  if (inFlightMonitorChecks.has(key)) {
    return {
      skipped: true,
      reason: 'CHECK_IN_PROGRESS',
      monitorId: key,
    };
  }

  inFlightMonitorChecks.add(key);

  try {
    const monitor = await Monitor.findById(monitorId).lean();

    if (!monitor) {
      return { skipped: true, reason: 'MONITOR_NOT_FOUND', monitorId: key };
    }

    const result = await performHttpProbe(monitor);
    return persistProbeResult(monitor, result, source);
  } finally {
    inFlightMonitorChecks.delete(key);
  }
}

export function isMonitorCheckInProgress(monitorId) {
  return inFlightMonitorChecks.has(String(monitorId));
}

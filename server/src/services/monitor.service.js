import { Monitor } from '../models/Monitor.js';
import { CheckLog } from '../models/CheckLog.js';
import { Incident } from '../models/Incident.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { assertSafeUrl } from '../utils/ssrfGuard.js';
import {
  getCheckTimeSeries,
  getDashboardSummary,
  getMonitorListStats,
  getMonitorMetrics,
  getRecentChecks,
} from './analytics.service.js';
import { getOpenIncidentForMonitor } from './incident.service.js';
import { probeMonitor } from './probe.service.js';

const SCHEDULING_FIELDS = new Set([
  'url',
  'method',
  'expectedStatus',
  'timeoutMs',
  'latencyThresholdMs',
  'intervalSec',
  'failureThreshold',
]);

async function findOwnedMonitor(monitorId, userId) {
  const monitor = await Monitor.findOne({ _id: monitorId, userId });

  if (!monitor) {
    throw new AppError(404, 'MONITOR_NOT_FOUND', 'Monitor not found.');
  }

  return monitor;
}

export async function listMonitors(userId, { search, status, limit }) {
  const filter = { userId };

  if (status) {
    filter.currentStatus = status;
  }

  if (search) {
    const searchPattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: searchPattern }, { url: searchPattern }];
  }

  const monitors = await Monitor.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
  const statsById = await getMonitorListStats(monitors.map((monitor) => monitor._id));

  return monitors.map((monitor) => ({
    ...monitor,
    metrics: statsById.get(String(monitor._id)) ?? null,
  }));
}

export async function getMonitorsSummary(userId) {
  return getDashboardSummary(userId);
}

export async function createMonitor(userId, input) {
  const safeUrl = await assertSafeUrl(input.url, { allowUnresolvable: true });

  const monitor = await Monitor.create({
    userId,
    name: input.name,
    url: safeUrl.href,
    method: input.method,
    expectedStatus: input.expectedStatus,
    timeoutMs: input.timeoutMs,
    latencyThresholdMs: input.latencyThresholdMs,
    intervalSec: input.intervalSec,
    failureThreshold: input.failureThreshold,
    isPaused: input.isPaused,
    currentStatus: 'PENDING',
    consecutiveFailures: 0,
    lastCheckedAt: null,
    nextCheckAt: input.isPaused ? null : new Date(),
  });

  return monitor.toObject();
}

export async function getMonitorDetail(monitorId, userId) {
  const monitor = await findOwnedMonitor(monitorId, userId);

  const [metrics, openIncident] = await Promise.all([
    getMonitorMetrics(monitor._id),
    getOpenIncidentForMonitor(monitor._id),
  ]);

  return {
    monitor: monitor.toObject(),
    metrics,
    openIncident,
  };
}

export async function updateMonitor(monitorId, userId, updates) {
  const monitor = await findOwnedMonitor(monitorId, userId);
  const configurationChanged = Object.keys(updates).some((field) => SCHEDULING_FIELDS.has(field));

  if (updates.url) {
    const safeUrl = await assertSafeUrl(updates.url, { allowUnresolvable: true });
    updates = { ...updates, url: safeUrl.href };
  }

  Object.assign(monitor, updates);

  if (updates.isPaused === true) {
    monitor.nextCheckAt = null;
  } else if (
    updates.isPaused === false ||
    (configurationChanged && monitor.isPaused === false)
  ) {
    monitor.nextCheckAt = new Date();
  }

  await monitor.save();

  return monitor.toObject();
}

export async function deleteMonitor(monitorId, userId) {
  const monitor = await findOwnedMonitor(monitorId, userId);

  // Delete the monitor first so an in-flight probe that reaches persistence
  // cannot attach fresh logs or incidents to a monitor that no longer exists.
  await Monitor.deleteOne({ _id: monitor._id, userId });
  await Promise.all([
    CheckLog.deleteMany({ monitorId: monitor._id }),
    Incident.deleteMany({ monitorId: monitor._id }),
  ]);

  return { _id: monitor._id };
}

export async function checkMonitorNow(monitorId, userId) {
  const monitor = await findOwnedMonitor(monitorId, userId);
  const result = await probeMonitor(monitor._id, { source: 'manual' });

  if (result.skipped) {
    if (result.reason === 'CHECK_IN_PROGRESS') {
      throw new AppError(
        409,
        'CHECK_IN_PROGRESS',
        'A check for this monitor is already in progress.',
      );
    }

    if (result.reason === 'MONITOR_NOT_FOUND') {
      throw new AppError(404, 'MONITOR_NOT_FOUND', 'Monitor not found.');
    }

    throw new AppError(409, 'CHECK_SKIPPED', 'The monitor check could not be started.');
  }

  return {
    monitor: result.monitor.toObject(),
    check: result.check.toObject(),
    incident: result.incident ? result.incident.toObject() : null,
    incidentOpened: result.incidentOpened,
    incidentResolved: result.incidentResolved,
  };
}

export async function getMonitorChecks(monitorId, userId, { range, limit }) {
  const monitor = await findOwnedMonitor(monitorId, userId);

  const [timeSeries, logs] = await Promise.all([
    getCheckTimeSeries(monitor._id, { range }),
    getRecentChecks(monitor._id, limit),
  ]);

  return {
    range,
    series: timeSeries.series,
    logs,
  };
}

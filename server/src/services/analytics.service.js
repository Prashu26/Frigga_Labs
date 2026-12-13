import mongoose from 'mongoose';
import { CheckLog } from '../models/CheckLog.js';
import { Incident } from '../models/Incident.js';
import { Monitor } from '../models/Monitor.js';

const DAY_MS = 24 * 60 * 60 * 1000;

const EMPTY_WINDOW = Object.freeze({
  totalChecks: 0,
  successfulChecks: 0,
  uptimePct: null,
  avgResponseTimeMs: null,
});

function toObjectId(value) {
  return value instanceof mongoose.Types.ObjectId ? value : new mongoose.Types.ObjectId(value);
}

function round(value, precision = 2) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return null;
  }

  const factor = 10 ** precision;
  return Math.round(Number(value) * factor) / factor;
}

function buildWindowStats(summary) {
  if (!summary || !summary.totalChecks) {
    return { ...EMPTY_WINDOW };
  }

  return {
    totalChecks: summary.totalChecks,
    successfulChecks: summary.successfulChecks,
    uptimePct: round((summary.successfulChecks / summary.totalChecks) * 100),
    avgResponseTimeMs: round(summary.avgResponseTimeMs),
  };
}

export async function getMonitorMetrics(monitorId, now = new Date()) {
  const start24h = new Date(now.getTime() - DAY_MS);
  const start7d = new Date(now.getTime() - 7 * DAY_MS);

  const [result] = await CheckLog.aggregate([
    { $match: { monitorId: toObjectId(monitorId) } },
    {
      $facet: {
        last24h: [
          { $match: { checkedAt: { $gte: start24h } } },
          {
            $group: {
              _id: null,
              totalChecks: { $sum: 1 },
              successfulChecks: {
                $sum: { $cond: [{ $ne: ['$status', 'DOWN'] }, 1, 0] },
              },
              avgResponseTimeMs: { $avg: '$responseTimeMs' },
            },
          },
        ],
        last7d: [
          { $match: { checkedAt: { $gte: start7d } } },
          {
            $group: {
              _id: null,
              totalChecks: { $sum: 1 },
              successfulChecks: {
                $sum: { $cond: [{ $ne: ['$status', 'DOWN'] }, 1, 0] },
              },
              avgResponseTimeMs: { $avg: '$responseTimeMs' },
            },
          },
        ],
        lastCheck: [
          { $sort: { checkedAt: -1 } },
          { $limit: 1 },
          {
            $project: {
              _id: 0,
              status: 1,
              httpStatus: 1,
              responseTimeMs: 1,
              errorMessage: 1,
              checkedAt: 1,
            },
          },
        ],
      },
    },
  ]);

  return {
    last24h: buildWindowStats(result?.last24h?.[0]),
    last7d: buildWindowStats(result?.last7d?.[0]),
    lastCheck: result?.lastCheck?.[0] ?? null,
  };
}

export async function getMonitorListStats(monitorIds, now = new Date()) {
  if (monitorIds.length === 0) {
    return new Map();
  }

  const start24h = new Date(now.getTime() - DAY_MS);
  const objectIds = monitorIds.map(toObjectId);

  const [result] = await CheckLog.aggregate([
    { $match: { monitorId: { $in: objectIds } } },
    {
      $facet: {
        last24h: [
          { $match: { checkedAt: { $gte: start24h } } },
          {
            $group: {
              _id: '$monitorId',
              totalChecks: { $sum: 1 },
              successfulChecks: {
                $sum: { $cond: [{ $ne: ['$status', 'DOWN'] }, 1, 0] },
              },
              avgResponseTimeMs: { $avg: '$responseTimeMs' },
            },
          },
        ],
        latest: [
          { $sort: { checkedAt: -1 } },
          { $group: { _id: '$monitorId', lastCheck: { $first: '$$ROOT' } } },
          {
            $project: {
              _id: 1,
              lastCheck: {
                status: '$lastCheck.status',
                httpStatus: '$lastCheck.httpStatus',
                responseTimeMs: '$lastCheck.responseTimeMs',
                errorMessage: '$lastCheck.errorMessage',
                checkedAt: '$lastCheck.checkedAt',
              },
            },
          },
        ],
      },
    },
  ]);

  const statsById = new Map(
    (result?.last24h ?? []).map((entry) => [String(entry._id), buildWindowStats(entry)]),
  );
  const latestById = new Map(
    (result?.latest ?? []).map((entry) => [String(entry._id), entry.lastCheck]),
  );

  return new Map(
    objectIds.map((id) => {
      const key = String(id);
      return [
        key,
        {
          ...(statsById.get(key) ?? { ...EMPTY_WINDOW }),
          lastCheck: latestById.get(key) ?? null,
        },
      ];
    }),
  );
}

export async function getDashboardSummary(userId, now = new Date()) {
  const start24h = new Date(now.getTime() - DAY_MS);
  const monitors = await Monitor.find({ userId }).select('_id currentStatus').lean();

  const statusCounts = {
    PENDING: 0,
    UP: 0,
    DEGRADED: 0,
    DOWN: 0,
  };

  for (const monitor of monitors) {
    if (Object.hasOwn(statusCounts, monitor.currentStatus)) {
      statusCounts[monitor.currentStatus] += 1;
    }
  }

  const monitorIds = monitors.map((monitor) => monitor._id);
  const checkStatsPromise =
    monitorIds.length === 0
      ? Promise.resolve([])
      : CheckLog.aggregate([
          {
            $match: {
              monitorId: { $in: monitorIds },
              checkedAt: { $gte: start24h },
            },
          },
          {
            $group: {
              _id: null,
              totalChecks: { $sum: 1 },
              successfulChecks: {
                $sum: { $cond: [{ $ne: ['$status', 'DOWN'] }, 1, 0] },
              },
              avgResponseTimeMs: { $avg: '$responseTimeMs' },
            },
          },
        ]);

  const [checkStats, activeIncidents] = await Promise.all([
    checkStatsPromise,
    Incident.countDocuments({ userId, status: 'OPEN' }),
  ]);

  const overall = buildWindowStats(checkStats[0]);

  return {
    totalMonitors: monitors.length,
    statusCounts,
    activeIncidents,
    uptime24h: overall.uptimePct,
    avgResponseTimeMs24h: overall.avgResponseTimeMs,
    totalChecks24h: overall.totalChecks,
    generatedAt: now.toISOString(),
  };
}

function bucketSizeMs(range) {
  return range === '7d' ? 6 * 60 * 60 * 1000 : 30 * 60 * 1000;
}

export async function getCheckTimeSeries(monitorId, { range = '24h', now = new Date() } = {}) {
  const windowMs = range === '7d' ? 7 * DAY_MS : DAY_MS;
  const stepMs = bucketSizeMs(range);
  const start = new Date(now.getTime() - windowMs);
  const truncatedStart = new Date(Math.floor(start.getTime() / stepMs) * stepMs);

  const buckets = await CheckLog.aggregate([
    {
      $match: {
        monitorId: toObjectId(monitorId),
        checkedAt: { $gte: start },
      },
    },
    {
      $group: {
        _id:
          range === '7d'
            ? {
                $dateTrunc: {
                  date: '$checkedAt',
                  unit: 'hour',
                  binSize: 6,
                  timezone: 'UTC',
                },
              }
            : {
                $dateTrunc: {
                  date: '$checkedAt',
                  unit: 'minute',
                  binSize: 30,
                  timezone: 'UTC',
                },
              },
        totalChecks: { $sum: 1 },
        successfulChecks: {
          $sum: { $cond: [{ $ne: ['$status', 'DOWN'] }, 1, 0] },
        },
        avgResponseTimeMs: { $avg: '$responseTimeMs' },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  const bucketMap = new Map(buckets.map((bucket) => [bucket._id.getTime(), bucket]));
  const series = [];
  const end = now.getTime();

  for (let timestamp = truncatedStart.getTime(); timestamp <= end; timestamp += stepMs) {
    const bucket = bucketMap.get(timestamp);
    const totalChecks = bucket?.totalChecks ?? 0;

    series.push({
      timestamp: new Date(timestamp),
      totalChecks,
      successfulChecks: bucket?.successfulChecks ?? 0,
      uptimePct:
        totalChecks > 0
          ? round(((bucket?.successfulChecks ?? 0) / totalChecks) * 100)
          : null,
      avgResponseTimeMs: round(bucket?.avgResponseTimeMs),
    });
  }

  return { range, series };
}

export async function getRecentChecks(monitorId, limit = 50) {
  return CheckLog.find({ monitorId })
    .select('_id status httpStatus responseTimeMs errorMessage checkedAt')
    .sort({ checkedAt: -1 })
    .limit(limit)
    .lean();
}

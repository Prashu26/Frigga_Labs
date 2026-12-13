import { performance } from 'node:perf_hooks';
import mongoose from 'mongoose';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { resetTestDatabase, startTestDatabase, stopTestDatabase } from '../test/db.js';
import { startProbeTargetServer } from '../test/probeTargetServer.js';
import { CheckLog } from '../models/CheckLog.js';
import { Incident } from '../models/Incident.js';
import { Monitor } from '../models/Monitor.js';
import { resolveOpenIncidentForMonitor } from './incident.service.js';
import { probeMonitor } from './probe.service.js';

let target;

beforeAll(async () => {
  await startTestDatabase();
  target = await startProbeTargetServer();
});

afterEach(async () => {
  await resetTestDatabase();
});

afterAll(async () => {
  await target.close();
  await stopTestDatabase();
});

async function createMonitor(overrides = {}) {
  return Monitor.create({
    userId: new mongoose.Types.ObjectId(),
    name: 'Probe target',
    url: `${target.baseUrl}/up`,
    method: 'GET',
    expectedStatus: 200,
    timeoutMs: 2000,
    latencyThresholdMs: 1000,
    intervalSec: 60,
    failureThreshold: 2,
    nextCheckAt: new Date(),
    ...overrides,
  });
}

async function updateMonitor(monitorId, updates) {
  return Monitor.findByIdAndUpdate(
    monitorId,
    { $set: updates },
    { returnDocument: 'after', runValidators: true },
  );
}

describe('probe state machine', () => {
  it('moves UP -> DEGRADED -> DOWN and opens an incident only at the threshold', async () => {
    const monitor = await createMonitor({ failureThreshold: 2, latencyThresholdMs: 1000 });

    const up = await probeMonitor(monitor._id);

    expect(up.skipped).toBe(false);
    expect(up.check.status).toBe('UP');
    expect(up.check.httpStatus).toBe(200);
    expect(up.monitor.currentStatus).toBe('UP');
    expect(up.monitor.consecutiveFailures).toBe(0);
    expect(up.incident).toBeNull();
    expect(up.incidentOpened).toBe(false);

    await updateMonitor(monitor._id, {
      url: `${target.baseUrl}/slow`,
      latencyThresholdMs: 10,
    });

    const degraded = await probeMonitor(monitor._id);

    expect(degraded.check.status).toBe('DEGRADED');
    expect(degraded.check.responseTimeMs).toBeGreaterThan(10);
    expect(degraded.monitor.currentStatus).toBe('DEGRADED');
    expect(degraded.monitor.consecutiveFailures).toBe(0);

    await updateMonitor(monitor._id, { url: `${target.baseUrl}/down` });

    const firstFailure = await probeMonitor(monitor._id);

    expect(firstFailure.check.status).toBe('DOWN');
    expect(firstFailure.check.errorMessage).toBe('Expected HTTP 200 but received 503.');
    expect(firstFailure.monitor.consecutiveFailures).toBe(1);
    // A failure below the threshold keeps the last known state.
    expect(firstFailure.monitor.currentStatus).toBe('DEGRADED');
    expect(firstFailure.incident).toBeNull();
    expect(firstFailure.incidentOpened).toBe(false);
    expect(await Incident.countDocuments()).toBe(0);

    const secondFailure = await probeMonitor(monitor._id);

    expect(secondFailure.monitor.consecutiveFailures).toBe(2);
    expect(secondFailure.monitor.currentStatus).toBe('DOWN');
    expect(secondFailure.incidentOpened).toBe(true);
    expect(secondFailure.incident).not.toBeNull();
    expect(secondFailure.incident.status).toBe('OPEN');
    expect(secondFailure.incident.rootCause).toBe('HTTP_STATUS_MISMATCH');
    expect(secondFailure.incident.failedChecksCount).toBe(2);

    const thirdFailure = await probeMonitor(monitor._id);

    expect(thirdFailure.incidentOpened).toBe(false);
    expect(thirdFailure.incident._id.toString()).toBe(secondFailure.incident._id.toString());
    expect(thirdFailure.incident.failedChecksCount).toBe(3);
    expect(await Incident.countDocuments({ status: 'OPEN' })).toBe(1);

    await updateMonitor(monitor._id, {
      url: `${target.baseUrl}/up`,
      latencyThresholdMs: 1000,
    });

    const recovered = await probeMonitor(monitor._id);

    expect(recovered.check.status).toBe('UP');
    expect(recovered.monitor.currentStatus).toBe('UP');
    expect(recovered.monitor.consecutiveFailures).toBe(0);
    expect(recovered.incidentResolved).toBe(true);

    const resolvedIncident = await Incident.findById(secondFailure.incident._id).lean();

    expect(resolvedIncident.status).toBe('RESOLVED');
    expect(resolvedIncident.resolvedAt).toBeInstanceOf(Date);
    expect(resolvedIncident.durationSec).toBeGreaterThanOrEqual(0);
    expect(await Incident.countDocuments({ status: 'OPEN' })).toBe(0);

    const logs = await CheckLog.find({ monitorId: monitor._id }).sort({ _id: 1 }).lean();

    expect(logs.map((log) => log.status)).toEqual([
      'UP',
      'DEGRADED',
      'DOWN',
      'DOWN',
      'DOWN',
      'UP',
    ]);
  });

  it('does not recreate a manually resolved incident while the monitor is still DOWN', async () => {
    const monitor = await createMonitor({
      url: `${target.baseUrl}/down`,
      failureThreshold: 1,
    });

    const opened = await probeMonitor(monitor._id);

    expect(opened.incidentOpened).toBe(true);
    expect(opened.monitor.currentStatus).toBe('DOWN');

    const manuallyResolved = await resolveOpenIncidentForMonitor(monitor._id);

    expect(manuallyResolved.status).toBe('RESOLVED');

    const stillFailing = await probeMonitor(monitor._id);

    expect(stillFailing.check.status).toBe('DOWN');
    expect(stillFailing.monitor.currentStatus).toBe('DOWN');
    expect(stillFailing.incident).toBeNull();
    expect(stillFailing.incidentOpened).toBe(false);
    expect(await Incident.countDocuments({ status: 'OPEN' })).toBe(0);
    expect(await Incident.countDocuments()).toBe(1);
  });

  it('records exactly one log when overlapping probes race for the same monitor', async () => {
    const monitor = await createMonitor({
      url: `${target.baseUrl}/slow`,
      latencyThresholdMs: 1000,
    });

    const results = await Promise.all([
      probeMonitor(monitor._id),
      probeMonitor(monitor._id),
    ]);

    const skipped = results.filter((result) => result.skipped);

    expect(skipped).toHaveLength(1);
    expect(skipped[0].reason).toBe('CHECK_IN_PROGRESS');

    const completed = results.find((result) => !result.skipped);

    expect(completed.check.status).toBe('UP');
    expect(await CheckLog.countDocuments({ monitorId: monitor._id })).toBe(1);
  });

  it('classifies probe deadline timeouts and opens an incident when threshold is one', async () => {
    const monitor = await createMonitor({
      url: `${target.baseUrl}/timeout`,
      timeoutMs: 500,
      failureThreshold: 1,
    });

    const startedAt = performance.now();
    const result = await probeMonitor(monitor._id);
    const elapsedMs = performance.now() - startedAt;

    expect(result.check.status).toBe('DOWN');
    expect(result.check.httpStatus).toBeNull();
    expect(result.check.errorMessage).toBe('Probe timed out after 500 ms.');
    expect(elapsedMs).toBeGreaterThanOrEqual(450);
    expect(elapsedMs).toBeLessThan(5000);
    expect(result.incidentOpened).toBe(true);
    expect(result.incident.rootCause).toBe('TIMEOUT');
  });
});

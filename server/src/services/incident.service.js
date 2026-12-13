import { Incident } from '../models/Incident.js';
import { AppError } from '../utils/AppError.js';

function serializeIncident(incident) {
  const plain = incident.toObject ? incident.toObject() : incident;
  const monitor = plain.monitorId;

  if (monitor && typeof monitor === 'object' && monitor._id) {
    return {
      ...plain,
      monitorId: monitor._id,
      monitor: {
        _id: monitor._id,
        name: monitor.name,
        url: monitor.url,
        method: monitor.method,
        currentStatus: monitor.currentStatus,
      },
    };
  }

  return { ...plain, monitor: null };
}

/**
 * Increments an existing OPEN incident or creates one once the monitor's
 * consecutive failure count has reached its threshold.
 */
export async function recordIncidentFailure({
  monitorId,
  userId,
  rootCause,
  occurredAt,
  initialFailedChecksCount,
  shouldOpen,
}) {
  const existingIncident = await Incident.findOne({ monitorId, status: 'OPEN' });

  if (existingIncident) {
    const incident = await Incident.findOneAndUpdate(
      { _id: existingIncident._id, status: 'OPEN' },
      { $inc: { failedChecksCount: 1 } },
      { returnDocument: 'after', runValidators: true },
    );

    return { incident, opened: false };
  }

  if (!shouldOpen) {
    return { incident: null, opened: false };
  }

  try {
    const incident = await Incident.create({
      monitorId,
      userId,
      status: 'OPEN',
      startedAt: occurredAt,
      rootCause,
      failedChecksCount: Math.max(1, initialFailedChecksCount),
    });

    return { incident, opened: true };
  } catch (error) {
    // The partial unique index can fire if a concurrent probe opened the
    // incident between the findOne above and this insert.
    if (error?.code === 11000) {
      const incident = await Incident.findOneAndUpdate(
        { monitorId, status: 'OPEN' },
        { $inc: { failedChecksCount: 1 } },
        { returnDocument: 'after', runValidators: true },
      );

      return { incident, opened: false };
    }

    throw error;
  }
}

export async function resolveOpenIncidentForMonitor(monitorId, resolvedAt = new Date()) {
  const openIncident = await Incident.findOne({ monitorId, status: 'OPEN' });

  if (!openIncident) {
    return null;
  }

  const durationSec = Math.max(
    0,
    Math.round((resolvedAt.getTime() - openIncident.startedAt.getTime()) / 1000),
  );

  return Incident.findOneAndUpdate(
    { _id: openIncident._id, status: 'OPEN' },
    {
      $set: {
        status: 'RESOLVED',
        resolvedAt,
        durationSec,
      },
    },
    { returnDocument: 'after', runValidators: true },
  );
}

export async function getOpenIncidentForMonitor(monitorId) {
  return Incident.findOne({ monitorId, status: 'OPEN' }).lean();
}

export async function listIncidents(userId, { status, monitorId, page, limit }) {
  const filter = { userId };

  if (status) {
    filter.status = status;
  }

  if (monitorId) {
    filter.monitorId = monitorId;
  }

  const skip = (page - 1) * limit;

  const [incidents, total] = await Promise.all([
    Incident.find(filter)
      .sort({ startedAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('monitorId', 'name url method currentStatus')
      .lean(),
    Incident.countDocuments(filter),
  ]);

  return {
    incidents: incidents.map(serializeIncident),
    pagination: {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    },
  };
}

export async function getIncidentForUser(incidentId, userId) {
  const incident = await Incident.findOne({ _id: incidentId, userId })
    .populate('monitorId', 'name url method currentStatus')
    .lean();

  if (!incident) {
    throw new AppError(404, 'INCIDENT_NOT_FOUND', 'Incident not found.');
  }

  return serializeIncident(incident);
}

export async function resolveIncidentForUser(incidentId, userId) {
  const incident = await Incident.findOne({ _id: incidentId, userId });

  if (!incident) {
    throw new AppError(404, 'INCIDENT_NOT_FOUND', 'Incident not found.');
  }

  if (incident.status === 'OPEN') {
    const resolvedAt = new Date();
    incident.status = 'RESOLVED';
    incident.resolvedAt = resolvedAt;
    incident.durationSec = Math.max(
      0,
      Math.round((resolvedAt.getTime() - incident.startedAt.getTime()) / 1000),
    );
    await incident.save();
  }

  return getIncidentForUser(incidentId, userId);
}

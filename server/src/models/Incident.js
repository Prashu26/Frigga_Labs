import mongoose from 'mongoose';
import { INCIDENT_STATUSES } from './constants.js';

const nullableIntegerValidator = {
  validator: (value) => value === null || value === undefined || Number.isInteger(value),
  message: '{PATH} must be a whole number',
};

const incidentSchema = new mongoose.Schema(
  {
    // Indexed as the leading field of two compound indexes below.
    monitorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Monitor',
      required: [true, 'Incident monitor is required'],
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Incident owner is required'],
    },
    status: {
      type: String,
      enum: {
        values: INCIDENT_STATUSES,
        message: '{VALUE} is not a valid incident status',
      },
      default: 'OPEN',
    },
    startedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    durationSec: {
      type: Number,
      default: null,
      min: [0, 'Incident duration cannot be negative'],
      validate: nullableIntegerValidator,
    },
    rootCause: {
      type: String,
      required: [true, 'Incident root cause is required'],
      trim: true,
      maxlength: [500, 'Root cause must contain at most 500 characters'],
    },
    failedChecksCount: {
      type: Number,
      default: 0,
      min: [0, 'Failed check count cannot be negative'],
      validate: nullableIntegerValidator,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

// Incident history for a single monitor.
incidentSchema.index({ monitorId: 1, startedAt: -1 }, { name: 'monitor_incidents_recent' });

// Filterable incident list, scoped to an authenticated user.
incidentSchema.index(
  { userId: 1, status: 1, startedAt: -1 },
  { name: 'user_incidents_filter' },
);

// A monitor may have at most one OPEN incident. This partial unique index
// closes the race between a scheduled probe and a manual "Check Now".
incidentSchema.index(
  { monitorId: 1, status: 1 },
  {
    name: 'one_open_incident_per_monitor',
    unique: true,
    partialFilterExpression: { status: 'OPEN' },
  },
);

export const Incident = mongoose.models.Incident ?? mongoose.model('Incident', incidentSchema);

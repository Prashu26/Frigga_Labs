import mongoose from 'mongoose';
import { HTTP_METHODS, MONITOR_INTERVALS_SEC, MONITOR_STATUSES } from './constants.js';

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && Boolean(url.hostname);
  } catch {
    return false;
  }
}

const integerValidator = {
  validator: (value) => Number.isInteger(value),
  message: '{PATH} must be a whole number',
};

const monitorSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Monitor owner is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Monitor name is required'],
      trim: true,
      minlength: [2, 'Monitor name must contain at least 2 characters'],
      maxlength: [100, 'Monitor name must contain at most 100 characters'],
    },
    url: {
      type: String,
      required: [true, 'Monitor URL is required'],
      trim: true,
      maxlength: [2048, 'Monitor URL must contain at most 2048 characters'],
      validate: {
        validator: isHttpUrl,
        message: 'Monitor URL must be a valid HTTP or HTTPS URL',
      },
    },
    method: {
      type: String,
      enum: {
        values: HTTP_METHODS,
        message: '{VALUE} is not a supported HTTP method',
      },
      uppercase: true,
      default: 'GET',
    },
    expectedStatus: {
      type: Number,
      default: 200,
      min: [100, 'Expected status must be at least 100'],
      max: [599, 'Expected status must be at most 599'],
      validate: integerValidator,
    },
    timeoutMs: {
      type: Number,
      default: 5000,
      min: [500, 'Timeout must be at least 500 ms'],
      max: [15000, 'Timeout must be at most 15000 ms'],
      validate: integerValidator,
    },
    latencyThresholdMs: {
      type: Number,
      default: 1000,
      min: [1, 'Latency threshold must be at least 1 ms'],
      max: [60000, 'Latency threshold must be at most 60000 ms'],
      validate: integerValidator,
    },
    intervalSec: {
      type: Number,
      enum: {
        values: MONITOR_INTERVALS_SEC,
        message: '{VALUE} is not a supported check interval',
      },
      default: 60,
    },
    failureThreshold: {
      type: Number,
      default: 2,
      min: [1, 'Failure threshold must be at least 1'],
      validate: integerValidator,
    },
    isPaused: {
      type: Boolean,
      default: false,
    },
    currentStatus: {
      type: String,
      enum: {
        values: MONITOR_STATUSES,
        message: '{VALUE} is not a valid monitor status',
      },
      default: 'PENDING',
    },
    consecutiveFailures: {
      type: Number,
      default: 0,
      min: [0, 'Consecutive failures cannot be negative'],
      validate: integerValidator,
    },
    lastCheckedAt: {
      type: Date,
      default: null,
    },
    nextCheckAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export const Monitor = mongoose.models.Monitor ?? mongoose.model('Monitor', monitorSchema);

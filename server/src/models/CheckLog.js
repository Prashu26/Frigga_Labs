import mongoose from 'mongoose';
import { CHECK_LOG_TTL_SECONDS, CHECK_STATUSES } from './constants.js';

const nullableIntegerValidator = {
  validator: (value) => value === null || value === undefined || Number.isInteger(value),
  message: '{PATH} must be a whole number',
};

const checkLogSchema = new mongoose.Schema(
  {
    // The compound index below starts with monitorId, so it also serves
    // monitorId-only lookups without a redundant single-field index.
    monitorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Monitor',
      required: [true, 'Check log monitor is required'],
    },
    status: {
      type: String,
      enum: {
        values: CHECK_STATUSES,
        message: '{VALUE} is not a valid check status',
      },
      required: [true, 'Check status is required'],
    },
    httpStatus: {
      type: Number,
      default: null,
      min: [100, 'HTTP status must be at least 100'],
      max: [599, 'HTTP status must be at most 599'],
      validate: nullableIntegerValidator,
    },
    responseTimeMs: {
      type: Number,
      default: null,
      min: [0, 'Response time cannot be negative'],
      validate: nullableIntegerValidator,
    },
    errorMessage: {
      type: String,
      default: null,
      trim: true,
      maxlength: [1000, 'Error message must contain at most 1000 characters'],
    },
    checkedAt: {
      type: Date,
      default: Date.now,
      required: true,
      // MongoDB TTL index: remove each check log seven days after it occurred.
      expires: CHECK_LOG_TTL_SECONDS,
    },
  },
  {
    timestamps: false,
    versionKey: false,
  },
);

// Newest-first check history for charts, monitor details, and uptime windows.
checkLogSchema.index({ monitorId: 1, checkedAt: -1 }, { name: 'monitor_checks_recent' });

export const CheckLog = mongoose.models.CheckLog ?? mongoose.model('CheckLog', checkLogSchema);

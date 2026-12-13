import { z } from 'zod';
import {
  HTTP_METHODS,
  MONITOR_INTERVALS_SEC,
  MONITOR_STATUSES,
} from '../models/constants.js';
import { objectIdSchema } from './common.schema.js';

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && Boolean(url.hostname);
  } catch {
    return false;
  }
}

const monitorUrlSchema = z
  .string()
  .trim()
  .min(1, 'URL is required')
  .max(2048, 'URL must contain at most 2048 characters')
  .refine(isHttpUrl, 'URL must be a valid HTTP or HTTPS URL');

const monitorNameSchema = z
  .string()
  .trim()
  .min(2, 'Monitor name must contain at least 2 characters')
  .max(100, 'Monitor name must contain at most 100 characters');

const methodSchema = z.enum([...HTTP_METHODS]);
const intervalSchema = z.union(MONITOR_INTERVALS_SEC.map((value) => z.literal(value)));
const expectedStatusSchema = z.number().int().min(100).max(599);
const timeoutSchema = z.number().int().min(500).max(15_000);
const latencyThresholdSchema = z.number().int().min(1).max(60_000);
const failureThresholdSchema = z.number().int().min(1).max(10);

export const createMonitorSchema = z
  .object({
    name: monitorNameSchema,
    url: monitorUrlSchema,
    method: methodSchema.default('GET'),
    expectedStatus: expectedStatusSchema.default(200),
    timeoutMs: timeoutSchema.default(5000),
    latencyThresholdMs: latencyThresholdSchema.default(1000),
    intervalSec: intervalSchema.default(60),
    failureThreshold: failureThresholdSchema.default(2),
    isPaused: z.boolean().default(false),
  })
  .strict();

export const updateMonitorSchema = z
  .object({
    name: monitorNameSchema.optional(),
    url: monitorUrlSchema.optional(),
    method: methodSchema.optional(),
    expectedStatus: expectedStatusSchema.optional(),
    timeoutMs: timeoutSchema.optional(),
    latencyThresholdMs: latencyThresholdSchema.optional(),
    intervalSec: intervalSchema.optional(),
    failureThreshold: failureThresholdSchema.optional(),
    isPaused: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update',
  });

export const monitorIdParamsSchema = z.object({
  monitorId: objectIdSchema('Monitor ID'),
});

export const listMonitorsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum([...MONITOR_STATUSES]).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

export const monitorChecksQuerySchema = z.object({
  range: z.enum(['24h', '7d']).default('24h'),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

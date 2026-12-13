import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ quiet: true });

const mongoUriSchema = z
  .string()
  .trim()
  .min(1, 'MONGODB_URI is required')
  .refine(
    (value) => /^mongodb(?:\+srv)?:\/\/\S+$/.test(value),
    'MONGODB_URI must start with mongodb:// or mongodb+srv://',
  );

function isHttpOrigin(value) {
  try {
    const url = new URL(value);
    const isHttp = url.protocol === 'http:' || url.protocol === 'https:';
    return isHttp && url.origin === value;
  } catch {
    return false;
  }
}

const corsOriginsSchema = z
  .string()
  .trim()
  .min(1)
  .default('http://localhost:5173')
  .transform((value) => [
    ...new Set(
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  ])
  .refine((origins) => origins.length > 0, 'At least one CORS origin is required')
  .refine(
    (origins) => origins.every(isHttpOrigin),
    'CORS_ORIGINS must contain comma-separated HTTP(S) origins without paths',
  );

const trustProxySchema = z
  .string()
  .trim()
  .default('false')
  .transform((value, context) => {
    if (value === 'false') {
      return false;
    }

    if (value === 'true') {
      return true;
    }

    const hops = Number(value);
    if (Number.isInteger(hops) && hops >= 1 && hops <= 10) {
      return hops;
    }

    context.addIssue({
      code: 'custom',
      message: 'TRUST_PROXY must be "true", "false", or a hop count from 1 to 10',
    });

    return z.NEVER;
  });

const environmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: mongoUriSchema.default('mongodb://127.0.0.1:27017/pulswatch'),

  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters long'),
  JWT_EXPIRES_IN: z
    .string()
    .regex(/^\d+[smhd]$/, 'JWT_EXPIRES_IN must look like 15m, 12h, or 7d')
    .default('7d'),

  CORS_ORIGINS: corsOriginsSchema,
  TRUST_PROXY: trustProxySchema,

  ALLOW_PRIVATE_URLS: z
    .enum(['true', 'false'], { error: 'ALLOW_PRIVATE_URLS must be "true" or "false"' })
    .default('false')
    .transform((value) => value === 'true'),

  PROBE_CONCURRENCY: z.coerce.number().int().min(1).max(20).default(5),
  SCHEDULER_TICK_MS: z.coerce.number().int().min(1000).max(60_000).default(5000),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),

  SEED_DEMO_NAME: z.string().trim().min(2).max(80).default('Demo User'),
  SEED_DEMO_EMAIL: z
    .string()
    .trim()
    .email()
    .max(254)
    .default('demo@pulswatch.app')
    .transform((value) => value.toLowerCase()),
  SEED_DEMO_PASSWORD: z.string().min(8).max(128).default('Demo1234!'),
});

const result = environmentSchema.safeParse(process.env);

if (!result.success) {
  const details = result.error.issues
    .map((issue) => `  - ${issue.path.join('.') || 'environment'}: ${issue.message}`)
    .join('\n');

  throw new Error(`Invalid environment configuration:\n${details}`);
}

export const env = Object.freeze(result.data);

import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { Monitor } from '../models/Monitor.js';
import { User } from '../models/User.js';

const BCRYPT_ROUNDS = 12;

function buildDemoMonitors(baseUrl) {
  return [
    {
      name: 'Mock Healthy Endpoint',
      url: `${baseUrl}/api/mock/healthy`,
      method: 'GET',
      expectedStatus: 200,
      timeoutMs: 5000,
      latencyThresholdMs: 1000,
      intervalSec: 60,
      failureThreshold: 2,
      isPaused: false,
    },
    {
      name: 'Mock Slow Endpoint',
      url: `${baseUrl}/api/mock/slow`,
      method: 'GET',
      expectedStatus: 200,
      timeoutMs: 5000,
      latencyThresholdMs: 1000,
      intervalSec: 60,
      failureThreshold: 2,
      isPaused: false,
    },
    {
      name: 'Mock Flaky Endpoint',
      url: `${baseUrl}/api/mock/flaky`,
      method: 'GET',
      expectedStatus: 200,
      timeoutMs: 5000,
      latencyThresholdMs: 1000,
      intervalSec: 60,
      failureThreshold: 2,
      isPaused: false,
    },
    {
      name: 'Mock Down Endpoint',
      url: `${baseUrl}/api/mock/down`,
      method: 'GET',
      expectedStatus: 200,
      timeoutMs: 5000,
      latencyThresholdMs: 1000,
      intervalSec: 60,
      failureThreshold: 1,
      isPaused: false,
    },
  ];
}

async function seedUser() {
  const passwordHash = await bcrypt.hash(env.SEED_DEMO_PASSWORD, BCRYPT_ROUNDS);

  return User.findOneAndUpdate(
    { email: env.SEED_DEMO_EMAIL },
    {
      $setOnInsert: {
        name: env.SEED_DEMO_NAME,
        passwordHash,
      },
    },
    {
      upsert: true,
      returnDocument: 'after',
      setDefaultsOnInsert: true,
    },
  );
}

async function seedMonitors(user, definitions) {
  const summary = { created: 0, updated: 0 };

  for (const definition of definitions) {
    const existing = await Monitor.exists({ userId: user._id, name: definition.name });

    await Monitor.findOneAndUpdate(
      { userId: user._id, name: definition.name },
      {
        $set: definition,
        $setOnInsert: {
          currentStatus: 'PENDING',
          consecutiveFailures: 0,
          lastCheckedAt: null,
          nextCheckAt: new Date(),
        },
      },
      {
        upsert: true,
        returnDocument: 'after',
        setDefaultsOnInsert: true,
      },
    );

    if (existing) {
      summary.updated += 1;
    } else {
      summary.created += 1;
    }
  }

  return summary;
}

async function seed() {
  if (!env.ALLOW_PRIVATE_URLS) {
    throw new Error(
      'Seeding demo monitors targets the local mock API. Set ALLOW_PRIVATE_URLS=true in server/.env before running npm run seed.',
    );
  }

  await connectDatabase();

  try {
    const user = await seedUser();
    const baseUrl = `http://127.0.0.1:${env.PORT}`;
    const monitors = await seedMonitors(user, buildDemoMonitors(baseUrl));

    logger.info(
      {
        user: { id: String(user._id), email: user.email },
        monitors,
        baseUrl,
      },
      'PulseWatch demo data seeded',
    );

    logger.info(
      {
        email: env.SEED_DEMO_EMAIL,
        password: env.SEED_DEMO_PASSWORD,
      },
      'Demo credentials ready (change these outside local development)',
    );
  } finally {
    await disconnectDatabase();
  }
}

seed().catch((error) => {
  logger.error({ err: error }, 'PulseWatch seed failed');
  process.exitCode = 1;
});

import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { CheckLog } from '../models/CheckLog.js';
import { Incident } from '../models/Incident.js';
import { Monitor } from '../models/Monitor.js';

let mongod = null;

export async function startTestDatabase() {
  mongod = await MongoMemoryServer.create({
    instance: {
      dbName: 'pulswatch_test',
    },
  });

  await connectDatabase(mongod.getUri('pulswatch_test'));

  // Build indexes up front so the partial unique index that enforces a single
  // OPEN incident per monitor is active for the lifetime of the suite.
  await Promise.all([Monitor.init(), Incident.init(), CheckLog.init()]);
}

export async function resetTestDatabase() {
  await Promise.all([
    Monitor.deleteMany({}),
    Incident.deleteMany({}),
    CheckLog.deleteMany({}),
  ]);
}

export async function stopTestDatabase() {
  await disconnectDatabase();

  if (mongod) {
    await mongod.stop();
    mongod = null;
  }
}

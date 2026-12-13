import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';

mongoose.set('strictQuery', true);

mongoose.connection.on('error', (error) => {
  logger.error({ err: error }, 'MongoDB connection error');
});

mongoose.connection.on('disconnected', () => {
  logger.warn('MongoDB connection disconnected');
});

const connectionOptions = {
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 10_000,
  socketTimeoutMS: 45_000,
  // PulseWatch is a single-node app. Indexes are created at startup so Docker
  // and local environments behave identically. Larger deployments should run
  // explicit index migrations and disable autoIndex.
  autoIndex: true,
};

export async function connectDatabase(uri = env.MONGODB_URI) {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.asPromise();
    return mongoose.connection;
  }

  await mongoose.connect(uri, connectionOptions);

  logger.info(
    {
      database: mongoose.connection.name,
      host: mongoose.connection.host,
    },
    'MongoDB connected',
  );

  return mongoose.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState === 0) {
    return;
  }

  await mongoose.disconnect();
  logger.info('MongoDB disconnected cleanly');
}

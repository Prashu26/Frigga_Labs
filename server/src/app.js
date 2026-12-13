import { randomUUID } from 'node:crypto';
import compression from 'compression';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware.js';
import apiRouter from './routes/index.js';

function requestLogLevel(request, response, error) {
  if (error || response.statusCode >= 500) {
    return 'error';
  }

  if (response.statusCode >= 400) {
    return 'warn';
  }

  return 'info';
}

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGINS,
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 86_400,
    }),
  );
  app.use(compression());
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));

  app.use(
    pinoHttp({
      logger,
      genReqId(request, response) {
        const headerValue = request.headers['x-request-id'];
        const requestId =
          typeof headerValue === 'string' && headerValue.trim()
            ? headerValue.trim().slice(0, 128)
            : randomUUID();

        response.setHeader('x-request-id', requestId);
        return requestId;
      },
      autoLogging: {
        ignore: (request) =>
          request.url === '/api/health' || request.url.startsWith('/api/mock/'),
      },
      customLogLevel: requestLogLevel,
      customSuccessMessage: 'Request completed',
      customErrorMessage: 'Request failed',
    }),
  );

  app.use('/api', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

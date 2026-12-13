import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { AppError } from '../utils/AppError.js';

function createResponse(statusCode, code, message, details = null) {
  return {
    statusCode,
    body: {
      success: false,
      error: {
        code,
        message,
        details,
      },
    },
  };
}

function formatZodError(error) {
  return createResponse(
    400,
    'VALIDATION_ERROR',
    'One or more request fields are invalid.',
    error.issues.map((issue) => ({
      field: issue.path.join('.') || 'request',
      message: issue.message,
      code: issue.code,
    })),
  );
}

function formatMongooseValidationError(error) {
  return createResponse(
    400,
    'VALIDATION_ERROR',
    'The submitted data failed model validation.',
    Object.values(error.errors).map((fieldError) => ({
      field: fieldError.path,
      message: fieldError.message,
    })),
  );
}

function formatDuplicateKeyError(error) {
  const fields = Object.keys(error.keyValue ?? error.keyPattern ?? {});

  return createResponse(
    409,
    'DUPLICATE_RESOURCE',
    fields.length > 0
      ? `A record with this ${fields[0]} already exists.`
      : 'A record with these values already exists.',
    fields.length > 0 ? { fields } : null,
  );
}

function normalizeError(error) {
  if (error instanceof AppError) {
    return createResponse(error.statusCode, error.code, error.message, error.details);
  }

  if (error instanceof ZodError) {
    return formatZodError(error);
  }

  if (error instanceof mongoose.Error.ValidationError) {
    return formatMongooseValidationError(error);
  }

  if (error instanceof mongoose.Error.CastError) {
    return createResponse(400, 'INVALID_IDENTIFIER', `Invalid value for "${error.path}".`, {
      field: error.path,
      value: String(error.value),
    });
  }

  if (error?.code === 11000) {
    return formatDuplicateKeyError(error);
  }

  if (error?.type === 'entity.parse.failed') {
    return createResponse(400, 'INVALID_JSON', 'The request body contains malformed JSON.');
  }

  if (error?.type === 'entity.too.large') {
    return createResponse(413, 'PAYLOAD_TOO_LARGE', 'The request body is too large.');
  }

  if (
    error?.name === 'MongooseServerSelectionError' ||
    error?.name === 'MongoServerSelectionError'
  ) {
    return createResponse(
      503,
      'DATABASE_UNAVAILABLE',
      'The database is temporarily unavailable. Try again shortly.',
    );
  }

  return createResponse(
    500,
    'INTERNAL_SERVER_ERROR',
    'An unexpected error occurred. Please try again later.',
    env.NODE_ENV === 'development' ? { message: error?.message ?? 'Unknown error' } : null,
  );
}

export function notFoundHandler(request, _response, next) {
  next(
    new AppError(
      404,
      'ROUTE_NOT_FOUND',
      `Route ${request.method} ${request.originalUrl} was not found.`,
    ),
  );
}

export function errorHandler(error, request, response, next) {
  if (response.headersSent) {
    next(error);
    return;
  }

  const normalized = normalizeError(error);

  if (normalized.statusCode >= 500) {
    logger.error(
      {
        err: error,
        requestId: request.id,
        method: request.method,
        url: request.originalUrl,
      },
      'Request failed with a server error',
    );
  }

  response.status(normalized.statusCode).json(normalized.body);
}

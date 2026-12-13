export class AppError extends Error {
  constructor(statusCode, code, message, details = null) {
    super(message);

    this.name = 'AppError';
    this.statusCode = Number.isInteger(statusCode) ? statusCode : 500;
    this.code = code;
    this.details = details;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

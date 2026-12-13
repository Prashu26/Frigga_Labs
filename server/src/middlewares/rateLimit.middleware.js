import { rateLimit } from 'express-rate-limit';
import { AppError } from '../utils/AppError.js';

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_request, _response, next) => {
    next(
      new AppError(
        429,
        'TOO_MANY_REQUESTS',
        'Too many authentication attempts. Please wait and try again.',
      ),
    );
  },
});

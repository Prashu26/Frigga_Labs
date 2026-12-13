import { Router } from 'express';
import { getCurrentUser, login, register } from '../controllers/auth.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authRateLimiter } from '../middlewares/rateLimit.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { loginSchema, registerSchema } from '../validators/auth.schema.js';

const router = Router();

router.post(
  '/register',
  authRateLimiter,
  validate({ body: registerSchema }),
  asyncHandler(register),
);

router.post('/login', authRateLimiter, validate({ body: loginSchema }), asyncHandler(login));

router.get('/me', authenticate, asyncHandler(getCurrentUser));

export default router;

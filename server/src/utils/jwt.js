import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from './AppError.js';

const TOKEN_ISSUER = 'pulswatch-api';
const TOKEN_AUDIENCE = 'pulswatch-client';

const signingOptions = {
  algorithm: 'HS256',
  issuer: TOKEN_ISSUER,
  audience: TOKEN_AUDIENCE,
};

const verificationOptions = {
  algorithms: ['HS256'],
  issuer: TOKEN_ISSUER,
  audience: TOKEN_AUDIENCE,
};

export function signAccessToken(user) {
  return jwt.sign({ email: user.email }, env.JWT_SECRET, {
    ...signingOptions,
    subject: String(user._id),
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

export function verifyAccessToken(token) {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, verificationOptions);

    if (typeof payload === 'string' || !payload.sub) {
      throw new Error('Token payload is missing a subject');
    }

    return payload;
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new AppError(401, 'TOKEN_EXPIRED', 'Your session has expired. Please sign in again.');
    }

    throw new AppError(401, 'INVALID_TOKEN', 'The authentication token is invalid.');
  }
}

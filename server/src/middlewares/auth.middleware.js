import { AppError } from '../utils/AppError.js';
import { verifyAccessToken } from '../utils/jwt.js';

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

export function authenticate(request, _response, next) {
  try {
    const authorization = request.get('authorization');

    if (!authorization) {
      throw new AppError(401, 'AUTH_REQUIRED', 'Sign in to access this resource.');
    }

    const [scheme, token, ...extraParts] = authorization.trim().split(/\s+/);

    if (scheme?.toLowerCase() !== 'bearer' || !token || extraParts.length > 0) {
      throw new AppError(401, 'INVALID_TOKEN', 'The Authorization header must use a Bearer token.');
    }

    const payload = verifyAccessToken(token);

    if (typeof payload.sub !== 'string' || !OBJECT_ID_PATTERN.test(payload.sub)) {
      throw new AppError(401, 'INVALID_TOKEN', 'The authentication token is invalid.');
    }

    request.user = Object.freeze({
      id: payload.sub,
      email: payload.email,
    });

    next();
  } catch (error) {
    next(error);
  }
}

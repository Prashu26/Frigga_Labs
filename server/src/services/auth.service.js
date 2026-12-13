import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { signAccessToken } from '../utils/jwt.js';

const BCRYPT_ROUNDS = 12;

function buildAuthResult(user) {
  return {
    token: signAccessToken(user),
    user: user.toJSON(),
  };
}

export async function registerUser({ name, email, password }) {
  const existingUser = await User.exists({ email });

  if (existingUser) {
    throw new AppError(409, 'EMAIL_IN_USE', 'An account with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  let user;

  try {
    user = await User.create({ name, email, passwordHash });
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError(409, 'EMAIL_IN_USE', 'An account with this email already exists.');
    }

    throw error;
  }

  return buildAuthResult(user);
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const passwordMatches = user ? await bcrypt.compare(password, user.passwordHash) : false;

  if (!user || !passwordMatches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
  }

  return buildAuthResult(user);
}

export async function getUserProfile(userId) {
  const user = await User.findById(userId);

  if (!user) {
    throw new AppError(401, 'ACCOUNT_NOT_FOUND', 'This account no longer exists.');
  }

  return user.toJSON();
}

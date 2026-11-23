import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { AppError } from '../lib/errors.js';

// slows down password guessing: 10 login attempts per 15 minutes per ip
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  handler: (_req, _res, next) => {
    next(
      new AppError(429, 'TOO_MANY_ATTEMPTS', 'Too many login attempts, try again in a few minutes'),
    );
  },
});

import type { RequestHandler } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { AppError } from '../lib/errors.js';

const MINUTE = 60 * 1000;

type LimiterOptions = {
  windowMs: number;
  limit: number;
  message: string;
  // tests turn this off for the limiter they are checking
  skipInTests?: boolean;
};

// counts per user when logged in (so a shared campus wifi ip isn't punished), otherwise per ip.
// limits live in memory, which is fine while the api runs as a single process
export function createLimiter({
  windowMs,
  limit,
  message,
  skipInTests = true,
}: LimiterOptions): RequestHandler {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => skipInTests && env.NODE_ENV === 'test',
    keyGenerator: (req) => (req.userId ? `user:${req.userId}` : ipKeyGenerator(req.ip ?? '')),
    handler: (_req, _res, next) => {
      next(new AppError(429, 'TOO_MANY_REQUESTS', message));
    },
  });
}

const slowDown = 'Too many requests, try again in a few minutes';

// a loose limit on everything, only meant to stop scripts
export const apiLimiter = createLimiter({ windowMs: 15 * MINUTE, limit: 1000, message: slowDown });

export const limits = {
  login: createLimiter({
    windowMs: 15 * MINUTE,
    limit: 10,
    message: 'Too many login attempts, try again in a few minutes',
  }),
  signup: createLimiter({
    windowMs: 60 * MINUTE,
    limit: 5,
    message: 'Too many accounts created, try again later',
  }),
  upload: createLimiter({
    windowMs: 60 * MINUTE,
    limit: 30,
    message: 'Upload limit reached for now',
  }),
  suggestions: createLimiter({ windowMs: 60 * MINUTE, limit: 30, message: slowDown }),
  sighting: createLimiter({
    windowMs: 60 * MINUTE,
    limit: 30,
    message: 'You have posted a lot of sightings, try again in a bit',
  }),
  comment: createLimiter({ windowMs: 10 * MINUTE, limit: 20, message: 'Slow down a little' }),
  vote: createLimiter({ windowMs: 10 * MINUTE, limit: 60, message: 'Slow down a little' }),
  report: createLimiter({ windowMs: 60 * MINUTE, limit: 20, message: 'Too many reports for now' }),
  clientError: createLimiter({ windowMs: 10 * MINUTE, limit: 10, message: slowDown }),
  // sending emails costs quota and can be used to spam an inbox, so it is kept tight
  emailSend: createLimiter({
    windowMs: 60 * MINUTE,
    limit: 5,
    message: 'Too many emails requested, try again later',
  }),
  emailLink: createLimiter({ windowMs: 15 * MINUTE, limit: 20, message: slowDown }),
};

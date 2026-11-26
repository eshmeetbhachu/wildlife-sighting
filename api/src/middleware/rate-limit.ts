import type { RequestHandler } from 'express';
import { ipKeyGenerator, rateLimit, type Store } from 'express-rate-limit';
import { RedisStore, type RedisReply } from 'rate-limit-redis';
import { env } from '../config/env.js';
import { AppError } from '../lib/errors.js';
import { redis } from '../redis.js';

const MINUTE = 60 * 1000;

type LimiterOptions = {
  // used as the redis key prefix when the counts are shared
  name: string;
  windowMs: number;
  limit: number;
  message: string;
  // strict limits on writes can be shared through redis; the loose global one stays in memory,
  // because counting every request in redis would use up the free plan's command quota
  shared?: boolean;
  // tests pick the store directly and turn skipping off for the limiter they are checking
  store?: 'memory' | 'redis';
  skipInTests?: boolean;
};

// counts per user when logged in (so a shared campus wifi ip isn't punished), otherwise per ip.
// counts live in memory by default, which is right for one api process. with RATE_LIMIT_STORE=redis
// the strict limits are counted in redis instead, so several api processes share them
export function createLimiter({
  name,
  windowMs,
  limit,
  message,
  shared = true,
  store = shared ? env.RATE_LIMIT_STORE : 'memory',
  skipInTests = true,
}: LimiterOptions): RequestHandler {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    store: store === 'redis' ? redisStore(name) : undefined,
    skip: () => skipInTests && env.NODE_ENV === 'test',
    keyGenerator: (req) => (req.userId ? `user:${req.userId}` : ipKeyGenerator(req.ip ?? '')),
    handler: (_req, _res, next) => {
      next(new AppError(429, 'TOO_MANY_REQUESTS', message));
    },
  });
}

function redisStore(name: string): Store {
  return new RedisStore({
    prefix: `rl:${name}:`,
    sendCommand: (command: string, ...args: string[]) =>
      redis.call(command, ...args) as Promise<RedisReply>,
  });
}

const slowDown = 'Too many requests, try again in a few minutes';

// a loose limit on everything, only meant to stop scripts
export const apiLimiter = createLimiter({
  name: 'api',
  windowMs: 15 * MINUTE,
  limit: 1000,
  message: slowDown,
  shared: false,
});

export const limits = {
  login: createLimiter({
    name: 'login',
    windowMs: 15 * MINUTE,
    limit: 10,
    message: 'Too many login attempts, try again in a few minutes',
  }),
  signup: createLimiter({
    name: 'signup',
    windowMs: 60 * MINUTE,
    limit: 5,
    message: 'Too many accounts created, try again later',
  }),
  upload: createLimiter({
    name: 'upload',
    windowMs: 60 * MINUTE,
    limit: 30,
    message: 'Upload limit reached for now',
  }),
  suggestions: createLimiter({
    name: 'suggestions',
    windowMs: 60 * MINUTE,
    limit: 30,
    message: slowDown,
  }),
  sighting: createLimiter({
    name: 'sighting',
    windowMs: 60 * MINUTE,
    limit: 30,
    message: 'You have posted a lot of sightings, try again in a bit',
  }),
  comment: createLimiter({
    name: 'comment',
    windowMs: 10 * MINUTE,
    limit: 20,
    message: 'Slow down a little',
  }),
  vote: createLimiter({
    name: 'vote',
    windowMs: 10 * MINUTE,
    limit: 60,
    message: 'Slow down a little',
  }),
  report: createLimiter({
    name: 'report',
    windowMs: 60 * MINUTE,
    limit: 20,
    message: 'Too many reports for now',
  }),
  clientError: createLimiter({
    name: 'client-error',
    windowMs: 10 * MINUTE,
    limit: 10,
    message: slowDown,
  }),
  // sending emails costs quota and can be used to spam an inbox, so it is kept tight
  emailSend: createLimiter({
    name: 'email-send',
    windowMs: 60 * MINUTE,
    limit: 5,
    message: 'Too many emails requested, try again later',
  }),
  emailLink: createLimiter({
    name: 'email-link',
    windowMs: 15 * MINUTE,
    limit: 20,
    message: slowDown,
  }),
};

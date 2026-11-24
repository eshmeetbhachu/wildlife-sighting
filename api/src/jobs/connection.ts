import { Redis } from 'ioredis';
import { env } from '../config/env.js';

// tests get their own key prefix, so a running dev worker never picks up test jobs
export const QUEUE_PREFIX = env.NODE_ENV === 'test' ? 'wildlife-test' : 'wildlife';

// bullmq needs maxRetriesPerRequest: null so its blocking commands aren't cut off
export function createConnection() {
  return new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
}

import { Redis } from 'ioredis';
import { env } from './config/env.js';

// lazyConnect: connects on the first command, so code that never uses redis never opens a connection
export const redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null, lazyConnect: true });

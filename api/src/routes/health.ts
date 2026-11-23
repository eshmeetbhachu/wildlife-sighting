import { Router } from 'express';
import { pool } from '../db/client.js';
import { redis } from '../redis.js';

export const healthRouter = Router();

// reports whether the api can reach postgres (with postgis) and redis
healthRouter.get('/', async (_req, res) => {
  const [database, cache] = await Promise.allSettled([
    pool.query<{ version: string }>('SELECT postgis_version() AS version'),
    redis.ping(),
  ]);

  const postgis = database.status === 'fulfilled' ? database.value.rows[0]?.version : null;
  const redisOk = cache.status === 'fulfilled';
  const healthy = Boolean(postgis) && redisOk;

  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'degraded',
    postgis,
    redis: redisOk,
  });
});

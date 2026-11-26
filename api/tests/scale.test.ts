import { randomUUID } from 'node:crypto';
import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cached } from '../src/lib/cache.js';
import { errorHandler } from '../src/middleware/error-handler.js';
import { createLimiter } from '../src/middleware/rate-limit.js';

describe('rate limits shared through redis', () => {
  // two separate apps stand in for two api processes behind a load balancer
  function apiProcess(name: string) {
    const app = express();
    app.get(
      '/',
      createLimiter({
        name,
        windowMs: 60_000,
        limit: 3,
        message: 'slow down',
        store: 'redis',
        skipInTests: false,
      }),
      (_req, res) => {
        res.json({ ok: true });
      },
    );
    app.use(errorHandler);
    return app;
  }

  it('counts requests across processes', async () => {
    const name = `test-${randomUUID()}`;
    const first = apiProcess(name);
    const second = apiProcess(name);

    expect((await request(first).get('/')).status).toBe(200);
    expect((await request(second).get('/')).status).toBe(200);
    expect((await request(first).get('/')).status).toBe(200);

    // the fourth request is over the shared limit, whichever process gets it
    const blocked = await request(second).get('/');
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('TOO_MANY_REQUESTS');
  });
});

describe('cached', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('reuses a value until it expires', async () => {
    vi.useFakeTimers();
    const load = vi.fn(async () => Date.now());
    const get = cached(60_000, load);

    const first = await get();
    vi.advanceTimersByTime(30_000);
    expect(await get()).toBe(first);
    expect(load).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(31_000);
    expect(await get()).not.toBe(first);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('runs one load for requests that arrive together', async () => {
    const load = vi.fn(async () => 'board');
    const get = cached(60_000, load);

    await Promise.all([get(), get(), get()]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('does not keep a failed load', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('db down')).mockResolvedValue('board');
    const get = cached(60_000, load);

    await expect(get()).rejects.toThrow('db down');
    await expect(get()).resolves.toBe('board');
  });
});

import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { errorHandler } from '../src/middleware/error-handler.js';
import { createLimiter } from '../src/middleware/rate-limit.js';
import { signup } from './helpers.js';

// junk that should never cause a 500
const BAD_ID = "not-a-uuid'; drop table users;--";

describe('bad input never crashes a route', () => {
  it('handles junk ids and query strings', async () => {
    const token = await signup('fuzzer');
    const auth = { Authorization: `Bearer ${token}` };

    const checks = [
      request(app).get(`/api/sightings/${BAD_ID}`),
      request(app).delete(`/api/sightings/${BAD_ID}`).set(auth),
      request(app).get(`/api/sightings/${BAD_ID}/identifications`),
      request(app).put(`/api/sightings/${BAD_ID}/identifications`).set(auth).send({ speciesId: 1 }),
      request(app).delete(`/api/sightings/${BAD_ID}/identifications`).set(auth),
      request(app).get(`/api/sightings/${BAD_ID}/comments`),
      request(app).post(`/api/sightings/${BAD_ID}/comments`).set(auth).send({ body: 'hi' }),
      request(app).delete(`/api/sightings/${BAD_ID}/comments/${BAD_ID}`).set(auth),
      request(app).get('/api/sightings?cursor=%%%&limit=abc'),
      request(app).get('/api/sightings?group=bird,dragon'),
      request(app).get('/api/sightings?from=yesterday'),
      request(app).get('/api/sightings?bbox=1,2,3'),
      request(app).get('/api/sightings/nearby?lat=999&lng=0'),
      request(app).get('/api/map?bbox=a,b,c,d&zoom=99'),
      request(app).get('/api/species?q=a&q=b'),
      request(app).get(`/api/species/${BAD_ID}`),
      request(app).get('/api/users/nobody_here'),
      request(app).get('/api/suggestions/whatever').set(auth),
      request(app).post('/api/suggestions').set(auth).send({ photo: 'nope' }),
      request(app).post('/api/sightings').set(auth).send({ photo: null, location: 'here' }),
    ];

    const results = await Promise.all(checks);

    results.forEach((res, i) => {
      expect(res.status, `check #${i + 1}`).toBeLessThan(500);
    });
  });

  it('rejects bodies over 20kb', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'a@example.com', password: 'x'.repeat(30_000) });

    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('BODY_TOO_LARGE');
  });
});

describe('rate limits', () => {
  // a tiny app with a real (not skipped) limiter, so the main app's limits stay off in tests
  function limitedApp(limit: number) {
    const mini = express();
    mini.get(
      '/',
      createLimiter({
        name: 'test',
        windowMs: 60_000,
        limit,
        message: 'slow down',
        store: 'memory',
        skipInTests: false,
      }),
      (_req, res) => {
        res.json({ ok: true });
      },
    );
    mini.use(errorHandler);
    return mini;
  }

  it('returns 429 in the usual error shape once the limit is hit', async () => {
    const mini = limitedApp(2);

    expect((await request(mini).get('/')).status).toBe(200);
    expect((await request(mini).get('/')).status).toBe(200);

    const blocked = await request(mini).get('/');
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toEqual({ code: 'TOO_MANY_REQUESTS', message: 'slow down' });
    expect(blocked.headers['ratelimit-policy']).toBeDefined();
  });
});

describe('request ids and client errors', () => {
  it('sends a request id on every response and keeps a sane incoming one', async () => {
    const fresh = await request(app).get('/api/species');
    expect(fresh.headers['x-request-id']).toMatch(/^[\w-]{36}$/);

    const passed = await request(app).get('/api/species').set('X-Request-Id', 'from-proxy-1234');
    expect(passed.headers['x-request-id']).toBe('from-proxy-1234');

    const junk = await request(app).get('/api/species').set('X-Request-Id', '<script>');
    expect(junk.headers['x-request-id']).not.toBe('<script>');
  });

  it('accepts crash reports from the website', async () => {
    const ok = await request(app)
      .post('/api/client-errors')
      .send({ message: 'x is undefined', stack: 'at Map.tsx:10', url: '/sightings/1' });
    expect(ok.status).toBe(204);

    const bad = await request(app).post('/api/client-errors').send({ message: 42 });
    expect(bad.status).toBe(400);
  });
});

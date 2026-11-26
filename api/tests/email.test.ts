import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { recentEmails } from '../src/lib/email.js';
import { postSighting, signup } from './helpers.js';

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

// the token from the newest email sent to this address
function linkToken(email: string) {
  const [latest] = recentEmails(email);
  const match = latest?.text.match(/token=([\w-]+)/);
  return match?.[1] ?? '';
}

async function me(token: string) {
  const res = await request(app).get('/api/users/me').set(auth(token));
  return res.body.user;
}

describe('email verification', () => {
  it('sends a link on sign up and blocks posting until it is used', async () => {
    const token = await signup('newbie', { verified: false });

    expect((await me(token)).emailVerified).toBe(false);
    expect(recentEmails('newbie@example.com')[0]?.subject).toMatch(/confirm your email/i);

    const blocked = await postSighting(token);
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('EMAIL_NOT_VERIFIED');

    const verified = await request(app)
      .post('/api/auth/verify-email')
      .send({ token: linkToken('newbie@example.com') });
    expect(verified.status).toBe(204);

    expect((await me(token)).emailVerified).toBe(true);
    expect((await postSighting(token)).status).toBe(201);
  });

  it('blocks voting, commenting, uploads and reports for unverified accounts', async () => {
    const poster = await signup('poster');
    const sighting = (await postSighting(poster)).body.sighting;
    const token = await signup('newbie', { verified: false });
    const url = `/api/sightings/${sighting.id}`;

    const results = await Promise.all([
      request(app).post('/api/uploads/sign').set(auth(token)),
      request(app).post(`${url}/comments`).set(auth(token)).send({ body: 'hello' }),
      request(app).put(`${url}/identifications`).set(auth(token)).send({ speciesId: 1 }),
      request(app).post(`${url}/report`).set(auth(token)).send({ reason: 'spam' }),
    ]);

    results.forEach((res) => expect(res.status).toBe(403));
  });

  it('only accepts a link once, and only the newest one', async () => {
    const token = await signup('newbie', { verified: false });
    const first = linkToken('newbie@example.com');

    await request(app).post('/api/auth/resend-verification').set(auth(token)).expect(204);
    const second = linkToken('newbie@example.com');
    expect(second).not.toBe(first);

    const old = await request(app).post('/api/auth/verify-email').send({ token: first });
    expect(old.status).toBe(400);
    expect(old.body.error.code).toBe('INVALID_LINK');

    await request(app).post('/api/auth/verify-email').send({ token: second }).expect(204);
    await request(app).post('/api/auth/verify-email').send({ token: second }).expect(400);
  });
});

describe('password reset', () => {
  it('answers the same for unknown emails and only emails real accounts', async () => {
    await signup('walker');

    const real = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'walker@example.com' });
    const unknown = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'nobody@example.com' });

    expect(real.status).toBe(204);
    expect(unknown.status).toBe(204);
    expect(recentEmails('walker@example.com')[0]?.subject).toMatch(/reset/i);
    expect(recentEmails('nobody@example.com')).toHaveLength(0);
  });

  it('sets a new password, logs out every session and works once', async () => {
    await signup('walker');
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'walker@example.com', password: 'password123' });
    const cookie = login.headers['set-cookie']!;

    await request(app).post('/api/auth/forgot-password').send({ email: 'walker@example.com' });
    const token = linkToken('walker@example.com');

    const reset = await request(app)
      .post('/api/auth/reset-password')
      .send({ token, password: 'a-brand-new-password' });
    expect(reset.status).toBe(204);

    // the session from before the reset is gone
    const refresh = await request(app).post('/api/auth/refresh').set('Cookie', cookie);
    expect(refresh.status).toBe(401);

    const oldPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: 'walker@example.com', password: 'password123' });
    expect(oldPassword.status).toBe(401);

    const newPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: 'walker@example.com', password: 'a-brand-new-password' });
    expect(newPassword.status).toBe(200);

    const again = await request(app)
      .post('/api/auth/reset-password')
      .send({ token, password: 'another-password' });
    expect(again.status).toBe(400);
  });

  it('does not accept a verification link as a reset link', async () => {
    await signup('newbie', { verified: false });

    const res = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: linkToken('newbie@example.com'), password: 'a-brand-new-password' });

    expect(res.status).toBe(400);
  });

  it('counts a reset as verifying the email', async () => {
    await signup('newbie', { verified: false });
    await request(app).post('/api/auth/forgot-password').send({ email: 'newbie@example.com' });

    await request(app)
      .post('/api/auth/reset-password')
      .send({ token: linkToken('newbie@example.com'), password: 'a-brand-new-password' })
      .expect(204);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'newbie@example.com', password: 'a-brand-new-password' });
    expect(login.body.user.emailVerified).toBe(true);
  });
});

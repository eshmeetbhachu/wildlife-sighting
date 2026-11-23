import request, { type Response } from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app.js';

const account = {
  username: 'Kingfisher_Fan',
  email: 'Kingfisher@Example.com',
  password: 'supersecret1',
};

function register(body = account) {
  return request(app).post('/api/auth/register').send(body);
}

function login(email = account.email, password = account.password) {
  return request(app).post('/api/auth/login').send({ email, password });
}

function refresh(cookie: string) {
  return request(app).post('/api/auth/refresh').set('Cookie', cookie);
}

// pulls "refresh_token=..." out of the set-cookie header
function refreshCookie(res: Response) {
  const cookies = res.headers['set-cookie'] as unknown as string[];
  return cookies.find((c) => c.startsWith('refresh_token='))!.split(';')[0]!;
}

describe('register', () => {
  it('creates an account and starts a session', async () => {
    const res = await register();

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      username: 'kingfisher_fan',
      email: 'kingfisher@example.com',
    });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.accessToken).toEqual(expect.any(String));

    const cookie = (res.headers['set-cookie'] as unknown as string[]).join(';');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Path=/api/auth');
  });

  it('rejects a taken email and username', async () => {
    await register();
    const res = await register();

    expect(res.status).toBe(409);
    expect(res.body.error.fields).toHaveProperty('email');
    expect(res.body.error.fields).toHaveProperty('username');
  });

  it('validates every field', async () => {
    const res = await register({ username: 'a!', email: 'not-an-email', password: 'short' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Object.keys(res.body.error.fields).sort()).toEqual(['email', 'password', 'username']);
  });
});

describe('login', () => {
  it('logs in with the right password', async () => {
    await register();
    const res = await login('KINGFISHER@example.com');

    expect(res.status).toBe(200);
    expect(res.body.accessToken).toEqual(expect.any(String));
  });

  it('gives the same error for a wrong password and an unknown email', async () => {
    await register();
    const wrongPassword = await login(account.email, 'wrong-password');
    const unknownEmail = await login('nobody@example.com', 'wrong-password');

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });
});

describe('protected routes', () => {
  it('needs a token', async () => {
    const res = await request(app).get('/api/users/me');
    expect(res.status).toBe(401);
  });

  it('returns the current user with a valid token', async () => {
    const { body } = await register();
    const res = await request(app)
      .get('/api/users/me')
      .set('Authorization', `Bearer ${body.accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('kingfisher@example.com');
  });

  it('rejects a tampered token', async () => {
    const { body } = await register();
    const res = await request(app)
      .get('/api/users/me')
      .set('Authorization', `Bearer ${body.accessToken}x`);

    expect(res.status).toBe(401);
  });
});

describe('refresh', () => {
  it('gives a new token pair and a new cookie', async () => {
    const first = refreshCookie(await register());
    const res = await refresh(first);

    expect(res.status).toBe(200);
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(refreshCookie(res)).not.toBe(first);
  });

  it('ends every session when an old refresh token is reused', async () => {
    const first = refreshCookie(await register());
    const second = refreshCookie(await refresh(first));

    // someone replays the first token, which was already used
    expect((await refresh(first)).status).toBe(401);

    // the legit second token is now revoked too
    expect((await refresh(second)).status).toBe(401);
  });

  it('fails without a cookie', async () => {
    const res = await request(app).post('/api/auth/refresh');
    expect(res.status).toBe(401);
  });
});

describe('logout', () => {
  it('makes the refresh token useless', async () => {
    const cookie = refreshCookie(await register());

    const res = await request(app).post('/api/auth/logout').set('Cookie', cookie);
    expect(res.status).toBe(204);

    expect((await refresh(cookie)).status).toBe(401);
  });
});

describe('public profile', () => {
  it('shows the profile without the email', async () => {
    await register();
    const res = await request(app).get('/api/users/kingfisher_fan');

    expect(res.status).toBe(200);
    expect(res.body.user.username).toBe('kingfisher_fan');
    expect(res.body.user.email).toBeUndefined();
  });

  it('returns 404 for an unknown user', async () => {
    const res = await request(app).get('/api/users/nobody_here');
    expect(res.status).toBe(404);
  });
});

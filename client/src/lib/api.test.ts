import { beforeEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, mockFetch, verifiedUser } from '../test/utils';
import { ApiError, apiFetch, setAccessToken, setSessionLostHandler } from './api';

const session = (token: string) => ({ user: verifiedUser, accessToken: token });

describe('apiFetch', () => {
  beforeEach(() => {
    setAccessToken(null);
    setSessionLostHandler(() => {});
  });

  it('sends the access token and returns the json', async () => {
    setAccessToken('token-1');
    const fetchMock = mockFetch({ '/api/users/me': () => jsonResponse({ ok: true }) });

    await expect(apiFetch('/users/me')).resolves.toEqual({ ok: true });
    const headers = fetchMock.mock.calls[0]![1]!.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer token-1');
  });

  it('refreshes an expired token once and repeats the request', async () => {
    setAccessToken('old');
    let calls = 0;
    const fetchMock = mockFetch({
      '/api/auth/refresh': () => jsonResponse(session('new')),
      '/api/users/me': (init) => {
        calls++;
        const auth = (init!.headers as Record<string, string>).Authorization;
        return auth === 'Bearer new' ? jsonResponse({ ok: true }) : jsonResponse({}, 401);
      },
    });

    await expect(apiFetch('/users/me')).resolves.toEqual({ ok: true });
    expect(calls).toBe(2);
    expect(fetchMock.mock.calls.filter(([url]) => url === '/api/auth/refresh')).toHaveLength(1);
  });

  it('shares one refresh between requests that expire at the same time', async () => {
    setAccessToken('old');
    const fetchMock = mockFetch({
      '/api/auth/refresh': () => jsonResponse(session('new')),
      '/api/': (init) => {
        const auth = (init!.headers as Record<string, string>).Authorization;
        return auth === 'Bearer new' ? jsonResponse({ ok: true }) : jsonResponse({}, 401);
      },
    });

    await Promise.all([apiFetch('/a'), apiFetch('/b'), apiFetch('/c')]);

    // rotating refresh tokens means two refreshes at once would look like a stolen token
    expect(fetchMock.mock.calls.filter(([url]) => url === '/api/auth/refresh')).toHaveLength(1);
  });

  it('tells the app the session is gone when the refresh fails', async () => {
    setAccessToken('old');
    const lost = vi.fn();
    setSessionLostHandler(lost);
    mockFetch({
      '/api/auth/refresh': () => jsonResponse({}, 401),
      '/api/users/me': () =>
        jsonResponse({ error: { code: 'INVALID_TOKEN', message: 'Expired' } }, 401),
    });

    await expect(apiFetch('/users/me')).rejects.toBeInstanceOf(ApiError);
    expect(lost).toHaveBeenCalledOnce();
  });

  it('turns error responses into ApiError with field errors and a log reference', async () => {
    mockFetch({
      '/api/fields': () =>
        jsonResponse(
          { error: { code: 'VALIDATION_ERROR', message: 'Invalid', fields: { email: ['Bad'] } } },
          400,
        ),
      '/api/crash': () =>
        jsonResponse(
          {
            error: {
              code: 'INTERNAL_ERROR',
              message: 'Something went wrong',
              requestId: 'abcd1234-ffff',
            },
          },
          500,
        ),
    });

    const fields = await apiFetch('/fields').catch((e) => e);
    expect(fields).toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
      fields: { email: ['Bad'] },
    });

    const crash = (await apiFetch('/crash').catch((e: unknown) => e)) as ApiError;
    expect(crash.message).toBe('Something went wrong (ref abcd1234)');
  });

  it('returns nothing for 204 responses', async () => {
    mockFetch({ '/api/auth/logout': () => jsonResponse(null, 204) });
    await expect(apiFetch('/auth/logout', { method: 'POST' })).resolves.toBeUndefined();
  });
});

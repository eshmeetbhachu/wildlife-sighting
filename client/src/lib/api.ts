import type { Session } from '../types';

export type FieldErrors = Partial<Record<string, string[]>>;

export class ApiError extends Error {
  status: number;
  code: string;
  fields?: FieldErrors;

  constructor(status: number, code: string, message: string, fields?: FieldErrors) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

// splits an error into per-field messages and one general message for forms
export function formErrors(err: unknown): { fields: FieldErrors; message: string | null } {
  if (!(err instanceof ApiError)) {
    return { fields: {}, message: 'Could not reach the server, please try again' };
  }

  return err.fields ? { fields: err.fields, message: null } : { fields: {}, message: err.message };
}

// the access token lives only in memory, never in localStorage
let accessToken: string | null = null;
let refreshInFlight: Promise<Session | null> | null = null;
let onSessionLost: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

// lets the auth provider know when a refresh fails mid-use, so it can log the user out
export function setSessionLostHandler(handler: () => void) {
  onSessionLost = handler;
}

// several requests can hit a 401 at once, they all share a single refresh call
export function refreshSession(): Promise<Session | null> {
  refreshInFlight ??= fetch('/api/auth/refresh', { method: 'POST' })
    .then(async (res) => {
      if (!res.ok) {
        accessToken = null;
        return null;
      }

      const session: Session = await res.json();
      accessToken = session.accessToken;
      return session;
    })
    .catch(() => null)
    .finally(() => {
      refreshInFlight = null;
    });

  return refreshInFlight;
}

type ApiOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
};

export async function apiFetch<T>(path: string, { method = 'GET', body }: ApiOptions = {}) {
  const send = () =>
    fetch(`/api${path}`, {
      method,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

  let res = await send();

  // access token expired: refresh once and try the same request again
  if (res.status === 401 && accessToken) {
    const session = await refreshSession();

    if (session) {
      res = await send();
    } else {
      onSessionLost?.();
    }
  }

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const error = data?.error;

    // server errors carry a request id, shown so a bug report can be matched to the logs
    const ref = error?.requestId ? ` (ref ${String(error.requestId).slice(0, 8)})` : '';

    throw new ApiError(
      res.status,
      error?.code ?? 'UNKNOWN_ERROR',
      (error?.message ?? 'Something went wrong, please try again') + ref,
      error?.fields,
    );
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

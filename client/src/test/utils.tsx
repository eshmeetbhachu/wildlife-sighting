import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../auth/auth-context';
import type { CurrentUser, Sighting } from '../types';

export const verifiedUser: CurrentUser = {
  id: 'u1',
  username: 'birder',
  email: 'birder@example.com',
  role: 'user',
  emailVerified: true,
  createdAt: '2026-11-20T10:00:00.000Z',
};

export const unverifiedUser: CurrentUser = { ...verifiedUser, emailVerified: false };

// renders a component the way the app does: with a query cache, a router and a session
export function renderWithProviders(
  ui: ReactElement,
  { user = null, route = '/' }: { user?: CurrentUser | null; route?: string } = {},
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  const auth: AuthContextValue = {
    user,
    loading: false,
    login: vi.fn(),
    signup: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn().mockResolvedValue(undefined),
  };

  const result = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[route]}>
        <AuthContext.Provider value={auth}>{ui}</AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );

  return { ...result, auth };
}

export function jsonResponse(body: unknown, status = 200) {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

// replaces fetch; each call is answered by the first handler whose path matches
export function mockFetch(handlers: Record<string, (init?: RequestInit) => Response>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const match = Object.keys(handlers).find((path) => url.startsWith(path));
    if (!match) throw new Error(`no mock for ${url}`);
    return handlers[match]!(init);
  });

  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

export const sightingFixture: Sighting = {
  id: 's1',
  status: 'needs_id',
  note: null,
  observedAt: '2026-11-24T07:00:00.000Z',
  createdAt: '2026-11-24T08:00:00.000Z',
  locationSource: 'exif',
  photo: {
    url: 'https://example.com/p.jpg',
    thumbnailUrl: 'https://example.com/t.jpg',
    width: 800,
    height: 600,
  },
  location: { lat: 30.76, lng: 76.78, approximate: false },
  species: null,
  user: { id: 'u2', username: 'poster' },
  isOwner: false,
  modelSuggestion: null,
  photoFlag: null,
  hidden: false,
};

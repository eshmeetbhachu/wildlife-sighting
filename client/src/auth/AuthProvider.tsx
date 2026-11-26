import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { apiFetch, refreshSession, setAccessToken, setSessionLostHandler } from '../lib/api';
import type { CurrentUser, Session } from '../types';
import { AuthContext, type LoginInput, type SignupInput } from './auth-context';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);

  // on page load, the refresh cookie (if there is one) brings the session back
  useEffect(() => {
    setSessionLostHandler(() => setUser(null));

    refreshSession()
      .then((session) => setUser(session?.user ?? null))
      .finally(() => setLoading(false));
  }, []);

  const queryClient = useQueryClient();

  // cached data depends on who is logged in (like "isOwner"), so it is dropped when that changes
  const startSession = useCallback(
    (session: Session) => {
      setAccessToken(session.accessToken);
      setUser(session.user);
      queryClient.clear();
    },
    [queryClient],
  );

  const login = useCallback(
    async (input: LoginInput) => {
      startSession(await apiFetch<Session>('/auth/login', { method: 'POST', body: input }));
    },
    [startSession],
  );

  const signup = useCallback(
    async (input: SignupInput) => {
      startSession(await apiFetch<Session>('/auth/register', { method: 'POST', body: input }));
    },
    [startSession],
  );

  const logout = useCallback(async () => {
    // even if the request fails, the user is logged out on this device
    await apiFetch('/auth/logout', { method: 'POST' }).catch(() => {});
    setAccessToken(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const refreshUser = useCallback(async () => {
    const session = await refreshSession();
    if (session) setUser(session.user);
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, signup, logout, refreshUser }),
    [user, loading, login, signup, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

import { createContext, useContext } from 'react';
import type { CurrentUser } from '../types';

export type LoginInput = { email: string; password: string };
export type SignupInput = LoginInput & { username: string };

export type AuthContextValue = {
  user: CurrentUser | null;
  // true until we know whether the visitor already has a session
  loading: boolean;
  login: (input: LoginInput) => Promise<void>;
  signup: (input: SignupInput) => Promise<void>;
  logout: () => Promise<void>;
  // fetches the user again, e.g. after their email was verified
  refreshUser: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const value = useContext(AuthContext);

  if (!value) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }

  return value;
}

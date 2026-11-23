import { Navigate, Outlet, useLocation } from 'react-router';
import { PageLoader } from '../components/ui/PageLoader';
import { useAuth } from './auth-context';

// pages that need a login, sends guests to /login and remembers where they were going
export function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  return <Outlet />;
}

// login and signup pages, no point showing them to someone already logged in
export function GuestOnly() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/profile';

  if (loading) return <PageLoader />;
  if (user) return <Navigate to={from} replace />;

  return <Outlet />;
}

import { Link, Outlet } from 'react-router';
import { useAuth } from '../auth/auth-context';
import { Logo } from './Logo';
import { UserMenu } from './UserMenu';

export function Layout() {
  const { user, loading } = useAuth();

  return (
    <div className="min-h-dvh">
      <header className="border-b border-line bg-surface/80 backdrop-blur">
        <nav className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Logo />

          {/* nothing on the right until we know if the visitor is logged in, avoids a flicker */}
          {!loading &&
            (user ? (
              <UserMenu user={user} />
            ) : (
              <div className="flex items-center gap-1">
                <Link
                  to="/login"
                  className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent-soft"
                >
                  Log in
                </Link>
                <Link
                  to="/signup"
                  className="rounded-lg bg-accent px-3 py-2 text-sm font-medium text-accent-ink hover:bg-accent-hover"
                >
                  Sign up
                </Link>
              </div>
            ))}
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10">
        <Outlet />
      </main>
    </div>
  );
}

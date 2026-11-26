import { Suspense } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useAuth } from '../auth/auth-context';
import { Logo } from './Logo';
import { UserMenu } from './UserMenu';
import { VerifyEmailNotice } from './VerifyEmailNotice';
import { PageLoader } from './ui/PageLoader';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent-soft ${isActive ? 'text-accent' : ''}`;

function TrophyIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" />
      <path d="M17 6h3a3 3 0 0 1-3 4M7 6H4a3 3 0 0 0 3 4" />
    </svg>
  );
}

export function Layout() {
  const { user, loading } = useAuth();

  // the map page uses the whole screen below the header
  const fullBleed = useLocation().pathname === '/';

  return (
    <div className="min-h-dvh">
      <header className="relative z-10 border-b border-line bg-surface/80 backdrop-blur">
        <nav className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4">
          <div className="flex items-center gap-1 sm:gap-4">
            <Logo />
            {/* phones are short on room: the logo already leads to the map, and the leaderboard is an icon */}
            <NavLink to="/" end className={(state) => `hidden sm:block ${navLinkClass(state)}`}>
              Map
            </NavLink>
            <NavLink to="/sightings" end className={navLinkClass}>
              Sightings
            </NavLink>
            <NavLink
              to="/leaderboard"
              aria-label="Leaderboard"
              className={(state) => `sm:hidden ${navLinkClass(state)}`}
            >
              <TrophyIcon />
            </NavLink>
            <NavLink
              to="/leaderboard"
              className={(state) => `hidden sm:block ${navLinkClass(state)}`}
            >
              Leaderboard
            </NavLink>
          </div>

          {/* nothing on the right until we know if the visitor is logged in, avoids a flicker */}
          {!loading &&
            (user ? (
              <div className="flex items-center gap-1">
                <Link
                  to="/sightings/new"
                  className="rounded-lg bg-accent px-3 py-2 text-sm font-medium text-accent-ink hover:bg-accent-hover"
                >
                  + Add
                </Link>
                <UserMenu user={user} />
              </div>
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

      {/* a reminder on every page until the email is confirmed (the map keeps its full screen) */}
      {user && !user.emailVerified && !fullBleed && (
        <div className="mx-auto max-w-5xl px-4 pt-4">
          <VerifyEmailNotice email={user.email} />
        </div>
      )}

      <main className={fullBleed ? undefined : 'mx-auto max-w-5xl px-4 py-10'}>
        {/* pages with a map load on demand, the header stays put meanwhile */}
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </main>

      {!fullBleed && (
        <footer className="mx-auto max-w-5xl px-4 pb-10 text-sm text-muted">
          <Link to="/about" className="hover:text-ink hover:underline">
            About &amp; privacy
          </Link>
        </footer>
      )}
    </div>
  );
}

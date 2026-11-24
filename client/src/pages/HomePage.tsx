import { Link } from 'react-router';
import { useAuth } from '../auth/auth-context';

// placeholder until the sightings map takes over the home page
export function HomePage() {
  const { user } = useAuth();

  return (
    <section className="mx-auto max-w-2xl py-16 text-center">
      <p className="text-sm font-medium text-accent">CCET campus · Chandigarh</p>

      <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
        Spot it. Share it. Name it.
      </h1>

      <p className="mt-4 text-muted">
        Log the birds and animals you see around you, put them on a shared map, and let the
        community help identify them.
      </p>

      <div className="mt-8">
        {user ? (
          <div className="space-y-4">
            <p className="text-sm text-muted">
              Welcome back, <span className="font-medium text-ink">@{user.username}</span>.
            </p>
            <div className="flex justify-center gap-3">
              <Link
                to="/sightings/new"
                className="rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-accent-ink hover:bg-accent-hover"
              >
                Add a sighting
              </Link>
              <Link
                to="/sightings"
                className="rounded-lg border border-line bg-surface px-5 py-2.5 text-sm font-medium hover:bg-accent-soft"
              >
                Browse sightings
              </Link>
            </div>
          </div>
        ) : (
          <div className="flex justify-center gap-3">
            <Link
              to="/signup"
              className="rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-accent-ink hover:bg-accent-hover"
            >
              Get started
            </Link>
            <Link
              to="/login"
              className="rounded-lg border border-line bg-surface px-5 py-2.5 text-sm font-medium hover:bg-accent-soft"
            >
              Log in
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}

import { Link } from 'react-router';
import { ProfileCard } from '../components/ProfileCard';
import { SightingGrid } from '../components/sightings/SightingGrid';
import { FormError } from '../components/ui/FormError';
import { PageLoader } from '../components/ui/PageLoader';
import { useMe } from '../lib/queries';

// loads from /users/me rather than the cached session, so the stats are always fresh
export function ProfilePage() {
  const { data, error, isPending } = useMe();

  if (isPending) return <PageLoader />;
  if (error) return <FormError message={error.message} />;

  return (
    <div className="space-y-8">
      <ProfileCard user={data.user} stats={data.stats} email={data.user.email} />

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Your sightings</h2>
        <SightingGrid
          username={data.user.username}
          empty={
            <p className="text-sm text-muted">
              Nothing yet.{' '}
              <Link to="/sightings/new" className="font-medium text-accent hover:underline">
                Post your first sighting
              </Link>
            </p>
          }
        />
      </section>
    </div>
  );
}

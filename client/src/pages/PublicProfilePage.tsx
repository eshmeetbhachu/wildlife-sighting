import { Link, useParams } from 'react-router';
import { ProfileCard } from '../components/ProfileCard';
import { SightingGrid } from '../components/sightings/SightingGrid';
import { FormError } from '../components/ui/FormError';
import { PageLoader } from '../components/ui/PageLoader';
import { ApiError } from '../lib/api';
import { useUserProfile } from '../lib/queries';

export function PublicProfilePage() {
  const { username = '' } = useParams();
  const { data, error, isPending } = useUserProfile(username);

  if (isPending) return <PageLoader />;

  if (error) {
    return error instanceof ApiError && error.status === 404 ? (
      <div className="py-16 text-center">
        <h1 className="text-xl font-semibold">No user called @{username}</h1>
        <Link to="/" className="mt-4 inline-block text-sm font-medium text-accent hover:underline">
          Back to home
        </Link>
      </div>
    ) : (
      <FormError message={error.message} />
    );
  }

  return (
    <div className="space-y-8">
      <ProfileCard user={data.user} stats={data.stats} />

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Sightings</h2>
        <SightingGrid
          username={data.user.username}
          empty={<p className="text-sm text-muted">No sightings yet.</p>}
        />
      </section>
    </div>
  );
}

import { Link, useParams } from 'react-router';
import { ProfileCard } from '../components/ProfileCard';
import { ProfileTabs } from '../components/profile/ProfileTabs';
import { FormError } from '../components/ui/FormError';
import { PageLoader } from '../components/ui/PageLoader';
import { ApiError } from '../lib/api';
import { useUserProfile } from '../lib/queries';
import { usePageTitle } from '../hooks/usePageTitle';

export function PublicProfilePage() {
  const { username = '' } = useParams();
  usePageTitle(`@${username}`);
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
      <ProfileCard user={data.user} stats={data.stats} badges={data.badges} />

      <ProfileTabs
        username={data.user.username}
        empty={<p className="text-sm text-muted">No sightings yet.</p>}
      />
    </div>
  );
}

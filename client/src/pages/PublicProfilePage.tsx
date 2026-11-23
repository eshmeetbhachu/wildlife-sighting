import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ProfileCard } from '../components/ProfileCard';
import { PageLoader } from '../components/ui/PageLoader';
import { ApiError, apiFetch } from '../lib/api';
import type { PublicUser } from '../types';

export function PublicProfilePage() {
  const { username = '' } = useParams();

  // the key resets the state when moving from one profile to another
  return <PublicProfile key={username} username={username} />;
}

function PublicProfile({ username }: { username: string }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    apiFetch<{ user: PublicUser }>(`/users/${encodeURIComponent(username)}`)
      .then((data) => setUser(data.user))
      .catch((err) => {
        if (err instanceof ApiError && err.status === 404) setNotFound(true);
      });
  }, [username]);

  if (notFound) {
    return (
      <div className="py-16 text-center">
        <h1 className="text-xl font-semibold">No user called @{username}</h1>
        <Link to="/" className="mt-4 inline-block text-sm font-medium text-accent hover:underline">
          Back to home
        </Link>
      </div>
    );
  }

  if (!user) return <PageLoader />;

  return <ProfileCard user={user} />;
}

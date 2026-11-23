import { useEffect, useState } from 'react';
import { ProfileCard } from '../components/ProfileCard';
import { FormError } from '../components/ui/FormError';
import { PageLoader } from '../components/ui/PageLoader';
import { apiFetch } from '../lib/api';
import type { CurrentUser } from '../types';

// loads from /users/me rather than the cached session, so it always shows fresh data
export function ProfilePage() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ user: CurrentUser }>('/users/me')
      .then((data) => setUser(data.user))
      .catch((err: Error) => setError(err.message));
  }, []);

  if (error) return <FormError message={error} />;
  if (!user) return <PageLoader />;

  return <ProfileCard user={user} email={user.email} />;
}

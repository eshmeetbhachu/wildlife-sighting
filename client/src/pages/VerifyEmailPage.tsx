import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAuth } from '../auth/auth-context';
import { AuthCard } from '../components/AuthCard';
import { PageLoader } from '../components/ui/PageLoader';
import { usePageTitle } from '../hooks/usePageTitle';
import { apiFetch } from '../lib/api';

// the page the link in the verification email opens
export function VerifyEmailPage() {
  usePageTitle('Confirm your email');
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { user, refreshUser } = useAuth();

  const { mutate, isIdle, isPending, isSuccess } = useMutation({
    mutationFn: () => apiFetch('/auth/verify-email', { method: 'POST', body: { token } }),
    // a logged in user should see they can post now, without logging in again
    onSuccess: () => refreshUser(),
  });

  // a link works only once, so it is sent once even though react runs effects twice in development
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current || !token) return;
    sent.current = true;
    mutate();
  }, [token, mutate]);

  if (token && (isIdle || isPending)) return <PageLoader />;

  return (
    <AuthCard
      title={isSuccess ? 'Email confirmed' : 'This link didn’t work'}
      subtitle={
        isSuccess
          ? 'Thanks! You can now post sightings, identify, comment and report.'
          : 'It may have expired or already been used. Log in and use “Send the link again” to get a new one.'
      }
      footer={
        <Link
          to={user ? '/sightings/new' : '/login'}
          className="font-medium text-accent hover:underline"
        >
          {user ? 'Add a sighting' : 'Log in'}
        </Link>
      }
    >
      {null}
    </AuthCard>
  );
}

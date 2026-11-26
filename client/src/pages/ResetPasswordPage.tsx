import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { AuthCard } from '../components/AuthCard';
import { Button } from '../components/ui/Button';
import { FormError } from '../components/ui/FormError';
import { TextField } from '../components/ui/TextField';
import { usePageTitle } from '../hooks/usePageTitle';
import { apiFetch, formErrors } from '../lib/api';

// the page the link in the reset email opens
export function ResetPasswordPage() {
  usePageTitle('Choose a new password');
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [mismatch, setMismatch] = useState(false);

  const reset = useMutation({
    mutationFn: () =>
      apiFetch('/auth/reset-password', { method: 'POST', body: { token, password } }),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setMismatch(password !== repeat);
    if (password === repeat) reset.mutate();
  }

  const { fields, message } = reset.error ? formErrors(reset.error) : { fields: {}, message: null };

  if (reset.isSuccess) {
    return (
      <AuthCard
        title="Password changed"
        subtitle="You've been logged out everywhere. Log in with your new password."
        footer={null}
      >
        <Link
          to="/login"
          className="block rounded-lg bg-accent px-4 py-2 text-center text-sm font-medium text-accent-ink hover:bg-accent-hover"
        >
          Log in
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Choose a new password"
      subtitle="At least 8 characters."
      footer={
        <Link to="/forgot-password" className="font-medium text-accent hover:underline">
          Need a new link?
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <FormError message={message} />
        <TextField
          label="New password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fields.password?.[0]}
          required
        />
        <TextField
          label="Repeat it"
          type="password"
          autoComplete="new-password"
          value={repeat}
          onChange={(e) => setRepeat(e.target.value)}
          error={mismatch ? 'The passwords don’t match' : undefined}
          required
        />
        <Button type="submit" loading={reset.isPending} className="w-full">
          Save new password
        </Button>
      </form>
    </AuthCard>
  );
}

import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { AuthCard } from '../components/AuthCard';
import { Button } from '../components/ui/Button';
import { FormError } from '../components/ui/FormError';
import { TextField } from '../components/ui/TextField';
import { usePageTitle } from '../hooks/usePageTitle';
import { apiFetch, formErrors } from '../lib/api';

export function ForgotPasswordPage() {
  usePageTitle('Forgot password');
  const [email, setEmail] = useState('');

  const request = useMutation({
    mutationFn: () => apiFetch('/auth/forgot-password', { method: 'POST', body: { email } }),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    request.mutate();
  }

  const { fields, message } = request.error
    ? formErrors(request.error)
    : { fields: {}, message: null };

  return (
    <AuthCard
      title="Forgot your password?"
      subtitle="Enter your email and we'll send you a link to choose a new one."
      footer={
        <Link to="/login" className="font-medium text-accent hover:underline">
          Back to log in
        </Link>
      }
    >
      {request.isSuccess ? (
        // the same answer whether or not the email has an account
        <p className="text-sm">
          If an account uses <strong>{email}</strong>, a reset link is on its way. It works for 30
          minutes. Check your spam folder too.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <FormError message={message} />
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fields.email?.[0]}
            required
          />
          <Button type="submit" loading={request.isPending} className="w-full">
            Send reset link
          </Button>
        </form>
      )}
    </AuthCard>
  );
}

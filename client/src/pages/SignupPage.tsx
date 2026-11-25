import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../auth/auth-context';
import { AuthCard } from '../components/AuthCard';
import { Button } from '../components/ui/Button';
import { FormError } from '../components/ui/FormError';
import { TextField } from '../components/ui/TextField';
import { formErrors, type FieldErrors } from '../lib/api';
import { usePageTitle } from '../hooks/usePageTitle';

export function SignupPage() {
  usePageTitle('Sign up');
  const { signup } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ username: '', email: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);

    try {
      await signup(form);
      navigate('/profile', { replace: true });
    } catch (err) {
      const { fields, message } = formErrors(err);
      setFieldErrors(fields);
      setError(message);
      setSubmitting(false);
    }
  }

  return (
    <AuthCard
      title="Create your account"
      subtitle="Start logging the wildlife you spot."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-accent hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <FormError message={error} />

        <TextField
          label="Username"
          autoComplete="username"
          value={form.username}
          onChange={(e) => setForm({ ...form, username: e.target.value })}
          error={fieldErrors.username?.[0]}
          hint="3–20 characters: letters, numbers and underscores"
          required
        />

        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          error={fieldErrors.email?.[0]}
          required
        />

        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          error={fieldErrors.password?.[0]}
          hint="At least 8 characters"
          required
        />

        <Button type="submit" loading={submitting} className="w-full">
          Sign up
        </Button>
      </form>
    </AuthCard>
  );
}

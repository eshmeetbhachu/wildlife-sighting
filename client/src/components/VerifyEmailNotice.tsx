import { useMutation } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';

// tells a logged in user with an unconfirmed email what to do, with a button to send the link again
export function VerifyEmailNotice({ email, action }: { email: string; action?: string }) {
  const resend = useMutation({
    mutationFn: () => apiFetch('/auth/resend-verification', { method: 'POST' }),
  });

  return (
    <div className="rounded-xl bg-accent-soft px-4 py-3 text-sm">
      <p>
        <strong>Confirm your email{action ? ` to ${action}` : ''}.</strong> We sent a link to{' '}
        <span className="font-medium">{email}</span>. Check your spam folder too.
      </p>
      <p className="mt-1 text-xs">
        {resend.isSuccess ? (
          'A new link is on its way.'
        ) : (
          <button
            type="button"
            onClick={() => resend.mutate()}
            disabled={resend.isPending}
            className="font-medium text-accent hover:underline disabled:opacity-50"
          >
            {resend.isPending ? 'Sending…' : 'Send the link again'}
          </button>
        )}
        {resend.error && <span className="ml-2 text-danger">{resend.error.message}</span>}
      </p>
    </div>
  );
}

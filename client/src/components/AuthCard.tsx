import type { ReactNode } from 'react';

// the centered card used by the login and signup pages
export function AuthCard({
  title,
  subtitle,
  footer,
  children,
}: {
  title: string;
  subtitle: string;
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-sm">
      <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <h1 className="text-xl font-semibold">{title}</h1>
        <p className="mt-1 mb-6 text-sm text-muted">{subtitle}</p>
        {children}
      </div>

      <p className="mt-4 text-center text-sm text-muted">{footer}</p>
    </div>
  );
}

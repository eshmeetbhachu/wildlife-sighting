import type { PublicUser } from '../types';
import { Avatar } from './ui/Avatar';

const joinedFormat = new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' });

// shared by your own profile and other people's, email is only passed for your own
export function ProfileCard({ user, email }: { user: PublicUser; email?: string }) {
  return (
    <section className="mx-auto max-w-xl rounded-2xl border border-line bg-surface p-6 sm:p-8">
      <div className="flex items-center gap-4">
        <Avatar username={user.username} size="lg" />

        <div className="min-w-0">
          <h1 className="truncate text-xl font-semibold">@{user.username}</h1>
          {email && <p className="truncate text-sm text-muted">{email}</p>}
          <p className="text-sm text-muted">
            Joined {joinedFormat.format(new Date(user.createdAt))}
          </p>
        </div>
      </div>

      {/* real numbers arrive once sightings exist */}
      <dl className="mt-6 grid grid-cols-2 gap-3">
        <Stat label="Sightings" value={0} />
        <Stat label="Species" value={0} />
      </dl>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-canvas px-4 py-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-lg font-semibold">{value}</dd>
    </div>
  );
}

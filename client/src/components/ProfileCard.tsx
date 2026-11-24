import type { Badge, PublicUser, UserStats } from '../types';
import { BadgeList } from './profile/BadgeList';
import { Avatar } from './ui/Avatar';

const joinedFormat = new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' });

type ProfileCardProps = {
  user: PublicUser;
  stats: UserStats;
  badges: Badge[];
  // only passed on your own profile
  email?: string;
};

export function ProfileCard({ user, stats, badges, email }: ProfileCardProps) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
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

      <dl className="mt-6 grid grid-cols-2 gap-3 sm:max-w-sm">
        <Stat label="Sightings" value={stats.sightings} />
        <Stat label="Species" value={stats.species} />
      </dl>

      <div className="mt-5">
        <BadgeList badges={badges} />
      </div>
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

import { Link } from 'react-router';
import { useAuth } from '../auth/auth-context';
import { Avatar } from '../components/ui/Avatar';
import { FormError } from '../components/ui/FormError';
import { PageLoader } from '../components/ui/PageLoader';
import { useLeaderboard } from '../lib/queries';
import type { LeaderboardEntry } from '../types';

const weekFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long' });

export function LeaderboardPage() {
  const { user } = useAuth();
  const { data, error, isPending } = useLeaderboard();

  if (isPending) return <PageLoader />;
  if (error) return <FormError message={error.message} />;

  // show the viewer's own row under the table if they're outside the top 20
  const meOutsideTop = data.me && !data.entries.some((e) => e.user.id === data.me!.user.id);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">This week&apos;s leaderboard</h1>
        <p className="text-sm text-muted">
          Most species spotted since Monday {weekFormat.format(new Date(data.weekStart))}. Resets
          every Monday.
        </p>
      </div>

      {data.entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line py-16 text-center">
          <p className="font-medium">No sightings this week yet</p>
          <Link
            to="/sightings/new"
            className="mt-4 inline-block rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent-hover"
          >
            Be the first
          </Link>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-surface">
          <table className="w-full text-sm">
            <thead className="border-b border-line text-left text-xs text-muted">
              <tr>
                <th className="w-14 px-4 py-2 font-medium">#</th>
                <th className="px-4 py-2 font-medium">Naturalist</th>
                <th className="px-4 py-2 text-right font-medium">Species</th>
                <th className="hidden px-4 py-2 text-right font-medium sm:table-cell">Sightings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.entries.map((entry) => (
                <Row key={entry.user.id} entry={entry} isMe={entry.user.id === user?.id} />
              ))}
              {meOutsideTop && <Row entry={data.me!} isMe />}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const MEDALS: Record<number, string> = { 1: '🥇', 2: '🥈', 3: '🥉' };

function Row({ entry, isMe }: { entry: LeaderboardEntry; isMe: boolean }) {
  return (
    <tr className={isMe ? 'bg-accent-soft' : undefined}>
      <td className="px-4 py-3 font-semibold">{MEDALS[entry.rank] ?? entry.rank}</td>
      <td className="px-4 py-3">
        <Link
          to={`/u/${entry.user.username}`}
          className="flex items-center gap-2 font-medium hover:underline"
        >
          <Avatar username={entry.user.username} />@{entry.user.username}
          {isMe && <span className="text-xs font-normal text-muted">(you)</span>}
        </Link>
      </td>
      <td className="px-4 py-3 text-right font-semibold">{entry.species}</td>
      <td className="hidden px-4 py-3 text-right text-muted sm:table-cell">{entry.sightings}</td>
    </tr>
  );
}

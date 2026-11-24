import { Link } from 'react-router';
import { useAuth } from '../auth/auth-context';
import type { LeaderboardEntry } from '../types';
import { Avatar } from './ui/Avatar';

const MEDALS: Record<number, string> = { 1: '🥇', 2: '🥈', 3: '🥉' };

type LeaderboardTableProps = {
  entries: LeaderboardEntry[];
  // the viewer's own row, shown under the table if they're outside the top entries
  me: LeaderboardEntry | null;
};

export function LeaderboardTable({ entries, me }: LeaderboardTableProps) {
  const { user } = useAuth();
  const meOutsideTop = me && !entries.some((e) => e.user.id === me.user.id);

  return (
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
          {entries.map((entry) => (
            <Row key={entry.user.id} entry={entry} isMe={entry.user.id === user?.id} />
          ))}
          {meOutsideTop && <Row entry={me} isMe />}
        </tbody>
      </table>
    </div>
  );
}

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

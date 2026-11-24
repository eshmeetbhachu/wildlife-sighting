import { Link } from 'react-router';
import { useChallenges } from '../../lib/queries';
import type { ChallengeSummary } from '../../types';
import { formatChallengeDates } from './dates';

const STATUS_LABELS: Record<ChallengeSummary['status'], string> = {
  live: 'On now',
  upcoming: 'Coming up',
  ended: 'Ended',
};

// every challenge, newest first; hidden completely while there are none
export function ChallengeList() {
  const { data: challenges = [] } = useChallenges();

  if (challenges.length === 0) return null;

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Challenges</h2>
      <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
        {challenges.map((c) => (
          <li key={c.slug}>
            <Link
              to={`/challenges/${c.slug}`}
              className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-accent-soft"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{c.title}</p>
                <p className="text-xs text-muted">{formatChallengeDates(c)}</p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  c.status === 'live'
                    ? 'bg-accent text-accent-ink'
                    : 'border border-line text-muted'
                }`}
              >
                {STATUS_LABELS[c.status]}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

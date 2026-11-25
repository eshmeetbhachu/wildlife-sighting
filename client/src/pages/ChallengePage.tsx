import { Link, useParams } from 'react-router';
import { ChallengeMap } from '../components/challenges/ChallengeMap';
import { formatChallengeDates, timeLeft } from '../components/challenges/dates';
import { LeaderboardTable } from '../components/LeaderboardTable';
import { FormError } from '../components/ui/FormError';
import { PageLoader } from '../components/ui/PageLoader';
import { ApiError } from '../lib/api';
import { FILTER_GROUPS } from '../lib/filters';
import { useChallenge } from '../lib/queries';
import type { ChallengeDetail } from '../types';
import { usePageTitle } from '../hooks/usePageTitle';

const dayFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });

export function ChallengePage() {
  const { slug = '' } = useParams();
  const { data, error, isPending } = useChallenge(slug);
  usePageTitle(data?.challenge.title);

  if (isPending) return <PageLoader />;

  if (error) {
    return error instanceof ApiError && error.status === 404 ? (
      <div className="py-16 text-center">
        <h1 className="text-xl font-semibold">Challenge not found</h1>
        <Link to="/leaderboard" className="mt-4 inline-block text-sm text-accent hover:underline">
          See all challenges
        </Link>
      </div>
    ) : (
      <FormError message={error.message} />
    );
  }

  const { challenge, totals, leaderboard } = data;

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-2xl font-semibold">{challenge.title}</h1>
          <p className="text-sm font-medium">
            {challenge.status === 'live' && <>Ends in {timeLeft(challenge.endsAt)}</>}
            {challenge.status === 'upcoming' && <>Starts in {timeLeft(challenge.startsAt)}</>}
            {challenge.status === 'ended' && <span className="text-muted">Ended</span>}
          </p>
        </div>
        <p className="text-sm text-muted">
          {formatChallengeDates(challenge)}
          {challenge.description && ` · ${challenge.description}`}
        </p>
        <p className="text-sm">
          <Stat value={totals.species} label="species found" /> ·{' '}
          <Stat value={totals.sightings} label="sightings" /> ·{' '}
          <Stat value={totals.people} label="people" />
        </p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="space-y-6">
          <ChallengeMap
            center={challenge.center}
            radiusM={challenge.radiusM}
            sightings={data.sightings}
          />
          <FoundList found={data.found} />
        </div>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Leaderboard</h2>
          {leaderboard.entries.length === 0 ? (
            <p className="text-sm text-muted">
              {challenge.status === 'upcoming'
                ? 'Sightings start counting when the challenge begins.'
                : 'Nobody has posted a sighting here yet.'}
            </p>
          ) : (
            <LeaderboardTable entries={leaderboard.entries} me={leaderboard.me} />
          )}
          {challenge.status === 'live' && (
            <Link
              to="/sightings/new"
              className="inline-block rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent-hover"
            >
              Add a sighting
            </Link>
          )}
        </section>
      </div>
    </div>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <span>
      <span className="font-semibold">{value}</span> <span className="text-muted">{label}</span>
    </span>
  );
}

// the species checklist, grouped like the life list, with who found each one first
function FoundList({ found }: { found: ChallengeDetail['found'] }) {
  if (found.length === 0) return null;

  const groups = FILTER_GROUPS.map(({ value, label }) => ({
    value,
    label,
    entries: found.filter((f) => f.species.group === value),
  })).filter((group) => group.entries.length > 0);

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">Found so far</h2>

      {groups.map((group) => (
        <div key={group.value} className="space-y-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <span
              className="size-2.5 rounded-full"
              style={{ background: `var(--g-${group.value})` }}
            />
            {group.label} ({group.entries.length})
          </h3>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {group.entries.map((entry) => (
              <li
                key={entry.species.id}
                className="flex items-center justify-between gap-4 px-4 py-2.5"
              >
                <p className="min-w-0 truncate text-sm font-medium">{entry.species.commonName}</p>
                <p className="shrink-0 text-right text-xs text-muted">
                  first:{' '}
                  <Link
                    to={`/u/${entry.firstBy.username}`}
                    className="font-medium text-ink hover:underline"
                  >
                    @{entry.firstBy.username}
                  </Link>
                  , {dayFormat.format(new Date(entry.firstAt))}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

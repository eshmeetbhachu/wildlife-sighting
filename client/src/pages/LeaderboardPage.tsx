import { Link } from 'react-router';
import { ChallengeList } from '../components/challenges/ChallengeList';
import { LeaderboardTable } from '../components/LeaderboardTable';
import { FormError } from '../components/ui/FormError';
import { PageLoader } from '../components/ui/PageLoader';
import { useLeaderboard } from '../lib/queries';
import { usePageTitle } from '../hooks/usePageTitle';

const weekFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long' });

export function LeaderboardPage() {
  usePageTitle('Leaderboard');
  const { data, error, isPending } = useLeaderboard();

  if (isPending) return <PageLoader />;
  if (error) return <FormError message={error.message} />;

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <section className="space-y-6">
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
          <LeaderboardTable entries={data.entries} me={data.me} />
        )}
      </section>

      <ChallengeList />
    </div>
  );
}

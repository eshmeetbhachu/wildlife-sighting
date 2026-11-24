import { Link } from 'react-router';
import { useChallenges } from '../../lib/queries';

// a thin strip on the map while a challenge is running
export function ChallengeBanner() {
  const { data: challenges = [] } = useChallenges();
  const live = challenges.find((c) => c.status === 'live');

  if (!live) return null;

  return (
    <Link
      to={`/challenges/${live.slug}`}
      className="block rounded-xl border border-line bg-surface px-4 py-2 text-sm shadow-lg hover:bg-accent-soft"
    >
      <span aria-hidden>🏁 </span>
      <span className="font-medium">{live.title}</span> is on.{' '}
      <span className="font-medium text-accent">See the challenge →</span>
    </Link>
  );
}

import type { ChallengeSummary } from '../../types';

const dayFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });

// "1 Dec – 14 Dec"; endsAt is midnight after the last day, so step back a moment
export function formatChallengeDates({
  startsAt,
  endsAt,
}: Pick<ChallengeSummary, 'startsAt' | 'endsAt'>) {
  const lastDay = new Date(new Date(endsAt).getTime() - 1);
  return `${dayFormat.format(new Date(startsAt))} – ${dayFormat.format(lastDay)}`;
}

// "4d 6h", "3h 20m", "12m"
export function timeLeft(until: string, now = Date.now()) {
  const minutes = Math.max(0, Math.floor((new Date(until).getTime() - now) / 60_000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  return `${minutes}m`;
}

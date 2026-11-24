import { FILTER_GROUPS } from '../../lib/filters';
import { useLifeList } from '../../lib/queries';
import type { LifeListEntry } from '../../types';
import { FormError } from '../ui/FormError';
import { PageLoader } from '../ui/PageLoader';

const firstSeenFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

// every species the user has logged, grouped into birds, mammals and so on
export function LifeList({ username }: { username: string }) {
  const { data, error, isPending } = useLifeList(username);

  if (isPending) return <PageLoader />;
  if (error) return <FormError message={error.message} />;

  if (data.length === 0) {
    return <p className="text-sm text-muted">No species logged yet.</p>;
  }

  const groups = FILTER_GROUPS.map(({ value, label }) => ({
    value,
    label,
    entries: data.filter((entry) => entry.species.group === value),
  })).filter((group) => group.entries.length > 0);

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted">
        {data.length} species · ✓ means at least one sighting is verified
      </p>

      {groups.map((group) => (
        <section key={group.value} className="space-y-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <span
              className="size-2.5 rounded-full"
              style={{ background: `var(--g-${group.value})` }}
            />
            {group.label} ({group.entries.length})
          </h3>

          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {group.entries.map((entry) => (
              <LifeListRow key={entry.species.id} entry={entry} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function LifeListRow({ entry }: { entry: LifeListEntry }) {
  return (
    <li className="flex items-center justify-between gap-4 px-4 py-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">
          {entry.species.commonName}
          {entry.verified && (
            <span className="ml-1.5 text-accent" title="Verified">
              ✓
            </span>
          )}
        </p>
        <p className="truncate text-xs text-muted italic">{entry.species.scientificName}</p>
      </div>
      <p className="shrink-0 text-right text-xs text-muted">
        First seen {firstSeenFormat.format(new Date(entry.firstSeenAt))}
        <br />
        {entry.sightings} {entry.sightings === 1 ? 'sighting' : 'sightings'}
      </p>
    </li>
  );
}

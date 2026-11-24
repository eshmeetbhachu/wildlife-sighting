import { Link } from 'react-router';
import { timeAgo } from '../../lib/format';
import type { Sighting } from '../../types';
import { StatusBadge } from './StatusBadge';

export function SightingCard({ sighting }: { sighting: Sighting }) {
  const name = sighting.species?.commonName ?? 'Unknown species';

  return (
    <Link
      to={`/sightings/${sighting.id}`}
      className="group overflow-hidden rounded-2xl border border-line bg-surface transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-accent"
    >
      <div className="aspect-[4/3] overflow-hidden bg-canvas">
        <img
          src={sighting.photo.thumbnailUrl}
          alt={name}
          loading="lazy"
          className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </div>

      <div className="space-y-0.5 p-3">
        <div className="flex items-center gap-2">
          {sighting.species ? (
            <p className="truncate font-medium">{name}</p>
          ) : (
            <StatusBadge status="needs_id" />
          )}
        </div>
        <p className="text-xs text-muted">
          @{sighting.user.username} · {timeAgo(sighting.createdAt)}
        </p>
      </div>
    </Link>
  );
}

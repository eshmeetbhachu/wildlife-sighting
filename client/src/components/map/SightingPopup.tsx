import { Link } from 'react-router';
import { timeAgo } from '../../lib/format';
import type { Sighting } from '../../types';

export function SightingPopup({ sighting }: { sighting: Sighting }) {
  const name = sighting.species?.commonName ?? 'Unknown species';

  return (
    <div className="w-52 space-y-2 font-sans">
      <img
        src={sighting.photo.thumbnailUrl}
        alt={name}
        className="h-28 w-full rounded-lg bg-canvas object-cover"
      />

      <div>
        <p className="text-sm font-semibold">{name}</p>
        <p className="text-xs text-muted">
          @{sighting.user.username} · {timeAgo(sighting.observedAt)}
        </p>
        {sighting.location.approximate && (
          <p className="mt-1 text-xs text-muted">Approximate location (sensitive species)</p>
        )}
      </div>

      <Link
        to={`/sightings/${sighting.id}`}
        className="block text-sm font-medium text-accent! hover:underline"
      >
        View sighting →
      </Link>
    </div>
  );
}

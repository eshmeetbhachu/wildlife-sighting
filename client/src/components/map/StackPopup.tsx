import { Link } from 'react-router';
import { timeAgo } from '../../lib/format';
import type { Sighting } from '../../types';

// several sightings on the exact same spot, listed instead of drawn on top of each other
export function StackPopup({ sightings }: { sightings: Sighting[] }) {
  return (
    <div className="w-60 space-y-2 font-sans">
      <p className="text-sm font-semibold">{sightings.length} sightings here</p>

      <ul className="max-h-64 space-y-1.5 overflow-y-auto">
        {sightings.map((sighting) => (
          <li key={sighting.id}>
            <Link
              to={`/sightings/${sighting.id}`}
              className="flex items-center gap-2 rounded-md p-1 text-ink! hover:bg-accent-soft"
            >
              <img
                src={sighting.photo.thumbnailUrl}
                alt=""
                className="size-10 shrink-0 rounded-md bg-canvas object-cover"
              />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">
                  {sighting.species?.commonName ?? 'Unknown species'}
                </span>
                <span className="block truncate text-xs text-muted">
                  @{sighting.user.username} · {timeAgo(sighting.observedAt)}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

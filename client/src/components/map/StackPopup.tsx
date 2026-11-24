import { Link } from 'react-router';
import { timeAgo } from '../../lib/format';
import type { Sighting } from '../../types';

type StackPopupProps = {
  sightings: Sighting[];
  // when given, picking one opens it in the side panel instead of going to its page
  onSelect?: (id: string) => void;
};

const rowClass =
  'flex w-full items-center gap-2 rounded-md p-1 text-left text-ink! hover:bg-accent-soft';

// several sightings on the exact same spot, listed instead of drawn on top of each other
export function StackPopup({ sightings, onSelect }: StackPopupProps) {
  return (
    <div className="w-60 space-y-2 font-sans">
      <p className="text-sm font-semibold">{sightings.length} sightings here</p>

      <ul className="max-h-64 space-y-1.5 overflow-y-auto">
        {sightings.map((sighting) => (
          <li key={sighting.id}>
            {onSelect ? (
              <button onClick={() => onSelect(sighting.id)} className={rowClass}>
                <Row sighting={sighting} />
              </button>
            ) : (
              <Link to={`/sightings/${sighting.id}`} className={rowClass}>
                <Row sighting={sighting} />
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Row({ sighting }: { sighting: Sighting }) {
  return (
    <>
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
    </>
  );
}

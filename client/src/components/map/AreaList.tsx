import { timeAgo } from '../../lib/format';
import type { NearbySighting, Sighting } from '../../types';
import { Button } from '../ui/Button';

type AreaListProps = {
  title: string;
  sightings: (Sighting | NearbySighting)[];
  loading: boolean;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  // opens a sighting in the side panel
  onSelect: (id: string) => void;
};

function formatDistance(meters: number) {
  return meters < 1000 ? `${meters} m away` : `${(meters / 1000).toFixed(1)} km away`;
}

// compact list of sightings next to the map
export function AreaList({
  title,
  sightings,
  loading,
  hasMore,
  loadingMore,
  onLoadMore,
  onSelect,
}: AreaListProps) {
  return (
    <div className="space-y-3">
      <h2 className="text-sm font-semibold">{title}</h2>

      {!loading && sightings.length === 0 && (
        <p className="text-sm text-muted">Nothing here yet. Try zooming out or clearing filters.</p>
      )}

      <ul className="space-y-1">
        {sightings.map((sighting) => (
          <li key={sighting.id}>
            <button
              onClick={() => onSelect(sighting.id)}
              className="flex w-full items-center gap-3 rounded-xl p-1.5 text-left hover:bg-accent-soft"
            >
              <img
                src={sighting.photo.thumbnailUrl}
                alt=""
                loading="lazy"
                className="size-14 shrink-0 rounded-lg bg-canvas object-cover"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">
                  {sighting.species?.commonName ?? 'Needs ID'}
                </p>
                <p className="truncate text-xs text-muted">
                  @{sighting.user.username} · {timeAgo(sighting.observedAt)}
                </p>
                {'distanceMeters' in sighting && (
                  <p className="text-xs font-medium text-accent">
                    {formatDistance(sighting.distanceMeters)}
                  </p>
                )}
              </div>
            </button>
          </li>
        ))}
      </ul>

      {hasMore && (
        <Button variant="ghost" loading={loadingMore} onClick={onLoadMore} className="w-full">
          Load more
        </Button>
      )}
    </div>
  );
}

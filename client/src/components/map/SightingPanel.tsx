import { Link } from 'react-router';
import { formatDateTime, groupLabels } from '../../lib/format';
import { useComments, useIdentifications, useSighting } from '../../lib/queries';
import { ShareButton } from '../sightings/ShareButton';
import { StatusBadge } from '../sightings/StatusBadge';
import { FormError } from '../ui/FormError';
import { PageLoader } from '../ui/PageLoader';

// the details of one sighting next to the map: photo, species, a short description and who saw it
export function SightingPanelContent({ id }: { id: string }) {
  const { data: sighting, error, isPending } = useSighting(id);
  const { data: identifications = [] } = useIdentifications(id);
  const { data: comments = [] } = useComments(id);

  if (isPending) return <PageLoader />;
  if (error) return <FormError message={error.message} />;

  const { species } = sighting;
  const name = species?.commonName ?? 'Unknown species';

  return (
    <div className="space-y-4">
      <img
        src={sighting.photo.url}
        alt={name}
        className="max-h-80 w-full rounded-xl bg-canvas object-cover"
      />

      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={sighting.status} />
          {species && <span className="text-xs text-muted">{groupLabels[species.group]}</span>}
        </div>
        <h2 className="text-xl font-semibold">{name}</h2>
        {species && <p className="text-sm text-muted italic">{species.scientificName}</p>}
      </div>

      {species?.description ? (
        <p className="text-sm leading-relaxed">{species.description}</p>
      ) : (
        !species && (
          <p className="text-sm text-muted">
            The poster wasn&apos;t sure what this is. Open the sighting to suggest a species.
          </p>
        )
      )}

      <div className="space-y-1 text-sm">
        <p>
          <Link to={`/u/${sighting.user.username}`} className="font-medium hover:underline">
            @{sighting.user.username}
          </Link>{' '}
          <span className="text-muted">· {formatDateTime(sighting.observedAt)}</span>
        </p>
        {sighting.note && (
          <blockquote className="border-l-2 border-accent pl-3 whitespace-pre-line">
            {sighting.note}
          </blockquote>
        )}
        {sighting.location.approximate && (
          <p className="text-xs text-muted">
            Approximate area only, to protect this species from disturbance.
          </p>
        )}
        <p className="text-xs text-muted">
          {identifications.length} {identifications.length === 1 ? 'ID' : 'IDs'} · {comments.length}{' '}
          {comments.length === 1 ? 'comment' : 'comments'}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Link
          to={`/sightings/${sighting.id}`}
          className="rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-accent-ink hover:bg-accent-hover"
        >
          Open full page →
        </Link>
        <ShareButton sighting={sighting} />
      </div>
    </div>
  );
}

// the desktop version: a column on the right side of the map
export function SightingPanel({ id, onClose }: { id: string; onClose: () => void }) {
  return (
    <aside
      aria-label="Sighting details"
      className="absolute inset-y-0 right-0 z-20 w-96 overflow-y-auto border-l border-line bg-surface p-4 shadow-xl"
    >
      <div className="mb-2 flex justify-end">
        <button
          onClick={onClose}
          aria-label="Close"
          className="rounded-lg px-2 py-1 text-muted hover:bg-accent-soft"
        >
          ✕
        </button>
      </div>
      <SightingPanelContent id={id} />
    </aside>
  );
}

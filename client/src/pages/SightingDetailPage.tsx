import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAuth } from '../auth/auth-context';
import { CommentsPanel } from '../components/community/CommentsPanel';
import { IdentificationsPanel } from '../components/community/IdentificationsPanel';
import { ReportButton } from '../components/community/ReportButton';
import { LocationMap } from '../components/sightings/maps';
import { ShareButton } from '../components/sightings/ShareButton';
import { StatusBadge } from '../components/sightings/StatusBadge';
import { Button } from '../components/ui/Button';
import { FormError } from '../components/ui/FormError';
import { PageLoader } from '../components/ui/PageLoader';
import { ApiError } from '../lib/api';
import { formatDateTime, groupLabels } from '../lib/format';
import { useDeleteSighting, useSighting } from '../lib/queries';
import type { Sighting } from '../types';
import { SpeciesAbout } from '../components/sightings/SpeciesAbout';
import { usePageTitle } from '../hooks/usePageTitle';

export function SightingDetailPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const { data: sighting, error, isPending } = useSighting(id);
  usePageTitle(sighting && (sighting.species?.commonName ?? 'Unknown species'));

  if (isPending) return <PageLoader />;

  if (error) {
    return error instanceof ApiError && error.status === 404 ? (
      <div className="py-16 text-center">
        <h1 className="text-xl font-semibold">Sighting not found</h1>
        <Link
          to="/sightings"
          className="mt-4 inline-block text-sm font-medium text-accent hover:underline"
        >
          Back to sightings
        </Link>
      </div>
    ) : (
      <FormError message={error.message} />
    );
  }

  const { species } = sighting;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
      <img
        src={sighting.photo.url}
        alt={species?.commonName ?? 'Unknown species'}
        width={sighting.photo.width}
        height={sighting.photo.height}
        className="h-auto w-full rounded-2xl border border-line bg-surface"
      />

      <section className="space-y-5 rounded-2xl border border-line bg-surface p-5 sm:p-6">
        {sighting.hidden && (
          <p className="rounded-lg border border-danger/30 px-3 py-2 text-sm">
            This sighting is hidden after several reports. An admin will review it, until then only
            you can see it.
          </p>
        )}
        {sighting.photoFlag && !sighting.hidden && (
          <p className="rounded-lg bg-accent-soft px-3 py-2 text-xs">
            Photo may not show wildlife (it looks like {sighting.photoFlag}).
          </p>
        )}

        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={sighting.status} />
            {species && <span className="text-xs text-muted">{groupLabels[species.group]}</span>}
          </div>
          <h1 className="text-2xl font-semibold">{species?.commonName ?? 'Unknown species'}</h1>
          {species && <p className="text-sm text-muted italic">{species.scientificName}</p>}
          {species && <SpeciesAbout species={species} className="pt-2" />}
          {sighting.modelSuggestion && (
            <p className="pt-1 text-xs text-muted">
              Model&apos;s guess:{' '}
              <span className="font-medium text-ink">
                {sighting.modelSuggestion.species.commonName}
              </span>{' '}
              ({Math.round(sighting.modelSuggestion.confidence * 100)}%)
            </p>
          )}
        </div>

        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted">Spotted by</dt>
          <dd>
            <Link
              to={`/u/${sighting.user.username}`}
              className="font-medium text-accent hover:underline"
            >
              @{sighting.user.username}
            </Link>
          </dd>
          <dt className="text-muted">Seen</dt>
          <dd>{formatDateTime(sighting.observedAt)}</dd>
        </dl>

        <div className="space-y-1.5">
          <LocationMap location={sighting.location} />
          {sighting.location.approximate && (
            <p className="text-xs text-muted">
              Approximate area only, to protect this species from disturbance.
            </p>
          )}
        </div>

        {sighting.note && (
          <blockquote className="border-l-2 border-accent pl-3 text-sm whitespace-pre-line">
            {sighting.note}
          </blockquote>
        )}

        <hr className="border-line" />
        <IdentificationsPanel sighting={sighting} />

        <hr className="border-line" />
        <CommentsPanel sightingId={sighting.id} />

        {sighting.isOwner && (
          <>
            <hr className="border-line" />
            <DeleteSighting sighting={sighting} />
          </>
        )}

        <div className="flex items-start justify-between gap-2">
          {!sighting.hidden && <ShareButton sighting={sighting} />}
          {user?.emailVerified && !sighting.isOwner && !sighting.hidden && (
            <ReportButton sightingId={sighting.id} />
          )}
        </div>
      </section>
    </div>
  );
}

// asks once more before deleting, there is no undo
function DeleteSighting({ sighting }: { sighting: Sighting }) {
  const navigate = useNavigate();
  const deleteSighting = useDeleteSighting();
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <Button variant="ghost" className="text-danger" onClick={() => setConfirming(true)}>
        Delete sighting
      </Button>
    );
  }

  return (
    <div className="space-y-2 rounded-xl border border-danger/30 p-3">
      <p className="text-sm">Delete this sighting and its photo? This can't be undone.</p>
      <div className="flex gap-2">
        <Button
          variant="danger"
          loading={deleteSighting.isPending}
          onClick={() =>
            deleteSighting.mutate(sighting.id, {
              onSuccess: () => navigate('/sightings', { replace: true }),
            })
          }
        >
          Delete
        </Button>
        <Button variant="ghost" onClick={() => setConfirming(false)}>
          Cancel
        </Button>
      </div>
      {deleteSighting.error && <FormError message={deleteSighting.error.message} />}
    </div>
  );
}

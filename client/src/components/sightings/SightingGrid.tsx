import type { ReactNode } from 'react';
import { useSightingList } from '../../lib/queries';
import type { Sighting } from '../../types';
import { Button } from '../ui/Button';
import { FormError } from '../ui/FormError';
import { PageLoader } from '../ui/PageLoader';
import { SightingCard } from './SightingCard';

type SightingGridProps = {
  username?: string;
  status?: Sighting['status'];
  empty: ReactNode;
};

// grid of sighting cards with a "load more" button, for everyone or a single user
export function SightingGrid({ username, status, empty }: SightingGridProps) {
  const { data, error, isPending, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useSightingList(username, status);

  if (isPending) return <PageLoader />;
  if (error) return <FormError message={error.message} />;

  const sightings = data.pages.flatMap((page) => page.items);

  if (sightings.length === 0) return <>{empty}</>;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sightings.map((sighting) => (
          <SightingCard key={sighting.id} sighting={sighting} />
        ))}
      </div>

      {hasNextPage && (
        <div className="flex justify-center">
          <Button variant="ghost" loading={isFetchingNextPage} onClick={() => fetchNextPage()}>
            Load more
          </Button>
        </div>
      )}
    </div>
  );
}

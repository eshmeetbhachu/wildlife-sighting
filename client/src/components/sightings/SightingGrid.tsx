import type { ReactNode } from 'react';
import { useSightingList } from '../../lib/queries';
import { Button } from '../ui/Button';
import { FormError } from '../ui/FormError';
import { PageLoader } from '../ui/PageLoader';
import { SightingCard } from './SightingCard';

// grid of sighting cards with a "load more" button, for everyone or a single user
export function SightingGrid({ username, empty }: { username?: string; empty: ReactNode }) {
  const { data, error, isPending, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useSightingList(username);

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

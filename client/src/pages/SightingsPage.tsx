import { useState } from 'react';
import { Link } from 'react-router';
import { Tabs } from '../components/profile/ProfileTabs';
import { SightingGrid } from '../components/sightings/SightingGrid';
import { useModelStats } from '../lib/queries';
import { usePageTitle } from '../hooks/usePageTitle';

type Tab = 'all' | 'needs_id';

export function SightingsPage() {
  usePageTitle('Sightings');
  const [tab, setTab] = useState<Tab>('all');
  const { data: modelStats } = useModelStats();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Recent sightings</h1>
          <p className="text-sm text-muted">
            What people have spotted lately.{' '}
            <Link to="/leaderboard" className="font-medium text-accent hover:underline">
              This week&apos;s leaderboard →
            </Link>
          </p>
        </div>

        {/* how often the model's top guess matched what the community verified */}
        {modelStats?.accuracy != null && (
          <p className="text-xs text-muted">
            Model accuracy:{' '}
            <span className="font-semibold text-ink">{Math.round(modelStats.accuracy * 100)}%</span>{' '}
            ({modelStats.verified} verified sightings)
          </p>
        )}
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { value: 'all', label: 'All' },
          { value: 'needs_id', label: 'Needs ID' },
        ]}
      />

      <SightingGrid
        status={tab === 'needs_id' ? 'needs_id' : undefined}
        empty={
          tab === 'needs_id' ? (
            <p className="py-8 text-center text-sm text-muted">
              Every sighting has been verified. Nice work, everyone.
            </p>
          ) : (
            <div className="rounded-2xl border border-dashed border-line py-16 text-center">
              <p className="font-medium">No sightings yet</p>
              <p className="mt-1 text-sm text-muted">Be the first to post one.</p>
              <Link
                to="/sightings/new"
                className="mt-4 inline-block rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent-hover"
              >
                Add a sighting
              </Link>
            </div>
          )
        }
      />
    </div>
  );
}

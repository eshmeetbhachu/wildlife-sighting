import { Link } from 'react-router';
import { SightingGrid } from '../components/sightings/SightingGrid';

export function SightingsPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Recent sightings</h1>
          <p className="text-sm text-muted">What people have spotted lately, newest first.</p>
        </div>
      </div>

      <SightingGrid
        empty={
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
        }
      />
    </div>
  );
}

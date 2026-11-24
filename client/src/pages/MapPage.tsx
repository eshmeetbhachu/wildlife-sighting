import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useAuth } from '../auth/auth-context';
import { ChallengeBanner } from '../components/challenges/ChallengeBanner';
import { AreaList } from '../components/map/AreaList';
import { FilterPanel } from '../components/map/FilterPanel';
import { GuestIntro } from '../components/map/GuestIntro';
import { MapLegend } from '../components/map/MapLegend';
import { NearMeControl } from '../components/map/NearMeControl';
import { SightingsMap } from '../components/map/SightingsMap';
import { BottomSheet } from '../components/ui/BottomSheet';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
  countActiveFilters,
  readFilters,
  toApiParams,
  writeFilters,
  type Filters,
} from '../lib/filters';
import { useAreaSightings, useMapView, useNearbySightings, type NearMe } from '../lib/queries';
import type { LatLng, Viewport } from '../types';

const DEFAULT_CENTER: LatLng = { lat: 30.7333, lng: 76.7794 };
const DEFAULT_ZOOM = 12;

// the map's starting position can come from a shared link: /?lat=30.74&lng=76.81&z=14
function readInitialView(params: URLSearchParams) {
  const lat = Number(params.get('lat'));
  const lng = Number(params.get('lng'));
  const zoom = Number(params.get('z'));

  const valid =
    params.has('lat') && Math.abs(lat) <= 90 && params.has('lng') && Math.abs(lng) <= 180;

  return {
    center: valid ? { lat, lng } : DEFAULT_CENTER,
    zoom: Number.isInteger(zoom) && zoom >= 2 && zoom <= 19 ? zoom : DEFAULT_ZOOM,
  };
}

export function MapPage() {
  const { user, loading } = useAuth();
  const [params, setParams] = useSearchParams();

  const filters = readFilters(params);
  const apiFilters = toApiParams(filters);

  // read once, after that the map is in charge and writes its position back to the url
  const [initialView] = useState(() => readInitialView(params));
  const [viewport, setViewport] = useState<Viewport | null>(null);
  const [nearMe, setNearMe] = useState<NearMe | null>(null);
  const [sheet, setSheet] = useState<'filters' | 'list' | null>(null);

  // wait for the map to settle before asking the api
  const settledViewport = useDebouncedValue(viewport, 300);

  const mapView = useMapView(nearMe ? null : settledViewport, apiFilters);
  const area = useAreaSightings(nearMe ? null : (settledViewport?.bbox ?? null), apiFilters);
  const nearby = useNearbySightings(nearMe, apiFilters);

  const handleViewportChange = useCallback(
    (next: Viewport) => {
      setViewport(next);
      setParams(
        (current) => {
          const updated = new URLSearchParams(current);
          updated.set('lat', next.center.lat.toFixed(5));
          updated.set('lng', next.center.lng.toFixed(5));
          updated.set('z', String(next.zoom));
          return updated;
        },
        // moving the map shouldn't fill the browser history
        { replace: true },
      );
    },
    [setParams],
  );

  const updateFilters = (next: Filters) => setParams((current) => writeFilters(current, next));
  const closeSheet = useCallback(() => setSheet(null), []);

  const totalInView = mapView.data
    ? mapView.data.clusters.reduce((sum, c) => sum + c.count, 0) + mapView.data.sightings.length
    : 0;

  const filterPanel = <FilterPanel filters={filters} onChange={updateFilters} />;

  const list = nearMe ? (
    <AreaList
      title={`${nearby.data?.length ?? 0} within ${nearMe.radiusKm} km, nearest first`}
      sightings={nearby.data ?? []}
      loading={nearby.isPending}
    />
  ) : (
    <AreaList
      title={`${totalInView} in this area`}
      sightings={area.data?.pages.flatMap((page) => page.items) ?? []}
      loading={area.isPending}
      hasMore={area.hasNextPage}
      loadingMore={area.isFetchingNextPage}
      onLoadMore={() => area.fetchNextPage()}
    />
  );

  const activeFilters = countActiveFilters(filters);

  return (
    <div className="flex h-[calc(100dvh-57px)]">
      <aside className="hidden w-[340px] shrink-0 space-y-6 overflow-y-auto border-r border-line bg-surface p-4 lg:block">
        {filterPanel}
        <hr className="border-line" />
        {list}
      </aside>

      {/* isolate keeps leaflet's z-indexes from covering the header menu */}
      <div className="relative isolate flex-1">
        <SightingsMap
          initialCenter={initialView.center}
          initialZoom={initialView.zoom}
          clusters={nearMe ? [] : (mapView.data?.clusters ?? [])}
          sightings={nearMe ? (nearby.data ?? []) : (mapView.data?.sightings ?? [])}
          nearMe={nearMe}
          onViewportChange={handleViewportChange}
        />

        <div className="absolute top-3 right-3 z-10">
          <NearMeControl value={nearMe} onChange={setNearMe} />
        </div>

        <div className="absolute inset-x-3 top-16 z-10 space-y-2 lg:inset-x-auto lg:top-3 lg:left-1/2 lg:w-96 lg:-translate-x-1/2">
          <ChallengeBanner />
          {!loading && !user && <GuestIntro />}
        </div>

        <div className="absolute bottom-6 left-3 z-10 hidden max-w-md lg:block">
          <MapLegend />
        </div>

        <div className="absolute bottom-6 left-1/2 z-10 flex -translate-x-1/2 gap-2 lg:hidden">
          <button
            onClick={() => setSheet('filters')}
            className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-medium shadow-lg"
          >
            Filters{activeFilters > 0 && ` (${activeFilters})`}
          </button>
          <button
            onClick={() => setSheet('list')}
            className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-medium shadow-lg"
          >
            List
          </button>
        </div>
      </div>

      <BottomSheet title="Filters" open={sheet === 'filters'} onClose={closeSheet}>
        {filterPanel}
      </BottomSheet>

      <BottomSheet title="Sightings" open={sheet === 'list'} onClose={closeSheet}>
        {list}
      </BottomSheet>
    </div>
  );
}

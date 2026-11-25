import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useAuth } from '../auth/auth-context';
import { ChallengeBanner } from '../components/challenges/ChallengeBanner';
import { AreaList } from '../components/map/AreaList';
import { FilterPanel } from '../components/map/FilterPanel';
import { GuestIntro } from '../components/map/GuestIntro';
import { MapLegend } from '../components/map/MapLegend';
import { NearMeControl } from '../components/map/NearMeControl';
import { SightingPanel, SightingPanelContent } from '../components/map/SightingPanel';
import { SightingsMap, type MapJump } from '../components/map/SightingsMap';
import { BottomSheet } from '../components/ui/BottomSheet';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useMediaQuery } from '../hooks/useMediaQuery';
import {
  countActiveFilters,
  readFilters,
  toApiParams,
  writeFilters,
  type Filters,
} from '../lib/filters';
import {
  useAreaSightings,
  useMapView,
  useNearbySightings,
  useSighting,
  type NearMe,
} from '../lib/queries';
import type { LatLng, Viewport } from '../types';

// all of india, until we know where the visitor is
const DEFAULT_CENTER: LatLng = { lat: 22.5, lng: 79 };
const DEFAULT_ZOOM = 5;
const LOCAL_ZOOM = 12;

// the map's starting position can come from a shared link: /?lat=30.74&lng=76.81&z=14
function readInitialView(params: URLSearchParams) {
  const lat = Number(params.get('lat'));
  const lng = Number(params.get('lng'));
  const zoom = Number(params.get('z'));

  const valid =
    params.has('lat') && Math.abs(lat) <= 90 && params.has('lng') && Math.abs(lng) <= 180;

  return {
    fromLink: valid,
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
  const [jumpTo, setJumpTo] = useState<MapJump | null>(null);
  const isDesktop = useMediaQuery('(min-width: 1024px)');

  // the open sighting lives in the url (?s=<id>), so back closes it and the link can be shared
  const selectedId = params.get('s');
  const selected = useSighting(selectedId ?? '', Boolean(selectedId));

  // the sighting a shared link pointed at, the map zooms in on it once it loads
  const [linkedId] = useState(() => params.get('s'));

  // first visit without a position in the link: start where the visitor is, if they allow it
  useEffect(() => {
    if (initialView.fromLink || linkedId || !navigator.geolocation) return;

    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        setJumpTo({ center: { lat: coords.latitude, lng: coords.longitude }, zoom: LOCAL_ZOOM }),
      () => {},
      { timeout: 10_000, maximumAge: 10 * 60_000 },
    );
  }, [initialView.fromLink, linkedId]);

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

  const selectSighting = useCallback(
    (id: string) => {
      setSheet(null);
      setParams((current) => {
        const updated = new URLSearchParams(current);
        updated.set('s', id);
        return updated;
      });
    },
    [setParams],
  );

  const closeSighting = useCallback(() => {
    setParams((current) => {
      const updated = new URLSearchParams(current);
      updated.delete('s');
      return updated;
    });
  }, [setParams]);

  const totalInView = mapView.data
    ? mapView.data.clusters.reduce((sum, c) => sum + c.count, 0) + mapView.data.sightings.length
    : 0;

  const filterPanel = <FilterPanel filters={filters} onChange={updateFilters} />;

  const list = nearMe ? (
    <AreaList
      title={`${nearby.data?.length ?? 0} within ${nearMe.radiusKm} km, nearest first`}
      sightings={nearby.data ?? []}
      loading={nearby.isPending}
      onSelect={selectSighting}
    />
  ) : (
    <AreaList
      title={`${totalInView} in this area`}
      sightings={area.data?.pages.flatMap((page) => page.items) ?? []}
      loading={area.isPending}
      hasMore={area.hasNextPage}
      loadingMore={area.isFetchingNextPage}
      onLoadMore={() => area.fetchNextPage()}
      onSelect={selectSighting}
    />
  );

  const activeFilters = countActiveFilters(filters);

  // the welcome card steps aside while a sighting is open
  const showIntro = !loading && !user && !selectedId;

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
          selectedId={selectedId}
          onSelect={selectSighting}
          jumpTo={jumpTo}
          focus={
            selected.data
              ? {
                  id: selected.data.id,
                  location: selected.data.location,
                  zoomIn: selected.data.id === linkedId,
                }
              : null
          }
        />

        {selectedId && isDesktop && <SightingPanel id={selectedId} onClose={closeSighting} />}

        <div className={`absolute top-3 z-10 ${selectedId && isDesktop ? 'right-99' : 'right-3'}`}>
          <NearMeControl value={nearMe} onChange={setNearMe} />
        </div>

        <div className="absolute inset-x-3 top-16 z-10 space-y-2 lg:inset-x-auto lg:top-3 lg:left-1/2 lg:w-96 lg:-translate-x-1/2">
          <ChallengeBanner />
          {showIntro && isDesktop && <GuestIntro />}
        </div>

        {/* on phones the card sits at the bottom, so it doesn't cover the north of the map */}
        {showIntro && !isDesktop && (
          <div className="absolute inset-x-3 bottom-20 z-10">
            <GuestIntro />
          </div>
        )}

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

      {selectedId && !isDesktop && (
        <BottomSheet title="Sighting" open onClose={closeSighting}>
          <SightingPanelContent id={selectedId} />
        </BottomSheet>
      )}
    </div>
  );
}

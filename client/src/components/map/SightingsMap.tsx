import L from 'leaflet';
import { useEffect, useMemo, useRef } from 'react';
import { Circle, CircleMarker, MapContainer, Marker, Popup, useMap } from 'react-leaflet';
import type { NearMe } from '../../lib/queries';
import type { LatLng, MapCluster, Sighting, Viewport } from '../../types';
import { BaseTiles } from './BaseTiles';
import { SightingPopup } from './SightingPopup';
import { StackPopup } from './StackPopup';

type SightingsMapProps = {
  initialCenter: LatLng;
  initialZoom: number;
  clusters: MapCluster[];
  sightings: Sighting[];
  nearMe: NearMe | null;
  onViewportChange: (viewport: Viewport) => void;
  // clicking a pin opens it in the side panel
  selectedId: string | null;
  onSelect: (id: string) => void;
  // moves the map, e.g. to the visitor's location or to a sighting opened from a link
  jumpTo: MapJump | null;
  // the open sighting: the map goes to it once if it is off screen, or always when it came
  // from a shared link (zoomIn), so the visitor sees where it was rather than all of india
  focus: { id: string; location: LatLng & { approximate: boolean }; zoomIn: boolean } | null;
};

export type MapJump = { center: LatLng; zoom: number };

export function SightingsMap({
  initialCenter,
  initialZoom,
  clusters,
  sightings,
  nearMe,
  onViewportChange,
  selectedId,
  onSelect,
  jumpTo,
  focus,
}: SightingsMapProps) {
  return (
    <MapContainer center={initialCenter} zoom={initialZoom} className="size-full">
      <BaseTiles />

      <ViewportWatcher onChange={onViewportChange} />
      <JumpTo target={jumpTo} />
      <FocusOn focus={focus} />

      {nearMe && (
        <>
          <FitCircle nearMe={nearMe} />
          <Circle
            center={nearMe.center}
            radius={nearMe.radiusKm * 1000}
            pathOptions={{ className: 'near-me-area', weight: 2 }}
          />
        </>
      )}

      {clusters.map((cluster) => (
        <ClusterMarker key={`${cluster.lat},${cluster.lng}`} cluster={cluster} />
      ))}

      {stackByPoint(sightings).map((stack) =>
        stack.length === 1 ? (
          <SightingMarker
            key={stack[0]!.id}
            sighting={stack[0]!}
            selected={stack[0]!.id === selectedId}
            onSelect={onSelect}
          />
        ) : (
          <StackMarker key={stack[0]!.id} sightings={stack} onSelect={onSelect} />
        ),
      )}
    </MapContainer>
  );
}

// sightings posted from the exact same spot (or sensitive ones snapped to the same cell)
// would sit on top of each other, so they are grouped into one numbered marker
function stackByPoint(sightings: Sighting[]) {
  const stacks = new Map<string, Sighting[]>();

  for (const sighting of sightings) {
    const key = `${sighting.location.lat.toFixed(6)},${sighting.location.lng.toFixed(6)}`;
    stacks.set(key, [...(stacks.get(key) ?? []), sighting]);
  }

  return [...stacks.values()];
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

// reports the visible area whenever the map stops moving (and once at the start)
function ViewportWatcher({ onChange }: { onChange: (viewport: Viewport) => void }) {
  const map = useMap();

  // the callback changes on every url update, keeping it in a ref stops the listener being re-added each time
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    function report() {
      const bounds = map.getBounds();
      const center = map.getCenter();

      // leaflet can report longitudes past ±180 when zoomed far out, postgis can't take those
      const bbox = [
        clamp(bounds.getWest(), -180, 180),
        clamp(bounds.getSouth(), -90, 90),
        clamp(bounds.getEast(), -180, 180),
        clamp(bounds.getNorth(), -90, 90),
      ]
        .map((n) => n.toFixed(4))
        .join(',');

      onChangeRef.current({
        bbox,
        zoom: map.getZoom(),
        center: { lat: center.lat, lng: center.lng },
      });
    }

    report();
    map.on('moveend', report);

    return () => {
      map.off('moveend', report);
    };
  }, [map]);

  return null;
}

function JumpTo({ target }: { target: MapJump | null }) {
  const map = useMap();

  useEffect(() => {
    if (target) map.setView(target.center, target.zoom);
  }, [map, target]);

  return null;
}

function FocusOn({ focus }: { focus: SightingsMapProps['focus'] }) {
  const map = useMap();
  const id = focus?.id;
  const location = focus?.location;
  const zoomIn = focus?.zoomIn;

  useEffect(() => {
    if (!location) return;

    if (zoomIn) {
      // approximate spots are a ~3 km area, zooming in further would only show the shaded circle
      map.setView(location, location.approximate ? 12 : 14);
    } else if (!map.getBounds().contains(location)) {
      map.setView(location, Math.max(map.getZoom(), 14));
    }
    // only when a different sighting opens, not when its data refreshes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, id]);

  return null;
}

// zooms to show the whole "near me" circle when it is turned on or resized
function FitCircle({ nearMe }: { nearMe: NearMe }) {
  const map = useMap();
  const { lat, lng } = nearMe.center;

  useEffect(() => {
    map.fitBounds(L.latLng(lat, lng).toBounds(nearMe.radiusKm * 2000), { padding: [24, 24] });
  }, [map, lat, lng, nearMe.radiusKm]);

  return null;
}

function ClusterMarker({ cluster }: { cluster: MapCluster }) {
  const map = useMap();

  // bigger bubbles for bigger clusters
  const icon = useMemo(() => {
    const size = cluster.count < 10 ? 32 : cluster.count < 100 ? 40 : 48;
    return L.divIcon({
      html: String(cluster.count),
      className: 'map-cluster',
      iconSize: [size, size],
    });
  }, [cluster.count]);

  return (
    <Marker
      position={cluster}
      icon={icon}
      title={`${cluster.count} sightings, click to zoom in`}
      eventHandlers={{
        click: () => map.fitBounds(cluster.bounds, { padding: [48, 48], maxZoom: 18 }),
      }}
    />
  );
}

type SightingMarkerProps = {
  sighting: Sighting;
  selected?: boolean;
  // without it (like on the challenge page) the pin opens a small popup instead
  onSelect?: (id: string) => void;
};

export function SightingMarker({ sighting, selected = false, onSelect }: SightingMarkerProps) {
  const group = sighting.species?.group ?? 'unknown';
  const approximate = sighting.location.approximate;

  const classes = ['pin', `pin-${group}`];
  if (approximate) classes.push('pin-approx');
  if (selected) classes.push('pin-selected');

  return (
    <CircleMarker
      center={sighting.location}
      radius={approximate ? 11 : selected ? 11 : 8}
      pathOptions={{ className: classes.join(' '), weight: selected ? 4 : 2, fillOpacity: 1 }}
      eventHandlers={onSelect ? { click: () => onSelect(sighting.id) } : undefined}
    >
      {!onSelect && (
        <Popup>
          <SightingPopup sighting={sighting} />
        </Popup>
      )}
    </CircleMarker>
  );
}

type StackMarkerProps = { sightings: Sighting[]; onSelect: (id: string) => void };

function StackMarker({ sightings, onSelect }: StackMarkerProps) {
  const map = useMap();
  const icon = useMemo(
    () =>
      L.divIcon({
        html: String(sightings.length),
        className: 'map-cluster map-stack',
        iconSize: [30, 30],
      }),
    [sightings.length],
  );

  return (
    <Marker
      position={sightings[0]!.location}
      icon={icon}
      title={`${sightings.length} sightings at this spot`}
    >
      <Popup>
        <StackPopup
          sightings={sightings}
          onSelect={(id) => {
            map.closePopup();
            onSelect(id);
          }}
        />
      </Popup>
    </Marker>
  );
}

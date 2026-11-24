import L from 'leaflet';
import { useEffect, useMemo, useRef } from 'react';
import {
  Circle,
  CircleMarker,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet';
import type { NearMe } from '../../lib/queries';
import type { LatLng, MapCluster, Sighting, Viewport } from '../../types';
import { SightingPopup } from './SightingPopup';
import { StackPopup } from './StackPopup';

type SightingsMapProps = {
  initialCenter: LatLng;
  initialZoom: number;
  clusters: MapCluster[];
  sightings: Sighting[];
  nearMe: NearMe | null;
  onViewportChange: (viewport: Viewport) => void;
};

export function SightingsMap({
  initialCenter,
  initialZoom,
  clusters,
  sightings,
  nearMe,
  onViewportChange,
}: SightingsMapProps) {
  return (
    <MapContainer center={initialCenter} zoom={initialZoom} className="size-full">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <ViewportWatcher onChange={onViewportChange} />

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
          <SightingMarker key={stack[0]!.id} sighting={stack[0]!} />
        ) : (
          <StackMarker key={stack[0]!.id} sightings={stack} />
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

export function SightingMarker({ sighting }: { sighting: Sighting }) {
  const group = sighting.species?.group ?? 'unknown';
  const approximate = sighting.location.approximate;

  return (
    <CircleMarker
      center={sighting.location}
      radius={approximate ? 11 : 8}
      pathOptions={{
        className: `pin pin-${group}${approximate ? ' pin-approx' : ''}`,
        weight: 2,
        fillOpacity: 1,
      }}
    >
      <Popup>
        <SightingPopup sighting={sighting} />
      </Popup>
    </CircleMarker>
  );
}

function StackMarker({ sightings }: { sightings: Sighting[] }) {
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
        <StackPopup sightings={sightings} />
      </Popup>
    </Marker>
  );
}

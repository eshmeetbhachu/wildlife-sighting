import { useEffect } from 'react';
import { Circle, CircleMarker, MapContainer, useMap, useMapEvents } from 'react-leaflet';
import type { LatLng } from '../../types';
import { BaseTiles } from '../map/BaseTiles';

// all of india until a spot is picked
const INDIA: LatLng = { lat: 22.5, lng: 79 };

// the marker colour comes from css (.map-pin) so it follows light and dark mode
const pinStyle = { className: 'map-pin', weight: 3, fillOpacity: 1 };

function ClickToPick({ onPick }: { onPick: (point: LatLng) => void }) {
  useMapEvents({
    click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }),
  });
  return null;
}

// moves the map when the pin is set from outside (e.g. "use my location") and is out of view
function FollowPin({ point }: { point: LatLng | null }) {
  const map = useMap();

  useEffect(() => {
    if (point && !map.getBounds().contains(point)) {
      map.setView(point, 15);
    }
  }, [map, point]);

  return null;
}

export function LocationPicker({
  value,
  onChange,
}: {
  value: LatLng | null;
  onChange: (point: LatLng) => void;
}) {
  return (
    <MapContainer
      center={value ?? INDIA}
      zoom={value ? 15 : 5}
      className="h-64 w-full cursor-crosshair rounded-xl border border-line"
    >
      <BaseTiles />
      <ClickToPick onPick={onChange} />
      <FollowPin point={value} />
      {value && <CircleMarker center={value} radius={9} pathOptions={pinStyle} />}
    </MapContainer>
  );
}

// read-only map on the sighting page, a shaded circle instead of a pin when the location is approximate
export function LocationMap({ location }: { location: LatLng & { approximate: boolean } }) {
  return (
    <MapContainer
      center={location}
      zoom={location.approximate ? 12 : 15}
      scrollWheelZoom={false}
      className="h-56 w-full rounded-xl border border-line"
    >
      <BaseTiles />
      {location.approximate ? (
        <Circle
          center={location}
          radius={2000}
          pathOptions={{ className: 'map-area', weight: 1 }}
        />
      ) : (
        <CircleMarker center={location} radius={9} pathOptions={pinStyle} />
      )}
    </MapContainer>
  );
}

import L from 'leaflet';
import { Circle, MapContainer } from 'react-leaflet';
import type { LatLng, Sighting } from '../../types';
import { BaseTiles } from '../map/BaseTiles';
import { SightingMarker } from '../map/SightingsMap';

type ChallengeMapProps = {
  center: LatLng;
  radiusM: number;
  sightings: Sighting[];
};

// the challenge area as a shaded circle, with the sightings that count inside it
export function ChallengeMap({ center, radiusM, sightings }: ChallengeMapProps) {
  const bounds = L.latLng(center.lat, center.lng).toBounds(radiusM * 2);

  return (
    <MapContainer
      bounds={bounds}
      boundsOptions={{ padding: [16, 16] }}
      scrollWheelZoom={false}
      className="h-72 w-full rounded-2xl border border-line"
    >
      <BaseTiles />
      <Circle
        center={center}
        radius={radiusM}
        pathOptions={{ className: 'near-me-area', weight: 2 }}
      />
      {sightings.map((sighting) => (
        <SightingMarker key={sighting.id} sighting={sighting} />
      ))}
    </MapContainer>
  );
}

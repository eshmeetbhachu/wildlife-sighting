import { TileLayer } from 'react-leaflet';

// esri's street map: clean, with english place names across india and its neighbours.
// openstreetmap's own tiles label every country in its local script, which reads as clutter here.
// any new tile host also needs adding to img-src in client/vercel.json
export function BaseTiles() {
  return (
    <TileLayer
      attribution='&copy; <a href="https://www.esri.com">Esri</a>, HERE, Garmin, USGS, <a href="https://www.openstreetmap.org/copyright">OSM</a>'
      url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}"
      maxZoom={19}
    />
  );
}

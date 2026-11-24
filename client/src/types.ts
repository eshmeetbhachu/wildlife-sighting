export type PublicUser = {
  id: string;
  username: string;
  createdAt: string;
};

export type CurrentUser = PublicUser & {
  email: string;
};

export type Session = {
  user: CurrentUser;
  accessToken: string;
};

export type UserStats = {
  sightings: number;
  species: number;
};

export type SpeciesGroup = 'bird' | 'mammal' | 'reptile' | 'amphibian' | 'insect' | 'other';

export type Species = {
  id: number;
  commonName: string;
  scientificName: string;
  group: SpeciesGroup;
};

export type LatLng = { lat: number; lng: number };

export type Sighting = {
  id: string;
  status: 'needs_id' | 'verified';
  note: string | null;
  observedAt: string;
  createdAt: string;
  locationSource: 'exif' | 'manual';
  photo: { url: string; thumbnailUrl: string; width: number; height: number };
  // approximate = rounded to about 3 km because the species is sensitive
  location: LatLng & { approximate: boolean };
  species: Species | null;
  user: { id: string; username: string };
  isOwner: boolean;
  // the model's top guess, only included on the detail page
  modelSuggestion?: SpeciesSuggestion | null;
};

export type SpeciesSuggestion = {
  species: Species;
  // 0 to 1
  confidence: number;
};

export type Page<T> = {
  items: T[];
  nextCursor: string | null;
};

export type NearbySighting = Sighting & { distanceMeters: number };

export type MapCluster = {
  count: number;
  lat: number;
  lng: number;
  // [[south, west], [north, east]], zooming to this shows every sighting in the cluster
  bounds: [[number, number], [number, number]];
};

export type MapView = {
  clusters: MapCluster[];
  sightings: Sighting[];
};

export type Viewport = {
  bbox: string;
  zoom: number;
  center: LatLng;
};

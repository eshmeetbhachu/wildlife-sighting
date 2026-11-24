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
};

export type Page<T> = {
  items: T[];
  nextCursor: string | null;
};

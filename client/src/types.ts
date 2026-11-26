export type PublicUser = {
  id: string;
  username: string;
  createdAt: string;
};

export type CurrentUser = PublicUser & {
  email: string;
  role: 'user' | 'admin';
  // must be true before posting, voting, commenting or reporting
  emailVerified: boolean;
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
  // only sent with a single sighting or species, not in lists
  description?: string;
  wikipediaUrl?: string | null;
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
  // e.g. "a screenshot" when the model thinks the photo shows no animal
  photoFlag: string | null;
  // hidden after reports; only the owner and admins can still open it
  hidden: boolean;
};

export type ReportReason = 'not_wildlife' | 'inappropriate' | 'spam' | 'wrong_location';

export type ReportCount = { reason: ReportReason; count: number };

export type ModerationQueue = {
  sightings: {
    id: string;
    thumbnailUrl: string;
    photoFlag: string | null;
    hidden: boolean;
    createdAt: string;
    user: { username: string };
    speciesName: string | null;
    reports: ReportCount[];
  }[];
  comments: {
    id: string;
    sightingId: string;
    body: string;
    hidden: boolean;
    createdAt: string;
    user: { username: string };
    speciesName: string | null;
    reports: ReportCount[];
  }[];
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

export type Badge = { code: string; earned: boolean };

export type Profile<U = PublicUser> = {
  user: U;
  stats: UserStats;
  badges: Badge[];
};

export type Identification = {
  id: string;
  createdAt: string;
  user: { id: string; username: string };
  species: Species;
  isPoster: boolean;
};

export type Comment = {
  id: string;
  body: string;
  createdAt: string;
  user: { id: string; username: string };
};

export type LifeListEntry = {
  species: Species;
  firstSeenAt: string;
  sightings: number;
  verified: boolean;
};

export type LeaderboardEntry = {
  rank: number;
  user: { id: string; username: string };
  species: number;
  sightings: number;
};

export type Leaderboard = {
  weekStart: string;
  entries: LeaderboardEntry[];
  me: LeaderboardEntry | null;
};

export type ModelStats = {
  verified: number;
  correct: number;
  accuracy: number | null;
};

export type ChallengeSummary = {
  slug: string;
  title: string;
  startsAt: string;
  endsAt: string;
  status: 'upcoming' | 'live' | 'ended';
};

export type ChallengeDetail = {
  challenge: ChallengeSummary & { description: string; center: LatLng; radiusM: number };
  totals: { species: number; sightings: number; people: number };
  leaderboard: { entries: LeaderboardEntry[]; me: LeaderboardEntry | null };
  found: {
    species: Species;
    sightings: number;
    firstAt: string;
    firstBy: { username: string };
  }[];
  sightings: Sighting[];
};

import {
  and,
  count,
  countDistinct,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lt,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/client.js';
import type { LatLng } from '../../db/geography.js';
import { identifications, mlSuggestions, sightings, species, users } from '../../db/schema.js';
import { saveSuggestionsFor } from '../../jobs/suggestions.js';
import { AppError, isUniqueViolation } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { assertGenuineUpload, deletePhoto, photoUrl, thumbnailUrl } from '../../lib/storage.js';
import { isAdmin } from '../users/users.service.js';
import type { Bbox, CreateSightingInput, Filters } from './sightings.schemas.js';

// sensitive species snap to a grid of about 3 km, the same spot always lands on the same cell
const GRID_DEGREES = 0.03;

function snapToGrid(value: number) {
  return Number((Math.round(value / GRID_DEGREES) * GRID_DEGREES).toFixed(4));
}

export function publicLocationFor(location: LatLng, isSensitive: boolean): LatLng {
  return isSensitive ? { lat: snapToGrid(location.lat), lng: snapToGrid(location.lng) } : location;
}

const sightingFields = {
  sighting: sightings,
  species: {
    id: species.id,
    commonName: species.commonName,
    scientificName: species.scientificName,
    group: species.group,
    isSensitive: species.isSensitive,
  },
  user: { id: users.id, username: users.username },
};

export function selectSightings() {
  return db
    .select(sightingFields)
    .from(sightings)
    .innerJoin(users, eq(users.id, sightings.userId))
    .leftJoin(species, eq(species.id, sightings.speciesId));
}

type SightingRow = Awaited<ReturnType<typeof selectSightings>>[number];

// viewerId is the logged in user (if any), the owner always sees the exact location
export function toSightingDto({ sighting, species, user }: SightingRow, viewerId?: string) {
  const isOwner = user.id === viewerId;
  const approximate = Boolean(species?.isSensitive) && !isOwner;
  const location = approximate ? sighting.publicLocation : sighting.location;

  return {
    id: sighting.id,
    status: sighting.status,
    note: sighting.note,
    observedAt: sighting.observedAt,
    createdAt: sighting.createdAt,
    locationSource: sighting.locationSource,
    photo: {
      url: sighting.photoUrl,
      thumbnailUrl: thumbnailUrl(sighting.photoPublicId, sighting.photoUrl),
      width: sighting.photoWidth,
      height: sighting.photoHeight,
    },
    location: { ...location, approximate },
    species: species
      ? {
          id: species.id,
          commonName: species.commonName,
          scientificName: species.scientificName,
          group: species.group,
        }
      : null,
    user,
    isOwner,
    photoFlag: sighting.photoFlag,
    hidden: sighting.hiddenAt !== null,
  };
}

// hidden (reported) sightings are left out of every public list
const notHidden = isNull(sightings.hiddenAt);

function filterConditions({ group, speciesId, status, from, to }: Filters) {
  const conditions: SQL[] = [notHidden];

  if (group.length > 0) {
    const groups = group.filter((g) => g !== 'unknown');
    const matchGroup = groups.length > 0 ? inArray(species.group, groups) : undefined;
    const matchUnknown = group.includes('unknown') ? isNull(sightings.speciesId) : undefined;
    conditions.push(or(matchGroup, matchUnknown)!);
  }

  if (speciesId) conditions.push(eq(sightings.speciesId, speciesId));
  if (status) conditions.push(eq(sightings.status, status));
  if (from) conditions.push(gte(sightings.observedAt, from));
  if (to) conditions.push(lt(sightings.observedAt, to));

  return conditions;
}

// the && operator checks the bounding box and uses the gist index on public_location
function insideBbox([minLng, minLat, maxLng, maxLat]: Bbox) {
  return sql`${sightings.publicLocation} && ST_MakeEnvelope(${minLng}, ${minLat}, ${maxLng}, ${maxLat}, 4326)::geography`;
}

function pointSql({ lat, lng }: LatLng) {
  return sql`ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography`;
}

// the cursor is the (created_at, id) of the last item on the previous page
function encodeCursor({ createdAt, id }: { createdAt: Date; id: string }) {
  return Buffer.from(`${createdAt.toISOString()}|${id}`).toString('base64url');
}

function decodeCursor(cursor: string) {
  const [date = '', id = ''] = Buffer.from(cursor, 'base64url').toString().split('|');
  const createdAt = new Date(date);

  if (Number.isNaN(createdAt.getTime()) || !z.uuid().safeParse(id).success) {
    throw new AppError(400, 'INVALID_CURSOR', 'Invalid page cursor');
  }

  return { createdAt, id };
}

type ListOptions = Partial<Filters> & {
  cursor?: string;
  limit: number;
  bbox?: Bbox;
  userId?: string;
  viewerId?: string;
};

export async function listSightings({
  cursor,
  limit,
  bbox,
  userId,
  viewerId,
  group = [],
  ...filters
}: ListOptions) {
  const conditions = filterConditions({ group, ...filters });

  if (userId) conditions.push(eq(sightings.userId, userId));
  if (bbox) conditions.push(insideBbox(bbox));

  if (cursor) {
    const after = decodeCursor(cursor);
    conditions.push(
      sql`(${sightings.createdAt}, ${sightings.id}) < (${after.createdAt.toISOString()}::timestamptz, ${after.id}::uuid)`,
    );
  }

  // fetch one extra row to know if there is another page
  const rows = await selectSightings()
    .where(and(...conditions))
    .orderBy(desc(sightings.createdAt), desc(sightings.id))
    .limit(limit + 1);

  const page = rows.slice(0, limit);
  const last = page.at(-1);

  return {
    items: page.map((row) => toSightingDto(row, viewerId)),
    nextCursor: rows.length > limit && last ? encodeCursor(last.sighting) : null,
  };
}

type MapOptions = Filters & { bbox: Bbox; zoom: number; viewerId?: string };

// past this zoom, sightings are returned one by one instead of grouped
const MAX_CLUSTER_ZOOM = 17;
const MAX_MAP_POINTS = 500;

// groups sightings in view into grid cells: a cell holding several becomes one numbered cluster,
// a cell holding one sighting is returned as that sighting
export async function getMapView({ bbox, zoom, viewerId, ...filters }: MapOptions) {
  const where = and(insideBbox(bbox), ...filterConditions(filters));

  if (zoom >= MAX_CLUSTER_ZOOM) {
    const rows = await selectSightings().where(where).limit(MAX_MAP_POINTS);
    return { clusters: [], sightings: rows.map((row) => toSightingDto(row, viewerId)) };
  }

  // a 256px map tile spans 360 / 2^zoom degrees, so this makes cells about 64px wide on screen
  const cellSize = 360 / 2 ** zoom / 4;
  const point = sql`${sightings.publicLocation}::geometry`;

  const cells = await db
    .select({
      count: sql<number>`count(*)::int`,
      lat: sql<number>`ST_Y(ST_Centroid(ST_Collect(${point})))`,
      lng: sql<number>`ST_X(ST_Centroid(ST_Collect(${point})))`,
      minLat: sql<number>`ST_YMin(ST_Extent(${point}))`,
      minLng: sql<number>`ST_XMin(ST_Extent(${point}))`,
      maxLat: sql<number>`ST_YMax(ST_Extent(${point}))`,
      maxLng: sql<number>`ST_XMax(ST_Extent(${point}))`,
      firstId: sql<string>`(array_agg(${sightings.id}))[1]`,
    })
    .from(sightings)
    .leftJoin(species, eq(species.id, sightings.speciesId))
    .where(where)
    .groupBy(sql`ST_SnapToGrid(${point}, ${cellSize}::float8)`);

  const singleIds = cells.filter((c) => c.count === 1).map((c) => c.firstId);
  const singles =
    singleIds.length > 0 ? await selectSightings().where(inArray(sightings.id, singleIds)) : [];

  return {
    clusters: cells
      .filter((c) => c.count > 1)
      .map((c) => ({
        count: c.count,
        lat: c.lat,
        lng: c.lng,
        bounds: [
          [c.minLat, c.minLng],
          [c.maxLat, c.maxLng],
        ],
      })),
    sightings: singles.map((row) => toSightingDto(row, viewerId)),
  };
}

type NearbyOptions = Filters & LatLng & { radiusKm: number; viewerId?: string };

// nearest first, within the radius, distance measured on the public location
export async function getNearbySightings({
  lat,
  lng,
  radiusKm,
  viewerId,
  ...filters
}: NearbyOptions) {
  const here = pointSql({ lat, lng });

  const rows = await db
    .select({
      ...sightingFields,
      distance: sql<number>`ST_Distance(${sightings.publicLocation}, ${here})`,
    })
    .from(sightings)
    .innerJoin(users, eq(users.id, sightings.userId))
    .leftJoin(species, eq(species.id, sightings.speciesId))
    .where(
      and(
        sql`ST_DWithin(${sightings.publicLocation}, ${here}, ${radiusKm * 1000})`,
        ...filterConditions(filters),
      ),
    )
    // <-> is the index-assisted nearest-neighbour operator
    .orderBy(sql`${sightings.publicLocation} <-> ${here}`)
    .limit(50);

  return {
    items: rows.map(({ distance, ...row }) => ({
      ...toSightingDto(row, viewerId),
      distanceMeters: Math.round(distance),
    })),
  };
}

export async function getSighting(id: string, viewerId?: string) {
  if (!z.uuid().safeParse(id).success) {
    throw new AppError(404, 'SIGHTING_NOT_FOUND', 'Sighting not found');
  }

  const [row] = await selectSightings().where(eq(sightings.id, id));

  // a hidden sighting can still be opened by its owner and by admins
  const canSee =
    row && (!row.sighting.hiddenAt || row.user.id === viewerId || (await isAdmin(viewerId)));

  if (!row || !canSee) {
    throw new AppError(404, 'SIGHTING_NOT_FOUND', 'Sighting not found');
  }

  // the model's top guess, only shown on the detail page
  const [top] = await db
    .select({
      confidence: mlSuggestions.confidence,
      species: {
        id: species.id,
        commonName: species.commonName,
        scientificName: species.scientificName,
        group: species.group,
      },
    })
    .from(mlSuggestions)
    .innerJoin(species, eq(species.id, mlSuggestions.speciesId))
    .where(and(eq(mlSuggestions.sightingId, id), eq(mlSuggestions.rank, 1)));

  const dto = toSightingDto(row, viewerId);

  // the species description is only sent on the detail view, lists stay small
  const [details] = row.species
    ? await db
        .select({ description: species.description, wikipediaUrl: species.wikipediaUrl })
        .from(species)
        .where(eq(species.id, row.species.id))
    : [];

  return {
    ...dto,
    species: dto.species && {
      ...dto.species,
      description: details?.description ?? '',
      wikipediaUrl: details?.wikipediaUrl ?? null,
    },
    modelSuggestion: top ?? null,
  };
}

export async function createSighting(userId: string, input: CreateSightingInput) {
  const { photo } = input;

  assertGenuineUpload(photo);

  let isSensitive = false;

  if (input.speciesId !== null) {
    const [found] = await db
      .select({ isSensitive: species.isSensitive })
      .from(species)
      .where(eq(species.id, input.speciesId));

    if (!found) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Some fields are invalid', {
        speciesId: ['Unknown species'],
      });
    }

    isSensitive = found.isSensitive;
  }

  let sightingId: string;

  try {
    sightingId = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(sightings)
        .values({
          userId,
          speciesId: input.speciesId,
          photoPublicId: photo.publicId,
          photoUrl: photoUrl(photo.publicId),
          photoWidth: photo.width,
          photoHeight: photo.height,
          location: input.location,
          publicLocation: publicLocationFor(input.location, isSensitive),
          locationSource: input.locationSource,
          observedAt: input.observedAt,
          note: input.note,
        })
        .returning({ id: sightings.id });

      // the species the poster picked is their own vote
      if (input.speciesId !== null) {
        await tx
          .insert(identifications)
          .values({ sightingId: created!.id, userId, speciesId: input.speciesId });
      }

      return created!.id;
    });
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new AppError(409, 'PHOTO_ALREADY_USED', 'This photo has already been posted');
    }
    throw err;
  }

  // the model's guesses are a nice extra, posting must never fail because of them
  await saveSuggestionsFor(sightingId, photo.publicId).catch((err) => {
    logger.error({ err, sightingId }, 'could not save model suggestions');
  });

  return getSighting(sightingId, userId);
}

export async function deleteSighting(id: string, userId: string) {
  const sighting = await getSighting(id, userId);

  if (!sighting.isOwner) {
    throw new AppError(403, 'FORBIDDEN', 'You can only delete your own sightings');
  }

  await removeSighting(id);
}

// deletes the row and its photo; also used by admins. returns false if it didn't exist
export async function removeSighting(id: string) {
  const [deleted] = await db
    .delete(sightings)
    .where(eq(sightings.id, id))
    .returning({ photoPublicId: sightings.photoPublicId });

  if (!deleted) return false;

  // the sighting is already gone, so a failed image delete shouldn't fail the request
  await deletePhoto(deleted.photoPublicId).catch((err) => {
    logger.error({ err, publicId: deleted.photoPublicId }, 'could not delete photo from storage');
  });

  return true;
}

type BadgeCounts = { sightings: number; species: number; verified: number; sensitive: number };

// badges are worked out from the counts every time, so there is nothing to keep in sync
const BADGES: { code: string; earned: (c: BadgeCounts) => boolean }[] = [
  { code: 'first_sighting', earned: (c) => c.sightings >= 1 },
  { code: 'ten_species', earned: (c) => c.species >= 10 },
  { code: 'twenty_five_species', earned: (c) => c.species >= 25 },
  { code: 'first_verified', earned: (c) => c.verified >= 1 },
  { code: 'rare_find', earned: (c) => c.sensitive >= 1 },
];

export async function getUserStats(userId: string) {
  const [counts] = await db
    .select({
      sightings: count(),
      species: countDistinct(sightings.speciesId),
      verified: sql<number>`count(*) filter (where ${sightings.status} = 'verified')::int`,
      sensitive: sql<number>`count(*) filter (where ${species.isSensitive})::int`,
    })
    .from(sightings)
    .leftJoin(species, eq(species.id, sightings.speciesId))
    .where(and(eq(sightings.userId, userId), notHidden));

  const c = counts ?? { sightings: 0, species: 0, verified: 0, sensitive: 0 };

  return {
    stats: { sightings: c.sightings, species: c.species },
    badges: BADGES.map((badge) => ({ code: badge.code, earned: badge.earned(c) })),
  };
}

// every species a user has logged, with when they first saw it
export async function getLifeList(userId: string) {
  return db
    .select({
      species: {
        id: species.id,
        commonName: species.commonName,
        scientificName: species.scientificName,
        group: species.group,
      },
      firstSeenAt: sql<Date>`min(${sightings.observedAt})`,
      sightings: sql<number>`count(*)::int`,
      verified: sql<boolean>`bool_or(${sightings.status} = 'verified')`,
    })
    .from(sightings)
    .innerJoin(species, eq(species.id, sightings.speciesId))
    .where(and(eq(sightings.userId, userId), notHidden))
    .groupBy(species.id)
    .orderBy(species.group, species.commonName);
}

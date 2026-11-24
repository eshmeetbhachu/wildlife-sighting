import { and, count, countDistinct, desc, eq, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { sightings, species, users } from '../../db/schema.js';
import { AppError, isUniqueViolation } from '../../lib/errors.js';
import {
  UPLOAD_FOLDER,
  deletePhoto,
  isGenuineUpload,
  photoUrl,
  thumbnailUrl,
} from '../../lib/storage.js';
import type { CreateSightingInput } from './sightings.schemas.js';

// sensitive species snap to a grid of about 3 km, the same spot always lands on the same cell
const GRID_DEGREES = 0.03;

function snapToGrid(value: number) {
  return Number((Math.round(value / GRID_DEGREES) * GRID_DEGREES).toFixed(4));
}

function selectSightings() {
  return db
    .select({
      sighting: sightings,
      species: {
        id: species.id,
        commonName: species.commonName,
        scientificName: species.scientificName,
        group: species.group,
        isSensitive: species.isSensitive,
      },
      user: { id: users.id, username: users.username },
    })
    .from(sightings)
    .innerJoin(users, eq(users.id, sightings.userId))
    .leftJoin(species, eq(species.id, sightings.speciesId));
}

type SightingRow = Awaited<ReturnType<typeof selectSightings>>[number];

// viewerId is the logged in user (if any), the owner always sees the exact location
function toSightingDto({ sighting, species, user }: SightingRow, viewerId?: string) {
  const isOwner = user.id === viewerId;
  const hideExact = Boolean(species?.isSensitive) && !isOwner;
  const { lat, lng } = sighting.location;

  return {
    id: sighting.id,
    status: sighting.status,
    note: sighting.note,
    observedAt: sighting.observedAt,
    createdAt: sighting.createdAt,
    locationSource: sighting.locationSource,
    photo: {
      url: sighting.photoUrl,
      thumbnailUrl: thumbnailUrl(sighting.photoPublicId),
      width: sighting.photoWidth,
      height: sighting.photoHeight,
    },
    location: hideExact
      ? { lat: snapToGrid(lat), lng: snapToGrid(lng), approximate: true }
      : { lat, lng, approximate: false },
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
  };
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

type ListOptions = {
  cursor?: string;
  limit: number;
  userId?: string;
  viewerId?: string;
};

export async function listSightings({ cursor, limit, userId, viewerId }: ListOptions) {
  const conditions: SQL[] = [];

  if (userId) {
    conditions.push(eq(sightings.userId, userId));
  }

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

export async function getSighting(id: string, viewerId?: string) {
  if (!z.uuid().safeParse(id).success) {
    throw new AppError(404, 'SIGHTING_NOT_FOUND', 'Sighting not found');
  }

  const [row] = await selectSightings().where(eq(sightings.id, id));

  if (!row) {
    throw new AppError(404, 'SIGHTING_NOT_FOUND', 'Sighting not found');
  }

  return toSightingDto(row, viewerId);
}

export async function createSighting(userId: string, input: CreateSightingInput) {
  const { photo } = input;

  if (
    !photo.publicId.startsWith(`${UPLOAD_FOLDER}/`) ||
    !isGenuineUpload(photo.publicId, photo.version, photo.signature)
  ) {
    throw new AppError(400, 'INVALID_UPLOAD', 'The photo upload could not be verified');
  }

  if (input.speciesId !== null) {
    const [found] = await db
      .select({ id: species.id })
      .from(species)
      .where(eq(species.id, input.speciesId));

    if (!found) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Some fields are invalid', {
        speciesId: ['Unknown species'],
      });
    }
  }

  try {
    const [created] = await db
      .insert(sightings)
      .values({
        userId,
        speciesId: input.speciesId,
        photoPublicId: photo.publicId,
        photoUrl: photoUrl(photo.publicId),
        photoWidth: photo.width,
        photoHeight: photo.height,
        location: input.location,
        locationSource: input.locationSource,
        observedAt: input.observedAt,
        note: input.note,
      })
      .returning({ id: sightings.id });

    return getSighting(created!.id, userId);
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new AppError(409, 'PHOTO_ALREADY_USED', 'This photo has already been posted');
    }
    throw err;
  }
}

export async function deleteSighting(id: string, userId: string) {
  const sighting = await getSighting(id, userId);

  if (!sighting.isOwner) {
    throw new AppError(403, 'FORBIDDEN', 'You can only delete your own sightings');
  }

  const [deleted] = await db
    .delete(sightings)
    .where(eq(sightings.id, id))
    .returning({ photoPublicId: sightings.photoPublicId });

  // the sighting is already gone, so a failed image delete shouldn't fail the request
  if (deleted) {
    await deletePhoto(deleted.photoPublicId).catch((err) => {
      console.error('Failed to delete photo from storage', deleted.photoPublicId, err);
    });
  }
}

export async function getUserStats(userId: string) {
  const [stats] = await db
    .select({
      sightings: count(),
      species: countDistinct(sightings.speciesId),
    })
    .from(sightings)
    .where(eq(sightings.userId, userId));

  return stats ?? { sightings: 0, species: 0 };
}

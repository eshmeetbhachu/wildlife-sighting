import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { identifications, sightings, species, users } from '../../db/schema.js';
import { AppError } from '../../lib/errors.js';
import { publicLocationFor } from '../sightings/sightings.service.js';

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

// verified = the leading species has at least 2 votes and at least two thirds of all votes
const MIN_VOTES = 2;
const MIN_SHARE = 2 / 3;

export function isVerified(topVotes: number, totalVotes: number) {
  return topVotes >= MIN_VOTES && topVotes >= totalVotes * MIN_SHARE;
}

// locks the sighting row so two votes arriving together are counted one after the other
async function lockSighting(tx: Transaction, sightingId: string) {
  if (!z.uuid().safeParse(sightingId).success) {
    throw new AppError(404, 'SIGHTING_NOT_FOUND', 'Sighting not found');
  }

  const [sighting] = await tx
    .select({ id: sightings.id, location: sightings.location })
    .from(sightings)
    .where(eq(sightings.id, sightingId))
    .for('update');

  if (!sighting) {
    throw new AppError(404, 'SIGHTING_NOT_FOUND', 'Sighting not found');
  }

  return sighting;
}

// re-counts the votes and updates the sighting's species, status and public location
async function applyVotes(tx: Transaction, sighting: Awaited<ReturnType<typeof lockSighting>>) {
  const tally = await tx
    .select({
      speciesId: identifications.speciesId,
      votes: sql<number>`count(*)::int`,
      isSensitive: species.isSensitive,
    })
    .from(identifications)
    .innerJoin(species, eq(species.id, identifications.speciesId))
    .where(eq(identifications.sightingId, sighting.id))
    .groupBy(identifications.speciesId, species.isSensitive)
    // most votes first, a tie goes to the species that was suggested first
    .orderBy(desc(sql`count(*)`), asc(sql`min(${identifications.createdAt})`));

  const total = tally.reduce((sum, row) => sum + row.votes, 0);
  const top = tally[0];

  await tx
    .update(sightings)
    .set({
      speciesId: top?.speciesId ?? null,
      status: top && isVerified(top.votes, total) ? 'verified' : 'needs_id',
      // the species may have changed to or from a sensitive one
      publicLocation: publicLocationFor(sighting.location, top?.isSensitive ?? false),
    })
    .where(eq(sightings.id, sighting.id));
}

async function assertSpeciesExists(tx: Transaction, speciesId: number) {
  const [found] = await tx
    .select({ id: species.id })
    .from(species)
    .where(eq(species.id, speciesId));

  if (!found) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Some fields are invalid', {
      speciesId: ['Unknown species'],
    });
  }
}

// adds the user's vote, or changes it if they already voted on this sighting
export async function identify(sightingId: string, userId: string, speciesId: number) {
  await db.transaction(async (tx) => {
    const sighting = await lockSighting(tx, sightingId);
    await assertSpeciesExists(tx, speciesId);

    await tx
      .insert(identifications)
      .values({ sightingId, userId, speciesId })
      .onConflictDoUpdate({
        target: [identifications.sightingId, identifications.userId],
        set: { speciesId, createdAt: sql`now()` },
        // voting for the same species again changes nothing
        setWhere: sql`${identifications.speciesId} <> excluded.species_id`,
      });

    await applyVotes(tx, sighting);
  });
}

export async function withdrawIdentification(sightingId: string, userId: string) {
  await db.transaction(async (tx) => {
    const sighting = await lockSighting(tx, sightingId);

    await tx
      .delete(identifications)
      .where(and(eq(identifications.sightingId, sightingId), eq(identifications.userId, userId)));

    await applyVotes(tx, sighting);
  });
}

export async function listIdentifications(sightingId: string) {
  if (!z.uuid().safeParse(sightingId).success) return [];

  const rows = await db
    .select({
      id: identifications.id,
      createdAt: identifications.createdAt,
      user: { id: users.id, username: users.username },
      species: {
        id: species.id,
        commonName: species.commonName,
        scientificName: species.scientificName,
        group: species.group,
      },
      posterId: sightings.userId,
    })
    .from(identifications)
    .innerJoin(users, eq(users.id, identifications.userId))
    .innerJoin(species, eq(species.id, identifications.speciesId))
    .innerJoin(sightings, eq(sightings.id, identifications.sightingId))
    .where(eq(identifications.sightingId, sightingId))
    .orderBy(asc(identifications.createdAt));

  return rows.map(({ posterId, ...row }) => ({ ...row, isPoster: row.user.id === posterId }));
}

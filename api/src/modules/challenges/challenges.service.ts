import { and, asc, desc, eq, gte, isNull, lt, sql } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { challenges, sightings, type Challenge } from '../../db/schema.js';
import { AppError } from '../../lib/errors.js';
import { selectSightings, toSightingDto } from '../sightings/sightings.service.js';

const TOP = 20;
const MAP_POINTS = 300;

export type ChallengeStatus = 'upcoming' | 'live' | 'ended';

function statusOf(challenge: Challenge, now = new Date()): ChallengeStatus {
  if (now < challenge.startsAt) return 'upcoming';
  if (now >= challenge.endsAt) return 'ended';
  return 'live';
}

function toSummary(challenge: Challenge) {
  return {
    slug: challenge.slug,
    title: challenge.title,
    startsAt: challenge.startsAt,
    endsAt: challenge.endsAt,
    status: statusOf(challenge),
  };
}

// a sighting counts when it was seen inside the circle during the event. the exact location is
// used so sensitive species still count, but only totals and names leave this file, never points
function hitsSql(challenge: Challenge) {
  const { lat, lng } = challenge.center;

  return sql`
    SELECT id, user_id, species_id, observed_at
    FROM sightings
    WHERE hidden_at IS NULL
      AND observed_at >= ${challenge.startsAt.toISOString()}::timestamptz
      AND observed_at < ${challenge.endsAt.toISOString()}::timestamptz
      AND ST_DWithin(location, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography, ${challenge.radiusM})
  `;
}

export async function listChallenges() {
  const rows = await db.select().from(challenges).orderBy(desc(challenges.startsAt));
  return rows.map(toSummary);
}

type RankRow = {
  rank: number;
  user_id: string;
  username: string;
  species: number;
  sightings: number;
};
type TotalsRow = { species: number; sightings: number; people: number };
type FoundRow = {
  species_id: number;
  common_name: string;
  scientific_name: string;
  group: string;
  sightings: number;
  first_at: Date;
  first_username: string;
};

export async function getChallenge(slug: string, viewerId?: string) {
  const [challenge] = await db.select().from(challenges).where(eq(challenges.slug, slug));

  if (!challenge) {
    throw new AppError(404, 'CHALLENGE_NOT_FOUND', 'Challenge not found');
  }

  const hits = hitsSql(challenge);

  // same scoring as the weekly board: most distinct species, then most sightings
  const ranked = sql`
    WITH hits AS (${hits}),
    scores AS (
      SELECT user_id, count(DISTINCT species_id)::int AS species, count(*)::int AS sightings
      FROM hits GROUP BY user_id
    )
    SELECT rank() OVER (ORDER BY scores.species DESC, scores.sightings DESC)::int AS rank,
           users.id AS user_id, users.username, scores.species, scores.sightings
    FROM scores JOIN users ON users.id = scores.user_id
  `;

  const [totals, top, me, found, recent] = await Promise.all([
    db.execute<TotalsRow>(sql`
      WITH hits AS (${hits})
      SELECT count(DISTINCT species_id)::int AS species, count(*)::int AS sightings,
             count(DISTINCT user_id)::int AS people
      FROM hits
    `),
    db.execute<RankRow>(sql`SELECT * FROM (${ranked}) r ORDER BY rank, username LIMIT ${TOP}`),
    viewerId
      ? db.execute<RankRow>(sql`SELECT * FROM (${ranked}) r WHERE user_id = ${viewerId}`)
      : null,
    // every species found so far, with who found it first
    db.execute<FoundRow>(sql`
      WITH hits AS (${hits}),
      firsts AS (
        SELECT DISTINCT ON (species_id) species_id, user_id, observed_at
        FROM hits WHERE species_id IS NOT NULL
        ORDER BY species_id, observed_at, id
      ),
      counts AS (SELECT species_id, count(*)::int AS n FROM hits GROUP BY species_id)
      SELECT sp.id AS species_id, sp.common_name, sp.scientific_name, sp.group,
             counts.n AS sightings, firsts.observed_at AS first_at, u.username AS first_username
      FROM firsts
      JOIN species sp ON sp.id = firsts.species_id
      JOIN users u ON u.id = firsts.user_id
      JOIN counts ON counts.species_id = firsts.species_id
      ORDER BY sp.group, sp.common_name
    `),
    // the pins for the challenge map, built the same way as everywhere else so
    // sensitive species still only show their approximate spot
    selectSightings()
      .where(
        and(
          isNull(sightings.hiddenAt),
          gte(sightings.observedAt, challenge.startsAt),
          lt(sightings.observedAt, challenge.endsAt),
          sql`ST_DWithin(${sightings.location}, ST_SetSRID(ST_MakePoint(${challenge.center.lng}, ${challenge.center.lat}), 4326)::geography, ${challenge.radiusM})`,
        ),
      )
      .orderBy(desc(sightings.observedAt), asc(sightings.id))
      .limit(MAP_POINTS),
  ]);

  const toEntry = (row: RankRow) => ({
    rank: row.rank,
    user: { id: row.user_id, username: row.username },
    species: row.species,
    sightings: row.sightings,
  });

  const meRow = me?.rows[0];

  return {
    challenge: {
      ...toSummary(challenge),
      description: challenge.description,
      center: challenge.center,
      radiusM: challenge.radiusM,
    },
    totals: totals.rows[0] ?? { species: 0, sightings: 0, people: 0 },
    leaderboard: { entries: top.rows.map(toEntry), me: meRow ? toEntry(meRow) : null },
    found: found.rows.map((row) => ({
      species: {
        id: row.species_id,
        commonName: row.common_name,
        scientificName: row.scientific_name,
        group: row.group,
      },
      sightings: row.sightings,
      firstAt: row.first_at,
      firstBy: { username: row.first_username },
    })),
    sightings: recent.map((row) => toSightingDto(row, viewerId)),
  };
}

import { sql } from 'drizzle-orm';
import { env } from '../../config/env.js';
import { db } from '../../db/client.js';
import { cached } from '../../lib/cache.js';

const TOP = 20;

type Row = {
  rank: number;
  user_id: string;
  username: string;
  species: number;
  sightings: number;
};

// the week runs monday to sunday in india time
const weekStart = sql`date_trunc('week', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata'`;

// ranks everyone who posted this week: most distinct species first, then most sightings
const ranked = sql`
  WITH scores AS (
    SELECT user_id,
           count(DISTINCT species_id)::int AS species,
           count(*)::int AS sightings
    FROM sightings
    WHERE created_at >= ${weekStart} AND hidden_at IS NULL
    GROUP BY user_id
  )
  SELECT rank() OVER (ORDER BY scores.species DESC, scores.sightings DESC)::int AS rank,
         users.id AS user_id, users.username, scores.species, scores.sightings
  FROM scores
  JOIN users ON users.id = scores.user_id
`;

function toEntry(row: Row) {
  return {
    rank: row.rank,
    user: { id: row.user_id, username: row.username },
    species: row.species,
    sightings: row.sightings,
  };
}

// the top of the board is the same for everyone, so it is worked out at most once a minute.
// tests need to see changes straight away
const CACHE_MS = env.NODE_ENV === 'test' ? 0 : 60_000;

const topOfBoard = cached(CACHE_MS, () =>
  Promise.all([
    db.execute<Row>(sql`SELECT * FROM (${ranked}) r ORDER BY rank, username LIMIT ${TOP}`),
    db.execute<{ start: Date }>(sql`SELECT ${weekStart} AS start`),
  ]),
);

export async function getWeeklyLeaderboard(viewerId?: string) {
  const [top, start] = await topOfBoard();

  // the viewer's own row, so they can see where they stand even outside the top 20
  const me = viewerId
    ? (await db.execute<Row>(sql`SELECT * FROM (${ranked}) r WHERE user_id = ${viewerId}`)).rows[0]
    : undefined;

  return {
    weekStart: start.rows[0]!.start,
    entries: top.rows.map(toEntry),
    me: me ? toEntry(me) : null,
  };
}

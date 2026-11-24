import { parseArgs } from 'node:util';
import { z } from 'zod';
import { db, pool } from '../db/client.js';
import { challenges } from '../db/schema.js';

// usage:
//   pnpm challenge:create --slug pu-bioblitz-2026 --title "PU BioBlitz 2026" \
//     --lat 30.7605 --lng 76.7680 --radius 1200 --start 2026-12-01 --end 2026-12-14 \
//     --description "Spot as many species as you can on campus"
// running it again with the same slug updates that challenge
const { values } = parseArgs({
  options: {
    slug: { type: 'string' },
    title: { type: 'string' },
    description: { type: 'string', default: '' },
    lat: { type: 'string' },
    lng: { type: 'string' },
    radius: { type: 'string' },
    start: { type: 'string' },
    end: { type: 'string' },
  },
});

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'use YYYY-MM-DD');

const parsed = z
  .object({
    slug: z.string().regex(/^[a-z0-9-]{3,60}$/, 'lowercase letters, numbers and dashes'),
    title: z.string().min(3).max(100),
    description: z.string().max(500),
    lat: z.coerce.number().min(-90).max(90),
    lng: z.coerce.number().min(-180).max(180),
    radius: z.coerce.number().int().min(50).max(20_000),
    start: day,
    end: day,
  })
  .safeParse(values);

if (!parsed.success) {
  console.error('Invalid options:', z.flattenError(parsed.error).fieldErrors);
  process.exit(1);
}

const input = parsed.data;

// dates are whole days in india time; the end day is included, so the event stops at midnight after it
const startsAt = new Date(`${input.start}T00:00:00+05:30`);
const endsAt = new Date(new Date(`${input.end}T00:00:00+05:30`).getTime() + 24 * 60 * 60 * 1000);

if (endsAt <= startsAt) {
  console.error('The end date must be on or after the start date');
  process.exit(1);
}

const row = {
  slug: input.slug,
  title: input.title,
  description: input.description,
  center: { lat: input.lat, lng: input.lng },
  radiusM: input.radius,
  startsAt,
  endsAt,
};

await db.insert(challenges).values(row).onConflictDoUpdate({ target: challenges.slug, set: row });

console.log(
  `Saved /challenges/${input.slug} (${startsAt.toISOString()} to ${endsAt.toISOString()})`,
);

await pool.end();

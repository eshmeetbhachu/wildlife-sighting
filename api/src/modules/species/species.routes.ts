import { asc, ilike, or, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { species } from '../../db/schema.js';
import { parse } from '../../lib/validation.js';

export const speciesRouter = Router();

const searchSchema = z.object({
  q: z.string().trim().max(50).default(''),
});

// autocomplete: names starting with the search come first, then names that contain it
speciesRouter.get('/', async (req, res) => {
  const { q } = parse(searchSchema, req.query);

  // escape % and _ so they are matched literally
  const term = q.replace(/[\\%_]/g, '\\$&');

  const results = await db
    .select({
      id: species.id,
      commonName: species.commonName,
      scientificName: species.scientificName,
      group: species.group,
    })
    .from(species)
    .where(
      q
        ? or(ilike(species.commonName, `%${term}%`), ilike(species.scientificName, `%${term}%`))
        : undefined,
    )
    .orderBy(sql`${species.commonName} ILIKE ${`${term}%`} DESC`, asc(species.commonName))
    .limit(10);

  res.json({ species: results });
});

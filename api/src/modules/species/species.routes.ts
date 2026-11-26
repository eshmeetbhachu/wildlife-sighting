import { asc, eq, ilike, or, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { species } from '../../db/schema.js';
import { AppError } from '../../lib/errors.js';
import { parse } from '../../lib/validation.js';

export const speciesRouter = Router();

const speciesFields = {
  id: species.id,
  commonName: species.commonName,
  scientificName: species.scientificName,
  group: species.group,
};

const searchSchema = z.object({
  q: z.string().trim().max(50).default(''),
});

// autocomplete: names starting with the search come first, then names that contain it
speciesRouter.get('/', async (req, res) => {
  const { q } = parse(searchSchema, req.query);

  // escape % and _ so they are matched literally
  const term = q.replace(/[\\%_]/g, '\\$&');

  const results = await db
    .select(speciesFields)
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

// used to show the species name when a filter link only carries the id
speciesRouter.get('/:id', async (req, res) => {
  const { id } = parse(z.object({ id: z.coerce.number().int().positive() }), req.params);
  const [found] = await db
    .select({
      ...speciesFields,
      description: species.description,
      wikipediaUrl: species.wikipediaUrl,
    })
    .from(species)
    .where(eq(species.id, id));

  if (!found) {
    throw new AppError(404, 'SPECIES_NOT_FOUND', 'Species not found');
  }

  res.json({ species: found });
});

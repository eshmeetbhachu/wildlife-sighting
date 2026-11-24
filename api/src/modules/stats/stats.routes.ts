import { and, eq, sql } from 'drizzle-orm';
import { Router } from 'express';
import { db } from '../../db/client.js';
import { mlSuggestions, sightings } from '../../db/schema.js';

export const statsRouter = Router();

// how often the model's top guess matched what the community verified
statsRouter.get('/model', async (_req, res) => {
  const [row] = await db
    .select({
      verified: sql<number>`count(*)::int`,
      correct: sql<number>`count(*) filter (where ${mlSuggestions.speciesId} = ${sightings.speciesId})::int`,
    })
    .from(sightings)
    .innerJoin(
      mlSuggestions,
      and(eq(mlSuggestions.sightingId, sightings.id), eq(mlSuggestions.rank, 1)),
    )
    .where(eq(sightings.status, 'verified'));

  const { verified = 0, correct = 0 } = row ?? {};

  res.json({ verified, correct, accuracy: verified > 0 ? correct / verified : null });
});

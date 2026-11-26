import { sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { species } from '../schema.js';
import { speciesData } from './species-data.js';

// safe to run again: existing species (matched by scientific name) get updated, not duplicated
export async function seedSpecies<T extends Record<string, unknown>>(db: NodePgDatabase<T>) {
  await db
    .insert(species)
    .values(speciesData)
    .onConflictDoUpdate({
      target: species.scientificName,
      set: {
        commonName: sql`excluded.common_name`,
        group: sql`excluded.group`,
        description: sql`excluded.description`,
        wikipediaUrl: sql`excluded.wikipedia_url`,
        isSensitive: sql`excluded.is_sensitive`,
      },
    });

  return speciesData.length;
}

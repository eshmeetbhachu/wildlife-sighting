import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { seedSpecies } from '../src/db/seed/seed-species.js';

// brings the test database up to date and seeds species once before all tests
export default async function setup() {
  const pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL });
  const db = drizzle(pool);

  await migrate(db, { migrationsFolder: './src/db/migrations' });
  await seedSpecies(db);
  await pool.end();
}

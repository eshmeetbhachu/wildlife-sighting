import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';

// brings the test database up to date once before all tests
export default async function setup() {
  const pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL });

  await migrate(drizzle(pool), { migrationsFolder: './src/db/migrations' });
  await pool.end();
}

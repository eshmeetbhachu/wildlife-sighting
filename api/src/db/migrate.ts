import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db, pool } from './client.js';

// runs before the api starts in production; drizzle-kit is a dev tool, this only needs drizzle-orm.
// the sql files stay in src/, so the path works from both src/ and dist/
const migrationsFolder = fileURLToPath(new URL('../../src/db/migrations', import.meta.url));

await migrate(db, { migrationsFolder });
console.log('Migrations are up to date');

await pool.end();

import { db, pool } from '../client.js';
import { seedSpecies } from './seed-species.js';

const count = await seedSpecies(db);
console.log(`Seeded ${count} species`);

await pool.end();

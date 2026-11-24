import { afterAll, beforeEach } from 'vitest';
import { pool } from '../src/db/client.js';

beforeEach(async () => {
  await pool.query('TRUNCATE users, challenges CASCADE');
});

afterAll(async () => {
  // imported here and not at the top, so test files can still vi.mock what it depends on
  const { closeSuggestionQueue } = await import('../src/jobs/suggestions.js');

  await closeSuggestionQueue();
  await pool.end();
});

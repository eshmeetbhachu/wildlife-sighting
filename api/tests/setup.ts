import { afterAll, beforeEach } from 'vitest';
import { pool } from '../src/db/client.js';

beforeEach(async () => {
  await pool.query('TRUNCATE users CASCADE');
});

afterAll(async () => {
  await pool.end();
});

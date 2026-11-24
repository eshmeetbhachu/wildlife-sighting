import { eq } from 'drizzle-orm';
import { db, pool } from '../db/client.js';
import { users } from '../db/schema.js';

// usage: pnpm make-admin <username>   (add --remove to take admin away again)
const [username, flag] = process.argv.slice(2);

if (!username) {
  console.error('Usage: pnpm make-admin <username> [--remove]');
  process.exit(1);
}

const role = flag === '--remove' ? 'user' : 'admin';

const [updated] = await db
  .update(users)
  .set({ role })
  .where(eq(users.username, username.toLowerCase()))
  .returning({ username: users.username });

console.log(updated ? `@${updated.username} is now ${role}` : `No user called @${username}`);

await pool.end();

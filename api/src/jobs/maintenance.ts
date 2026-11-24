import { Queue, Worker } from 'bullmq';
import { lt } from 'drizzle-orm';
import { db } from '../db/client.js';
import { refreshTokens } from '../db/schema.js';
import { QUEUE_PREFIX, createConnection } from './connection.js';

const QUEUE_NAME = 'maintenance';

// only expired tokens are deleted: used-but-unexpired ones must stay, because the
// reuse check in auth needs to recognise a stolen token that shows up again
export async function deleteExpiredRefreshTokens() {
  const deleted = await db
    .delete(refreshTokens)
    .where(lt(refreshTokens.expiresAt, new Date()))
    .returning({ id: refreshTokens.id });

  return { deleted: deleted.length };
}

export async function startMaintenance() {
  const connection = createConnection();
  const queue = new Queue(QUEUE_NAME, { connection, prefix: QUEUE_PREFIX });

  // runs every night at 3am; upsert means restarting the server doesn't add a second schedule
  await queue.upsertJobScheduler('cleanup-refresh-tokens', { pattern: '0 3 * * *' });

  const worker = new Worker(QUEUE_NAME, deleteExpiredRefreshTokens, {
    connection: createConnection(),
    prefix: QUEUE_PREFIX,
  });

  return { queue, worker };
}

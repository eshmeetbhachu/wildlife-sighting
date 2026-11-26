import { lt } from 'drizzle-orm';
import { db } from '../db/client.js';
import { emailTokens, refreshTokens } from '../db/schema.js';
import { logger } from '../lib/logger.js';

const DAY_MS = 24 * 60 * 60 * 1000;

// only expired tokens are deleted: used-but-unexpired ones must stay, because the
// reuse check in auth needs to recognise a stolen token that shows up again
export async function deleteExpiredRefreshTokens() {
  const deleted = await db
    .delete(refreshTokens)
    .where(lt(refreshTokens.expiresAt, new Date()))
    .returning({ id: refreshTokens.id });

  return { deleted: deleted.length };
}

export async function deleteExpiredEmailTokens() {
  const deleted = await db
    .delete(emailTokens)
    .where(lt(emailTokens.expiresAt, new Date()))
    .returning({ id: emailTokens.id });

  return { deleted: deleted.length };
}

// a plain timer instead of a bullmq schedule: a waiting scheduled job makes bullmq poll redis
// every 10 seconds, which would use up the free redis plan. the free api host also sleeps
// when idle, so the cleanup runs on every start as well as once a day
export function startMaintenance() {
  const run = () =>
    Promise.all([deleteExpiredRefreshTokens(), deleteExpiredEmailTokens()])
      .then(([tokens, links]) =>
        logger.info(
          { refreshTokens: tokens.deleted, emailLinks: links.deleted },
          'removed expired tokens',
        ),
      )
      .catch((err) => logger.error({ err }, 'token cleanup failed'));

  void run();
  const timer = setInterval(run, DAY_MS);

  return () => clearInterval(timer);
}

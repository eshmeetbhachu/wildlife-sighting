import { app } from './app.js';
import { env } from './config/env.js';
import { startJobs } from './jobs/index.js';
import { logger } from './lib/logger.js';

const server = app.listen(env.API_PORT, () => {
  logger.info(`API running on port ${env.API_PORT}`);
});

// background jobs run here unless they have their own process (src/worker.ts)
const stopJobs = env.RUN_WORKER ? startJobs() : async () => {};

// let running jobs finish before the process exits (ctrl+c, or a restart in production)
async function shutdown() {
  server.close();
  await stopJobs();
  process.exit(0);
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);

import { startJobs } from './jobs/index.js';
import { logger } from './lib/logger.js';

// the background jobs on their own, for when the api runs with RUN_WORKER=false
// (for example several api processes, but only one worker). start with `pnpm start:worker`
const stopJobs = startJobs();
logger.info('worker running');

async function shutdown() {
  await stopJobs();
  process.exit(0);
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);

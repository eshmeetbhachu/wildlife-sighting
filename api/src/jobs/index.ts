import { logger } from '../lib/logger.js';
import { startMaintenance } from './maintenance.js';
import { closeSuggestionQueue, startSuggestionWorker } from './suggestions.js';

// background work runs inside the api process; each job lives in its own file
// so it can move to a separate process later without changes
export function startJobs() {
  const suggestionWorker = startSuggestionWorker();
  const stopMaintenance = startMaintenance();

  suggestionWorker.on('failed', (job, err) => {
    logger.warn(
      { jobId: job?.id, attempt: job?.attemptsMade, err: err.message },
      'suggestion job failed',
    );
  });

  return async function stopJobs() {
    stopMaintenance();
    await Promise.all([suggestionWorker.close(), closeSuggestionQueue()]);
  };
}

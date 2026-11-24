import { startMaintenance } from './maintenance.js';
import { closeSuggestionQueue, startSuggestionWorker } from './suggestions.js';

// background workers run inside the api process for now; they live in their own files
// so they can move to a separate process later without changes
export async function startJobs() {
  const suggestionWorker = startSuggestionWorker();
  const maintenance = await startMaintenance();

  suggestionWorker.on('failed', (job, err) => {
    console.error(`Suggestion job ${job?.id} failed (attempt ${job?.attemptsMade}):`, err.message);
  });

  return async function stopJobs() {
    await Promise.all([
      suggestionWorker.close(),
      maintenance.worker.close(),
      maintenance.queue.close(),
      closeSuggestionQueue(),
    ]);
  };
}

import { createHash } from 'node:crypto';
import { Queue, Worker, type Job } from 'bullmq';
import { eq, inArray } from 'drizzle-orm';
import { env } from '../config/env.js';
import { db } from '../db/client.js';
import { mlSuggestions, sightings, species } from '../db/schema.js';
import { modelImageUrl } from '../lib/storage.js';
import { QUEUE_PREFIX, createConnection } from './connection.js';
import { predictSpecies, type Prediction } from './ml-client.js';

const QUEUE_NAME = 'species-suggestions';

type SuggestionJob = { publicId: string };

let queue: Queue<SuggestionJob, Prediction> | null = null;

// created on first use, so code that never queues anything never opens a redis connection
function getQueue() {
  queue ??= new Queue<SuggestionJob, Prediction>(QUEUE_NAME, {
    connection: createConnection(),
    prefix: QUEUE_PREFIX,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: env.NODE_ENV === 'test' ? 50 : 1000 },
      // results only need to live while the user fills in the form
      removeOnComplete: { age: 3600 },
      removeOnFail: { age: 3600 },
    },
  });

  return queue;
}

// the same photo always maps to the same job, so asking twice doesn't run the model twice
function jobIdFor(publicId: string) {
  return createHash('sha1').update(publicId).digest('hex');
}

export async function requestSuggestions(publicId: string) {
  const jobId = jobIdFor(publicId);
  const existing = await getQueue().getJob(jobId);

  // a failed job keeps its id, so it has to be removed before trying again
  if (existing && (await existing.isFailed())) {
    await existing.remove();
  }

  await getQueue().add('suggest', { publicId }, { jobId });
  return jobId;
}

export async function getSuggestionStatus(jobId: string) {
  // state first, then the job: read the other way round, a job finishing in between
  // looks completed but still has no result
  const state = await getQueue().getJobState(jobId);

  if (state === 'unknown') return null;
  if (state === 'failed') return { status: 'failed' as const };

  if (state === 'completed') {
    const job = await getQueue().getJob(jobId);
    if (job?.returnvalue) {
      return { status: 'done' as const, ...(await withSpeciesDetails(job.returnvalue)) };
    }
  }

  return { status: 'pending' as const };
}

// turns species ids into full species objects for the client, keeping the model's order
async function withSpeciesDetails(prediction: Prediction) {
  const ids = prediction.suggestions.map((s) => s.speciesId);
  const rows = await db
    .select({
      id: species.id,
      commonName: species.commonName,
      scientificName: species.scientificName,
      group: species.group,
    })
    .from(species)
    .where(inArray(species.id, ids));

  const byId = new Map(rows.map((row) => [row.id, row]));

  return {
    model: prediction.model,
    notWildlife: prediction.notWildlife ?? null,
    suggestions: prediction.suggestions
      .filter((s) => byId.has(s.speciesId))
      .map((s) => ({ species: byId.get(s.speciesId)!, confidence: s.confidence })),
  };
}

// copies the finished suggestions onto a newly posted sighting; if the model wasn't done yet, nothing is saved
export async function saveSuggestionsFor(sightingId: string, publicId: string) {
  const job = await getQueue().getJob(jobIdFor(publicId));
  if (!job || !(await job.isCompleted())) return;

  const { model, suggestions, notWildlife } = job.returnvalue;

  // the photo still gets posted, it just shows up in the admin review queue
  if (notWildlife) {
    await db
      .update(sightings)
      .set({ photoFlag: notWildlife.reason })
      .where(eq(sightings.id, sightingId));
  }

  if (suggestions.length === 0) return;

  await db
    .insert(mlSuggestions)
    .values(
      suggestions.map((s, i) => ({
        sightingId,
        rank: i + 1,
        speciesId: s.speciesId,
        confidence: s.confidence,
        model,
      })),
    )
    .onConflictDoNothing();
}

export async function processSuggestionJob(job: Job<SuggestionJob>) {
  const labels = await db
    .select({
      id: species.id,
      scientificName: species.scientificName,
      commonName: species.commonName,
    })
    .from(species);

  return predictSpecies(modelImageUrl(job.data.publicId), labels, `job-${job.id}`);
}

export function startSuggestionWorker() {
  return new Worker<SuggestionJob, Prediction>(QUEUE_NAME, processSuggestionJob, {
    connection: createConnection(),
    prefix: QUEUE_PREFIX,
    // the model is cpu heavy, two at a time is plenty on a laptop
    concurrency: 2,
    // an idle worker asks redis for work once a minute instead of every 5 seconds (a new job
    // still wakes it straight away), and checks for stuck jobs every 5 minutes. this keeps
    // the free upstash plan's monthly command limit comfortably out of reach
    drainDelay: 60,
    stalledInterval: 5 * 60 * 1000,
  });
}

export async function closeSuggestionQueue() {
  await queue?.close();
  queue = null;
}

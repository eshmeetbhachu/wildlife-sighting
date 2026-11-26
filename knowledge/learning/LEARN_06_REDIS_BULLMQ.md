# Learn 06: Redis and BullMQ (background jobs)

---

## 1. Redis in one page

- **What it is:** an in-memory **key-value data-structure server**. Values can be strings, lists, hashes, sets, sorted sets or streams. It's extremely fast and single-threaded.
- **Commands** (try them in `docker exec -it wildlife-redis redis-cli`):

  | Command                          | Does                                                                |
  | -------------------------------- | ------------------------------------------------------------------- |
  | `PING`                           | Health (used by `/api/health`)                                      |
  | `SET k v EX 60` / `GET k`        | Store and read with an expiry                                       |
  | `LPUSH` / `BRPOPLPUSH` / `LMOVE` | Lists used as queues; `B…` commands **block** until an item arrives |
  | `ZADD` / `ZRANGE`                | Sorted sets (the roadmap's leaderboard idea; not used)              |
  | `HSET` / `HGETALL`               | Hashes (BullMQ stores each job as a hash)                           |
  | `KEYS wildlife:*`                | **Debugging only.** Lists BullMQ's keys                             |
  | `MONITOR`                        | Live stream of every command. Great for seeing how chatty BullMQ is |

- **Persistence:** Redis can snapshot to disk, but treat it as **not your source of truth**. In this project it only holds queue data, which may be lost safely. All real data is in Postgres.
- **Upstash** (production) is serverless Redis billed **per command** (free: 500K/month). Every command counts, including idle polling. That's what drove the tuning below.

## 2. Why a job queue at all?

**The problem:** running BioCLIP on a photo takes from 0.15 s to a few seconds, and the ML service may be asleep, slow or down. Doing it inside the HTTP request would:

- tie the request up
- give no retries
- make posting fail when the ML service is down

**A queue decouples them:**

```
producer (API route) ──add job──► Redis ◄──fetch job── worker (same process here) ──► ML service
                       ◄─jobId─                         stores result/state in Redis
client polls state by jobId
```

You get retries with backoff, idempotency (job ids), result storage with expiry, visibility (job states) and concurrency limits.

## 3. BullMQ concepts and API

| Concept                              | Meaning                                                                                                       | In the repo                                                                   |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| **Queue**                            | Named list of jobs, in Redis under a prefix                                                                   | `new Queue('species-suggestions', { connection, prefix, defaultJobOptions })` |
| **Job**                              | `{ name, data, opts }`, stored as a Redis hash                                                                | `queue.add('suggest', { publicId }, { jobId })`                               |
| **Job id**                           | Unique per queue; adding an existing id is a no-op                                                            | `sha1(publicId)` for idempotency                                              |
| **Worker**                           | Pulls jobs and runs a processor function                                                                      | `new Worker(QUEUE_NAME, processSuggestionJob, opts)`                          |
| **Processor return value**           | Saved as `job.returnvalue`                                                                                    | the `Prediction`                                                              |
| **States**                           | `waiting`, `active`, `completed`, `failed`, `delayed`, `waiting-children`, `prioritized`, or `unknown` (gone) | `queue.getJobState(id)`                                                       |
| **attempts / backoff**               | Retry policy                                                                                                  | `attempts: 3, backoff: { type: 'exponential', delay: 1000 }` (1 s, 2 s, 4 s)  |
| **UnrecoverableError**               | Throw it to fail immediately, with no retries                                                                 | 4xx from the ML service                                                       |
| **removeOnComplete / removeOnFail**  | Auto-cleanup                                                                                                  | `{ age: 3600 }`: keep for 1 hour                                              |
| **concurrency**                      | Parallel jobs per worker                                                                                      | 2                                                                             |
| **Stalled jobs**                     | A worker died mid-job; BullMQ detects and retries it                                                          | `stalledInterval: 300000` (check every 5 min)                                 |
| **drainDelay**                       | Seconds the worker blocks waiting for new jobs when the queue is empty                                        | 60 (the default is 5)                                                         |
| **Job schedulers / repeatable jobs** | Cron-like jobs                                                                                                | **avoided**, because they make the worker poll every ~10 s                    |
| **prefix**                           | Key namespace                                                                                                 | `wildlife` or `wildlife-test`                                                 |
| **Connection**                       | An ioredis instance with `maxRetriesPerRequest: null`                                                         | `createConnection()`                                                          |

### Useful Queue/Job methods

- `queue.add(name, data, opts)`, `queue.getJob(id)`, `queue.getJobState(id)`, `queue.close()`
- `job.isFailed()`, `job.isCompleted()`, `job.remove()`, `job.returnvalue`, `job.attemptsMade`
- `worker.on('failed', (job, err) => ...)`, `worker.close()`: waits for the active jobs to finish

## 4. Walkthrough of `api/src/jobs/suggestions.ts`

1. **A lazy queue:** `queue ??= new Queue(...)`. It isn't created until first use, so tests and scripts that never queue don't connect.
2. **`requestSuggestions(publicId)`:**
   - `jobId = sha1(publicId)`. The same photo gets the same job, so a page refresh or double request won't run the model twice.
   - If the existing job **failed**, remove it first. Otherwise `add` is a no-op and you could never retry.
   - Then add the job and return the jobId.
3. **`processSuggestionJob(job)`:** loads the species labels from Postgres and calls the ML service. A throw means a retry; an UnrecoverableError means it fails now.
4. **`getSuggestionStatus(jobId)`:**
   - Reads the **state first**, then the job. That order fixes race B09.
   - Maps the state to `pending`, `failed` or `done` (with the species expanded from the DB).
5. **`saveSuggestionsFor(sightingId, publicId)`:** on post, if the job is already completed, it copies the result into Postgres (`ml_suggestions`, `photo_flag`). If not, nothing is saved. That's acceptable for a hint.
6. **`startSuggestionWorker()`:** concurrency 2, `drainDelay 60`, `stalledInterval 5 min`.

## 5. The free-tier lesson: counting Redis commands

- **The budget:** Upstash free allows 500K commands a month, which is about **11.5 per minute** on average.
- **What an idle BullMQ worker costs:** it blocks on a Redis command, times out, and repeats. With the default `drainDelay: 5` that's at least ~12 blocking calls a minute, plus marker and stalled checks. That's most of the budget with no jobs at all.
- **A repeatable or scheduled job makes it worse:** while a delayed job is waiting, the worker's block timeout is capped (about 10 s).
- **The fixes:**
  1. `drainDelay: 60`: about 1 blocking call a minute while idle. A new job still wakes the worker immediately, because BullMQ uses a marker key.
  2. `stalledInterval: 5 min`.
  3. The daily token cleanup as a plain `setInterval` instead of a BullMQ scheduler.
  4. Lazy connections.
  5. Render sleeps when idle anyway, and a sleeping process makes no commands.
- **Exercise:** run `redis-cli MONITOR` locally with the API idle and count the commands per minute. Then set `drainDelay: 5` and compare.

## 6. Why the worker is in the API process

- **The reason:** simplicity, and Render's free tier gives one service. The ML work happens in _another_ service (Python), so the Node worker just waits on HTTP and needs almost no CPU.
- **Cost of moving it out:** `jobs/` is self-contained. You'd create a `worker.ts` entry that calls `startJobs()` without `app.listen`.
- **When to split:**
  - several API instances (otherwise each one runs a worker, which is fine, but limits and maintenance would run in duplicate)
  - or CPU-heavy work in Node

## 7. Testing queues

- **Real Redis in tests,** with a separate prefix (`wildlife-test`).
- **Only the network edge is mocked:** `vi.mock('../src/jobs/ml-client.js', () => ({ predictSpecies: vi.fn() }))`.
- **Backoff is 50 ms** in tests so retry tests stay fast.
- **Random ids** (`randomUUID`) stop collisions with completed jobs left from earlier runs (B05).
- **Close the queue and worker in `afterAll`**, or Vitest hangs on open handles.

## 8. Exercises

1. Create a queue and worker that doubles a number. Add 3 jobs and log the results.
2. Make the processor throw twice and then succeed, with `attempts: 3`. Watch `attemptsMade`.
3. Throw an `UnrecoverableError` and confirm there are no retries.
4. Add a job with a fixed `jobId` twice and confirm it only runs once. Then make it fail and re-add it (you must remove it first).
5. Reproduce the race: read `getJob` then `getJobState` while a job completes in between (add a delay). Then fix it by reading the state first.

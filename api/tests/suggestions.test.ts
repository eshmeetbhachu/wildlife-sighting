import { UnrecoverableError, type Worker } from 'bullmq';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { db } from '../src/db/client.js';
import { mlSuggestions, refreshTokens, users } from '../src/db/schema.js';
import { deleteExpiredRefreshTokens } from '../src/jobs/maintenance.js';
import { predictSpecies, type Prediction } from '../src/jobs/ml-client.js';
import { startSuggestionWorker } from '../src/jobs/suggestions.js';
import { fakeUpload, postSighting, signup, speciesId } from './helpers.js';

// the python service isn't running in tests, its client is replaced with a fake
vi.mock('../src/jobs/ml-client.js', () => ({ predictSpecies: vi.fn() }));

let worker: Worker;

beforeAll(() => {
  worker = startSuggestionWorker();
});

afterAll(async () => {
  await worker.close();
});

beforeEach(() => {
  vi.mocked(predictSpecies).mockReset();
});

async function kingfisherPrediction(notWildlife: Prediction['notWildlife'] = null) {
  return {
    model: 'bioclip',
    notWildlife,
    suggestions: [
      { speciesId: await speciesId('Halcyon smyrnensis'), confidence: 0.82 },
      { speciesId: await speciesId('Alcedo atthis'), confidence: 0.09 },
      { speciesId: await speciesId('Ceryle rudis'), confidence: 0.04 },
    ],
  };
}

function requestSuggestions(token: string, photo: ReturnType<typeof fakeUpload>) {
  return request(app)
    .post('/api/suggestions')
    .set('Authorization', `Bearer ${token}`)
    .send({ photo });
}

// polls like the browser does until the job is no longer pending
async function waitForResult(token: string, jobId: string) {
  for (let i = 0; i < 100; i++) {
    const res = await request(app)
      .get(`/api/suggestions/${jobId}`)
      .set('Authorization', `Bearer ${token}`);

    if (res.body.status !== 'pending') return res.body;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  throw new Error('suggestions never finished');
}

describe('species suggestions', () => {
  it('needs a login and a genuine upload', async () => {
    expect((await request(app).post('/api/suggestions').send({})).status).toBe(401);

    const token = await signup('birder');
    const forged = await requestSuggestions(token, { ...fakeUpload(), signature: 'forged' });
    expect(forged.status).toBe(400);
  });

  it('runs the model in the background and returns the top 3', async () => {
    vi.mocked(predictSpecies).mockResolvedValue(await kingfisherPrediction());

    const token = await signup('birder');
    const photo = fakeUpload();

    const queued = await requestSuggestions(token, photo);
    expect(queued.status).toBe(202);

    const result = await waitForResult(token, queued.body.jobId);

    expect(result.status).toBe('done');
    expect(result.suggestions).toHaveLength(3);
    expect(result.suggestions[0]).toMatchObject({
      species: { commonName: 'White-throated Kingfisher' },
      confidence: 0.82,
    });

    // the model gets a resized copy of the photo and every species to choose from
    const [imageUrl, labels] = vi.mocked(predictSpecies).mock.calls[0]!;
    expect(imageUrl).toContain(photo.publicId);
    expect(labels.length).toBeGreaterThan(80);
  });

  it('does not run the model twice for the same photo', async () => {
    vi.mocked(predictSpecies).mockResolvedValue(await kingfisherPrediction());

    const token = await signup('birder');
    const photo = fakeUpload();

    const first = await requestSuggestions(token, photo);
    await waitForResult(token, first.body.jobId);
    const second = await requestSuggestions(token, photo);

    expect(second.body.jobId).toBe(first.body.jobId);
    expect(predictSpecies).toHaveBeenCalledTimes(1);
  });

  it('saves the suggestions with the sighting and shows the top one', async () => {
    vi.mocked(predictSpecies).mockResolvedValue(await kingfisherPrediction());

    const token = await signup('birder');
    const photo = fakeUpload();

    const queued = await requestSuggestions(token, photo);
    await waitForResult(token, queued.body.jobId);

    const created = await postSighting(token, { photo });
    expect(created.body.sighting.modelSuggestion).toMatchObject({
      species: { commonName: 'White-throated Kingfisher' },
      confidence: 0.82,
    });

    const saved = await db
      .select()
      .from(mlSuggestions)
      .where(eq(mlSuggestions.sightingId, created.body.sighting.id));
    expect(saved.map((s) => s.rank).sort()).toEqual([1, 2, 3]);
  });

  it('flags a photo the model thinks shows no wildlife, but still posts it', async () => {
    vi.mocked(predictSpecies).mockResolvedValue(
      await kingfisherPrediction({ reason: 'a screenshot', confidence: 0.97 }),
    );

    const token = await signup('birder');
    const photo = fakeUpload();

    const queued = await requestSuggestions(token, photo);
    const result = await waitForResult(token, queued.body.jobId);
    expect(result.notWildlife).toEqual({ reason: 'a screenshot', confidence: 0.97 });

    const created = await postSighting(token, { photo });
    expect(created.status).toBe(201);
    expect(created.body.sighting.photoFlag).toBe('a screenshot');
  });

  it('reports a failure after retrying, and posting still works', async () => {
    vi.mocked(predictSpecies).mockRejectedValue(new Error('ml service is down'));

    const token = await signup('birder');
    const photo = fakeUpload();

    const queued = await requestSuggestions(token, photo);
    const result = await waitForResult(token, queued.body.jobId);

    expect(result.status).toBe('failed');
    expect(predictSpecies).toHaveBeenCalledTimes(3);

    const created = await postSighting(token, { photo });
    expect(created.status).toBe(201);
    expect(created.body.sighting.modelSuggestion).toBeNull();
  });
});

describe('bad images', () => {
  it('does not retry when the ml service says the image itself is bad', async () => {
    vi.mocked(predictSpecies).mockRejectedValue(new UnrecoverableError('unreadable image'));

    const token = await signup('birder');
    const queued = await requestSuggestions(token, fakeUpload());
    const result = await waitForResult(token, queued.body.jobId);

    expect(result.status).toBe('failed');
    expect(predictSpecies).toHaveBeenCalledTimes(1);
  });
});

describe('refresh token cleanup', () => {
  it('deletes expired tokens but keeps used ones that have not expired', async () => {
    await signup('sleepy');
    const [user] = await db.select().from(users).where(eq(users.username, 'sleepy'));
    const hour = 60 * 60 * 1000;

    await db.insert(refreshTokens).values([
      { userId: user!.id, tokenHash: 'expired', expiresAt: new Date(Date.now() - hour) },
      {
        userId: user!.id,
        tokenHash: 'used-but-valid',
        expiresAt: new Date(Date.now() + hour),
        revokedAt: new Date(),
      },
    ]);

    expect(await deleteExpiredRefreshTokens()).toEqual({ deleted: 1 });

    const left = await db.select().from(refreshTokens).where(eq(refreshTokens.userId, user!.id));
    const hashes = left.map((t) => t.tokenHash);

    // the signup's own session token is untouched too
    expect(hashes).toHaveLength(2);
    expect(hashes).toContain('used-but-valid');
    expect(hashes).not.toContain('expired');
  });
});

import { eq } from 'drizzle-orm';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { db } from '../src/db/client.js';
import { challenges, sightings } from '../src/db/schema.js';
import { CAMPUS, postSighting, signup, speciesId } from './helpers.js';

const DAY = 24 * 60 * 60 * 1000;

// a 1 km circle around the test campus, running from yesterday to tomorrow
async function createChallenge(overrides: Partial<typeof challenges.$inferInsert> = {}) {
  await db.insert(challenges).values({
    slug: 'campus-bioblitz',
    title: 'Campus BioBlitz',
    description: 'Find everything',
    center: CAMPUS,
    radiusM: 1000,
    startsAt: new Date(Date.now() - DAY),
    endsAt: new Date(Date.now() + DAY),
    ...overrides,
  });
}

async function post(token: string, scientificName: string, extra: Record<string, unknown> = {}) {
  return postSighting(token, { speciesId: await speciesId(scientificName), ...extra });
}

// about 5 km north of campus, well outside the circle
const FAR_AWAY = { lat: CAMPUS.lat + 0.045, lng: CAMPUS.lng };

describe('challenges', () => {
  it('counts sightings inside the circle during the event', async () => {
    await createChallenge();
    const amy = await signup('amy');
    const raj = await signup('raj');

    await post(amy, 'Passer domesticus');
    await post(amy, 'Acridotheres tristis');
    await post(amy, 'Acridotheres tristis');
    await post(raj, 'Passer domesticus');

    // outside the circle, and seen before the event started: neither counts
    await post(raj, 'Pavo cristatus', { location: FAR_AWAY });
    await post(raj, 'Psittacula krameri', {
      observedAt: new Date(Date.now() - 3 * DAY).toISOString(),
    });

    const res = await request(app).get('/api/challenges/campus-bioblitz');

    expect(res.status).toBe(200);
    expect(res.body.challenge).toMatchObject({ title: 'Campus BioBlitz', status: 'live' });
    expect(res.body.totals).toEqual({ species: 2, sightings: 4, people: 2 });

    expect(
      res.body.leaderboard.entries.map((e: { user: { username: string } }) => e.user.username),
    ).toEqual(['amy', 'raj']);
    expect(res.body.leaderboard.entries[0]).toMatchObject({ rank: 1, species: 2, sightings: 3 });

    const sparrow = res.body.found.find(
      (f: { species: { scientificName: string } }) =>
        f.species.scientificName === 'Passer domesticus',
    );
    expect(sparrow).toMatchObject({ sightings: 2, firstBy: { username: 'amy' } });

    expect(res.body.sightings).toHaveLength(4);
  });

  it('counts sensitive species but keeps their pins approximate', async () => {
    await createChallenge();
    const amy = await signup('amy');
    await post(amy, 'Athene brama');

    const res = await request(app).get('/api/challenges/campus-bioblitz');

    expect(res.body.totals.species).toBe(1);
    expect(res.body.sightings[0].location.approximate).toBe(true);
    expect(res.body.sightings[0].location.lat).not.toBe(CAMPUS.lat);
  });

  it('leaves out hidden sightings', async () => {
    await createChallenge();
    const amy = await signup('amy');
    const created = await post(amy, 'Passer domesticus');

    await db
      .update(sightings)
      .set({ hiddenAt: new Date() })
      .where(eq(sightings.id, created.body.sighting.id));

    const res = await request(app).get('/api/challenges/campus-bioblitz');
    expect(res.body.totals.sightings).toBe(0);
  });

  it('lists challenges with their status', async () => {
    await createChallenge();
    await createChallenge({
      slug: 'old-one',
      startsAt: new Date(Date.now() - 10 * DAY),
      endsAt: new Date(Date.now() - 5 * DAY),
    });

    const res = await request(app).get('/api/challenges');

    expect(
      res.body.challenges.map((c: { slug: string; status: string }) => [c.slug, c.status]),
    ).toEqual([
      ['campus-bioblitz', 'live'],
      ['old-one', 'ended'],
    ]);
    expect((await request(app).get('/api/challenges/nope')).status).toBe(404);
  });
});

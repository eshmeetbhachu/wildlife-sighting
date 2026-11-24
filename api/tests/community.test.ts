import { eq } from 'drizzle-orm';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { db } from '../src/db/client.js';
import { mlSuggestions, sightings } from '../src/db/schema.js';
import { isVerified } from '../src/modules/community/identifications.service.js';
import { CAMPUS, postSighting, signup, speciesId } from './helpers.js';

const SPARROW = 'Passer domesticus';
const MYNA = 'Acridotheres tristis';
const OWLET = 'Athene brama';

function vote(token: string, sightingId: string, scientificName: string) {
  return speciesId(scientificName).then((id) =>
    request(app)
      .put(`/api/sightings/${sightingId}/identifications`)
      .set('Authorization', `Bearer ${token}`)
      .send({ speciesId: id }),
  );
}

async function postAs(username: string, scientificName: string | null = SPARROW) {
  const token = await signup(username);
  const res = await postSighting(token, {
    speciesId: scientificName ? await speciesId(scientificName) : null,
  });
  return { token, id: res.body.sighting.id as string };
}

describe('verified rule', () => {
  it('needs at least 2 votes and two thirds agreement', () => {
    expect(isVerified(1, 1)).toBe(false);
    expect(isVerified(2, 2)).toBe(true);
    expect(isVerified(2, 3)).toBe(true);
    expect(isVerified(2, 4)).toBe(false);
    expect(isVerified(3, 4)).toBe(true);
  });
});

describe('identifications', () => {
  it("counts the poster's pick as a vote, and one agreement verifies it", async () => {
    const { id } = await postAs('poster');
    const helper = await signup('helper');

    const before = await request(app).get(`/api/sightings/${id}/identifications`);
    expect(before.body.identifications).toHaveLength(1);
    expect(before.body.identifications[0].isPoster).toBe(true);

    const res = await vote(helper, id, SPARROW);

    expect(res.status).toBe(200);
    expect(res.body.sighting.status).toBe('verified');
    expect(res.body.identifications).toHaveLength(2);
  });

  it('lets the community overrule the poster', async () => {
    const { id } = await postAs('poster', SPARROW);

    await vote(await signup('amy'), id, MYNA);
    const res = await vote(await signup('sam'), id, MYNA);

    expect(res.body.sighting.species.commonName).toBe('Common Myna');
    expect(res.body.sighting.status).toBe('verified');
  });

  it('keeps the first species on a tie and stays unverified', async () => {
    const { id } = await postAs('poster', SPARROW);
    const res = await vote(await signup('amy'), id, MYNA);

    expect(res.body.sighting.species.commonName).toBe('House Sparrow');
    expect(res.body.sighting.status).toBe('needs_id');
  });

  it('gives a "not sure" sighting a species from the community', async () => {
    const { id } = await postAs('poster', null);
    const res = await vote(await signup('amy'), id, MYNA);

    expect(res.body.sighting.species.commonName).toBe('Common Myna');
    expect(res.body.sighting.status).toBe('needs_id');
  });

  it('lets people change and withdraw their vote', async () => {
    const { id } = await postAs('poster', SPARROW);
    const amy = await signup('amy');

    await vote(amy, id, SPARROW);
    const changed = await vote(amy, id, MYNA);
    expect(changed.body.identifications).toHaveLength(2);
    expect(changed.body.sighting.status).toBe('needs_id');

    const withdrawn = await request(app)
      .delete(`/api/sightings/${id}/identifications`)
      .set('Authorization', `Bearer ${amy}`);
    expect(withdrawn.body.identifications).toHaveLength(1);
    expect(withdrawn.body.sighting.species.commonName).toBe('House Sparrow');
  });

  it('moves the public location when the species becomes sensitive', async () => {
    const { id } = await postAs('poster', SPARROW);

    await vote(await signup('amy'), id, OWLET);
    await vote(await signup('sam'), id, OWLET);

    const asGuest = await request(app).get(`/api/sightings/${id}`);
    expect(asGuest.body.sighting.species.commonName).toBe('Spotted Owlet');
    expect(asGuest.body.sighting.location.approximate).toBe(true);

    const [row] = await db.select().from(sightings).where(eq(sightings.id, id));
    expect(row!.publicLocation.lat).not.toBe(CAMPUS.lat);
  });

  it('needs a login, a real sighting and a real species', async () => {
    const { id } = await postAs('poster');
    const amy = await signup('amy');

    const guest = await request(app)
      .put(`/api/sightings/${id}/identifications`)
      .send({ speciesId: 1 });
    expect(guest.status).toBe(401);

    const missing = await vote(amy, '00000000-0000-4000-8000-000000000000', SPARROW);
    expect(missing.status).toBe(404);

    const unknownSpecies = await request(app)
      .put(`/api/sightings/${id}/identifications`)
      .set('Authorization', `Bearer ${amy}`)
      .send({ speciesId: 999999 });
    expect(unknownSpecies.status).toBe(400);
  });
});

describe('comments', () => {
  it('adds, lists and deletes comments, only by their author', async () => {
    const { id } = await postAs('poster');
    const amy = await signup('amy');
    const sam = await signup('sam');

    const added = await request(app)
      .post(`/api/sightings/${id}/comments`)
      .set('Authorization', `Bearer ${amy}`)
      .send({ body: '  Great shot!  ' });
    expect(added.status).toBe(201);
    expect(added.body.comment).toMatchObject({ body: 'Great shot!', user: { username: 'amy' } });

    const list = await request(app).get(`/api/sightings/${id}/comments`);
    expect(list.body.comments).toHaveLength(1);

    const url = `/api/sightings/${id}/comments/${added.body.comment.id}`;
    expect((await request(app).delete(url).set('Authorization', `Bearer ${sam}`)).status).toBe(403);
    expect((await request(app).delete(url).set('Authorization', `Bearer ${amy}`)).status).toBe(204);
  });

  it('rejects empty comments', async () => {
    const { id, token } = await postAs('poster');
    const res = await request(app)
      .post(`/api/sightings/${id}/comments`)
      .set('Authorization', `Bearer ${token}`)
      .send({ body: '   ' });

    expect(res.status).toBe(400);
  });
});

describe('life list and badges', () => {
  it('lists each species once with its first sighting, and awards badges', async () => {
    const token = await signup('lister');
    const sparrow = await speciesId(SPARROW);

    await postSighting(token, { speciesId: sparrow, observedAt: '2026-01-10T08:00:00Z' });
    await postSighting(token, { speciesId: sparrow, observedAt: '2026-03-01T08:00:00Z' });
    await postSighting(token, { speciesId: await speciesId(OWLET) });
    await postSighting(token, { speciesId: null });

    const res = await request(app).get('/api/users/lister/life-list');
    const sparrowEntry = res.body.lifeList.find(
      (e: { species: { commonName: string } }) => e.species.commonName === 'House Sparrow',
    );

    expect(res.body.lifeList).toHaveLength(2);
    expect(sparrowEntry.sightings).toBe(2);
    expect(new Date(sparrowEntry.firstSeenAt).toISOString()).toBe('2026-01-10T08:00:00.000Z');

    const profile = await request(app).get('/api/users/lister');
    const earned = profile.body.badges
      .filter((b: { earned: boolean }) => b.earned)
      .map((b: { code: string }) => b.code);
    expect(earned).toEqual(['first_sighting', 'rare_find']);
  });
});

describe('weekly leaderboard', () => {
  it('ranks by distinct species, then sightings, and shows your own rank', async () => {
    const ravi = await signup('ravi');
    const amy = await signup('amy');
    const sparrow = await speciesId(SPARROW);

    await postSighting(ravi, { speciesId: sparrow });
    await postSighting(ravi, { speciesId: await speciesId(MYNA) });
    await postSighting(amy, { speciesId: sparrow });
    await postSighting(amy, { speciesId: sparrow });
    await postSighting(amy, { speciesId: sparrow });

    const res = await request(app).get('/api/leaderboard').set('Authorization', `Bearer ${amy}`);

    expect(res.body.entries.map((e: { user: { username: string } }) => e.user.username)).toEqual([
      'ravi',
      'amy',
    ]);
    expect(res.body.entries[0]).toMatchObject({ rank: 1, species: 2, sightings: 2 });
    expect(res.body.me).toMatchObject({ rank: 2, species: 1, sightings: 3 });
  });
});

describe('model accuracy', () => {
  it('compares the model top guess with verified species', async () => {
    const right = await postAs('poster', SPARROW);
    const wrong = await postAs('other', SPARROW);
    const helper = await signup('helper');
    const sparrow = await speciesId(SPARROW);
    const myna = await speciesId(MYNA);

    await db.insert(mlSuggestions).values([
      { sightingId: right.id, rank: 1, speciesId: sparrow, confidence: 0.9, model: 'test' },
      { sightingId: wrong.id, rank: 1, speciesId: myna, confidence: 0.6, model: 'test' },
    ]);

    await vote(helper, right.id, SPARROW);
    await vote(helper, wrong.id, SPARROW);

    const res = await request(app).get('/api/stats/model');
    expect(res.body).toEqual({ verified: 2, correct: 1, accuracy: 0.5 });
  });
});

describe('needs id filter', () => {
  it('lists only sightings that still need an identification', async () => {
    const verified = await postAs('poster', SPARROW);
    await vote(await signup('helper'), verified.id, SPARROW);
    const open = await postAs('other', null);

    const res = await request(app).get('/api/sightings?status=needs_id');
    expect(res.body.items.map((s: { id: string }) => s.id)).toEqual([open.id]);
  });
});

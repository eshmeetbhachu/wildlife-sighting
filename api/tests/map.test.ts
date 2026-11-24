import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { CAMPUS, postSighting, signup, speciesId } from './helpers.js';

const SUKHNA = { lat: 30.7421, lng: 76.8188 };
const BOTANICAL_GARDEN = { lat: 30.765, lng: 76.735 };
const CITY_BBOX = '76.6,30.6,76.9,30.85';

const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

type Item = { note: string; distanceMeters?: number };
const notes = (items: Item[]) => items.map((s) => s.note).sort();

describe('map clusters', () => {
  it('groups nearby sightings into one cluster and leaves lone ones as sightings', async () => {
    const token = await signup('mapper');

    for (const offset of [0, 0.0004, 0.0008]) {
      await postSighting(token, { location: { lat: SUKHNA.lat + offset, lng: SUKHNA.lng } });
    }
    await postSighting(token, { location: BOTANICAL_GARDEN, note: 'alone' });

    const res = await request(app).get(`/api/map?bbox=${CITY_BBOX}&zoom=12`);

    expect(res.status).toBe(200);
    expect(res.body.clusters).toHaveLength(1);
    expect(res.body.clusters[0].count).toBe(3);
    expect(res.body.clusters[0].bounds).toHaveLength(2);
    expect(res.body.sightings.map((s: Item) => s.note)).toEqual(['alone']);
  });

  it('stops grouping when zoomed all the way in', async () => {
    const token = await signup('mapper');

    await postSighting(token, { location: SUKHNA });
    await postSighting(token, { location: { lat: SUKHNA.lat + 0.0001, lng: SUKHNA.lng } });

    const res = await request(app).get(`/api/map?bbox=${CITY_BBOX}&zoom=18`);

    expect(res.body.clusters).toHaveLength(0);
    expect(res.body.sightings).toHaveLength(2);
  });

  it('only returns what is inside the box', async () => {
    const token = await signup('mapper');

    await postSighting(token, { location: SUKHNA, note: 'inside' });
    await postSighting(token, { location: { lat: 28.61, lng: 77.2 }, note: 'delhi' });

    const res = await request(app).get(`/api/map?bbox=${CITY_BBOX}&zoom=18`);
    expect(res.body.sightings.map((s: Item) => s.note)).toEqual(['inside']);
  });

  it('rejects a missing or broken bbox', async () => {
    expect((await request(app).get('/api/map?zoom=12')).status).toBe(400);
    expect((await request(app).get('/api/map?bbox=1,2,3&zoom=12')).status).toBe(400);
    expect((await request(app).get('/api/map?bbox=77,31,76,30&zoom=12')).status).toBe(400);
  });
});

describe('filters', () => {
  it('filters by group, unknown species, species and date', async () => {
    const token = await signup('filterer');

    await postSighting(token, { speciesId: await speciesId('Passer domesticus'), note: 'sparrow' });
    await postSighting(token, { speciesId: await speciesId('Macaca mulatta'), note: 'macaque' });
    await postSighting(token, { note: 'mystery', observedAt: daysAgo(30) });

    const list = (query: string) =>
      request(app)
        .get(`/api/sightings?${query}`)
        .then((res) => notes(res.body.items));

    expect(await list('group=bird')).toEqual(['sparrow']);
    expect(await list('group=unknown')).toEqual(['mystery']);
    expect(await list('group=bird,unknown')).toEqual(['mystery', 'sparrow']);
    expect(await list(`speciesId=${await speciesId('Macaca mulatta')}`)).toEqual(['macaque']);
    expect(await list(`from=${daysAgo(7)}`)).toEqual(['macaque', 'sparrow']);
    expect(await list(`to=${daysAgo(7)}`)).toEqual(['mystery']);
  });

  it('rejects an unknown group', async () => {
    const res = await request(app).get('/api/sightings?group=dragons');
    expect(res.status).toBe(400);
  });
});

describe('near me', () => {
  it('returns sightings inside the radius, nearest first, with distances', async () => {
    const token = await signup('walker');

    await postSighting(token, {
      location: { lat: CAMPUS.lat + 0.02, lng: CAMPUS.lng },
      note: 'far',
    });
    await postSighting(token, {
      location: { lat: CAMPUS.lat + 0.001, lng: CAMPUS.lng },
      note: 'near',
    });
    await postSighting(token, {
      location: { lat: CAMPUS.lat + 0.2, lng: CAMPUS.lng },
      note: 'too far',
    });

    const res = await request(app).get(
      `/api/sightings/nearby?lat=${CAMPUS.lat}&lng=${CAMPUS.lng}&radiusKm=5`,
    );

    expect(res.status).toBe(200);
    expect(res.body.items.map((s: Item) => s.note)).toEqual(['near', 'far']);
    expect(res.body.items[0].distanceMeters).toBeGreaterThan(100);
    expect(res.body.items[0].distanceMeters).toBeLessThan(120);
  });
});

// the attack this guards against: shrinking the search area until a sensitive sighting drops out
describe('sensitive species cannot be found by searching', () => {
  it('hides a sensitive sighting from tight area and distance searches around its real spot', async () => {
    const token = await signup('owner');

    await postSighting(token, { speciesId: await speciesId('Athene brama'), note: 'owl' });
    await postSighting(token, { speciesId: await speciesId('Passer domesticus'), note: 'sparrow' });

    const tinyBox = `${CAMPUS.lng - 0.005},${CAMPUS.lat - 0.005},${CAMPUS.lng + 0.005},${CAMPUS.lat + 0.005}`;

    const area = await request(app).get(`/api/sightings?bbox=${tinyBox}`);
    expect(notes(area.body.items)).toEqual(['sparrow']);

    const map = await request(app).get(`/api/map?bbox=${tinyBox}&zoom=18`);
    expect(notes(map.body.sightings)).toEqual(['sparrow']);

    const near = await request(app).get(
      `/api/sightings/nearby?lat=${CAMPUS.lat}&lng=${CAMPUS.lng}&radiusKm=0.5`,
    );
    expect(notes(near.body.items)).toEqual(['sparrow']);

    // still findable around its rounded spot, just not the real one
    const wide = await request(app).get(`/api/map?bbox=${CITY_BBOX}&zoom=18`);
    const owl = wide.body.sightings.find((s: Item) => s.note === 'owl');
    expect(owl.location.approximate).toBe(true);
  });
});

describe('species by id', () => {
  it('returns one species or 404', async () => {
    const id = await speciesId('Passer domesticus');

    const found = await request(app).get(`/api/species/${id}`);
    expect(found.body.species.commonName).toBe('House Sparrow');

    expect((await request(app).get('/api/species/999999')).status).toBe(404);
  });
});

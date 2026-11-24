import { v2 as cloudinary } from 'cloudinary';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { db } from '../src/db/client.js';
import { species } from '../src/db/schema.js';
import { deletePhoto } from '../src/lib/storage.js';

// keep the real signing code, but never call cloudinary's delete api from tests
vi.mock('../src/lib/storage.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/lib/storage.js')>()),
  deletePhoto: vi.fn().mockResolvedValue(undefined),
}));

const CAMPUS = { lat: 30.765234, lng: 76.786123 };

let photoCount = 0;

// what cloudinary would send back after a real upload, signed with the test secret
function fakeUpload(folder = 'wildlife/sightings') {
  const publicId = `${folder}/test-photo-${++photoCount}`;
  const version = 1_763_900_000;

  return {
    publicId,
    version,
    signature: cloudinary.utils.api_sign_request(
      { public_id: publicId, version },
      process.env.CLOUDINARY_API_SECRET!,
    ),
    width: 1600,
    height: 1200,
  };
}

async function signup(username: string) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ username, email: `${username}@example.com`, password: 'password123' });

  return res.body.accessToken as string;
}

async function speciesId(scientificName: string) {
  const [found] = await db.select().from(species).where(eq(species.scientificName, scientificName));
  return found!.id;
}

function postSighting(token: string, overrides: Record<string, unknown> = {}) {
  return request(app)
    .post('/api/sightings')
    .set('Authorization', `Bearer ${token}`)
    .send({
      photo: fakeUpload(),
      speciesId: null,
      location: CAMPUS,
      locationSource: 'exif',
      observedAt: new Date().toISOString(),
      note: 'sitting on the wire',
      ...overrides,
    });
}

beforeEach(() => {
  vi.mocked(deletePhoto).mockClear();
});

describe('species search', () => {
  it('finds species by part of the common name', async () => {
    const res = await request(app).get('/api/species?q=kingf');
    const names = res.body.species.map((s: { commonName: string }) => s.commonName);

    expect(names).toContain('White-throated Kingfisher');
    expect(names).toContain('Pied Kingfisher');
  });

  it('finds species by scientific name', async () => {
    const res = await request(app).get('/api/species?q=pavo');
    expect(res.body.species[0].commonName).toBe('Indian Peafowl');
  });

  it('puts names that start with the search first', async () => {
    const res = await request(app).get('/api/species?q=common');
    expect(res.body.species[0].commonName.startsWith('Common')).toBe(true);
  });

  it('treats % as a normal character', async () => {
    const res = await request(app).get('/api/species?q=%25');
    expect(res.body.species).toHaveLength(0);
  });
});

describe('upload signature', () => {
  it('needs a login', async () => {
    expect((await request(app).post('/api/uploads/sign')).status).toBe(401);
  });

  it('signs uploads into the sightings folder', async () => {
    const token = await signup('uploader');
    const res = await request(app)
      .post('/api/uploads/sign')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ folder: 'wildlife/sightings', apiKey: 'test-key' });
    expect(res.body.signature).toEqual(expect.any(String));
  });
});

describe('create sighting', () => {
  it('saves a sighting with a species', async () => {
    const token = await signup('birder');
    const res = await postSighting(token, { speciesId: await speciesId('Halcyon smyrnensis') });

    expect(res.status).toBe(201);
    expect(res.body.sighting).toMatchObject({
      status: 'needs_id',
      note: 'sitting on the wire',
      species: { commonName: 'White-throated Kingfisher' },
      user: { username: 'birder' },
      location: { ...CAMPUS, approximate: false },
      isOwner: true,
    });
    expect(res.body.sighting.photo.url).toContain('wildlife/sightings/test-photo-');
  });

  it('allows "not sure" with no species', async () => {
    const token = await signup('birder');
    const res = await postSighting(token);

    expect(res.status).toBe(201);
    expect(res.body.sighting.species).toBeNull();
  });

  it('needs a login', async () => {
    const res = await request(app).post('/api/sightings').send({});
    expect(res.status).toBe(401);
  });

  it('rejects a photo with a forged signature', async () => {
    const token = await signup('birder');
    const res = await postSighting(token, { photo: { ...fakeUpload(), signature: 'forged' } });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_UPLOAD');
  });

  it('rejects a photo from outside the sightings folder', async () => {
    const token = await signup('birder');
    const res = await postSighting(token, { photo: fakeUpload('somewhere-else') });

    expect(res.status).toBe(400);
  });

  it('rejects the same photo twice', async () => {
    const token = await signup('birder');
    const photo = fakeUpload();

    await postSighting(token, { photo });
    const res = await postSighting(token, { photo });

    expect(res.status).toBe(409);
  });

  it('rejects a date in the future and an unknown species', async () => {
    const token = await signup('birder');
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const future = await postSighting(token, { observedAt: tomorrow });
    expect(future.status).toBe(400);
    expect(future.body.error.fields).toHaveProperty('observedAt');

    const unknown = await postSighting(token, { speciesId: 999999 });
    expect(unknown.status).toBe(400);
    expect(unknown.body.error.fields).toHaveProperty('speciesId');
  });

  it('rejects coordinates out of range', async () => {
    const token = await signup('birder');
    const res = await postSighting(token, { location: { lat: 120, lng: 76 } });

    expect(res.status).toBe(400);
  });
});

describe('list sightings', () => {
  it('pages through sightings newest first', async () => {
    const token = await signup('birder');
    const notes = ['first', 'second', 'third'];

    for (const note of notes) {
      await postSighting(token, { note });
    }

    const page1 = await request(app).get('/api/sightings?limit=2');
    expect(page1.body.items.map((s: { note: string }) => s.note)).toEqual(['third', 'second']);
    expect(page1.body.nextCursor).toEqual(expect.any(String));

    const page2 = await request(app).get(`/api/sightings?limit=2&cursor=${page1.body.nextCursor}`);
    expect(page2.body.items.map((s: { note: string }) => s.note)).toEqual(['first']);
    expect(page2.body.nextCursor).toBeNull();
  });

  it('rejects a broken cursor', async () => {
    const res = await request(app).get('/api/sightings?cursor=garbage');
    expect(res.status).toBe(400);
  });

  it('returns 404 for a sighting that does not exist', async () => {
    expect((await request(app).get('/api/sightings/not-a-uuid')).status).toBe(404);
    expect(
      (await request(app).get('/api/sightings/00000000-0000-4000-8000-000000000000')).status,
    ).toBe(404);
  });
});

describe('sensitive species', () => {
  it('hides the exact location from everyone except the poster', async () => {
    const owner = await signup('owner');
    const other = await signup('other');

    const created = await postSighting(owner, { speciesId: await speciesId('Athene brama') });
    const url = `/api/sightings/${created.body.sighting.id}`;

    const asOwner = await request(app).get(url).set('Authorization', `Bearer ${owner}`);
    expect(asOwner.body.sighting.location).toEqual({ ...CAMPUS, approximate: false });

    const asGuest = await request(app).get(url);
    const asOther = await request(app).get(url).set('Authorization', `Bearer ${other}`);

    for (const res of [asGuest, asOther]) {
      expect(res.body.sighting.location.approximate).toBe(true);
      expect(res.body.sighting.location.lat).not.toBe(CAMPUS.lat);
      expect(Math.abs(res.body.sighting.location.lat - CAMPUS.lat)).toBeLessThan(0.03);
    }

    // the list must hide it too
    const list = await request(app).get('/api/sightings');
    expect(list.body.items[0].location.approximate).toBe(true);
  });

  it('shows exact locations for species that are not sensitive', async () => {
    const owner = await signup('owner');
    const created = await postSighting(owner, { speciesId: await speciesId('Passer domesticus') });

    const res = await request(app).get(`/api/sightings/${created.body.sighting.id}`);
    expect(res.body.sighting.location).toEqual({ ...CAMPUS, approximate: false });
  });
});

describe('delete sighting', () => {
  it('only lets the owner delete, and removes the photo too', async () => {
    const owner = await signup('owner');
    const other = await signup('other');
    const photo = fakeUpload();

    const created = await postSighting(owner, { photo });
    const url = `/api/sightings/${created.body.sighting.id}`;

    const forbidden = await request(app).delete(url).set('Authorization', `Bearer ${other}`);
    expect(forbidden.status).toBe(403);

    const deleted = await request(app).delete(url).set('Authorization', `Bearer ${owner}`);
    expect(deleted.status).toBe(204);
    expect(deletePhoto).toHaveBeenCalledWith(photo.publicId);

    expect((await request(app).get(url)).status).toBe(404);
  });
});

describe('profile sightings', () => {
  it('counts sightings and distinct species', async () => {
    const token = await signup('birder');
    const sparrow = await speciesId('Passer domesticus');

    await postSighting(token, { speciesId: sparrow });
    await postSighting(token, { speciesId: sparrow });
    await postSighting(token);

    const profile = await request(app).get('/api/users/birder');
    expect(profile.body.stats).toEqual({ sightings: 3, species: 1 });

    const list = await request(app).get('/api/users/birder/sightings');
    expect(list.body.items).toHaveLength(3);
  });
});

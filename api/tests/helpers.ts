import { randomUUID } from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { app } from '../src/app.js';
import { db } from '../src/db/client.js';
import type { LatLng } from '../src/db/geography.js';
import { species, users } from '../src/db/schema.js';

export const CAMPUS: LatLng = { lat: 30.765234, lng: 76.786123 };

// what cloudinary would send back after a real upload, signed with the test secret
// (random ids, so queued jobs left over from an earlier test run never match)
export function fakeUpload(folder = 'wildlife/sightings') {
  const publicId = `${folder}/test-${randomUUID()}`;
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

// most tests need an account that can post, so it is verified straight away
export async function signup(username: string, { verified = true } = {}) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ username, email: `${username}@example.com`, password: 'password123' });

  if (verified) {
    await db.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.username, username));
  }

  return res.body.accessToken as string;
}

export async function speciesId(scientificName: string) {
  const [found] = await db.select().from(species).where(eq(species.scientificName, scientificName));
  return found!.id;
}

export function postSighting(token: string, overrides: Record<string, unknown> = {}) {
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

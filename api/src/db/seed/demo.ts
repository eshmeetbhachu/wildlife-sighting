import { randomUUID } from 'node:crypto';
import { eq, like, not } from 'drizzle-orm';
import { env } from '../../config/env.js';
import { hashPassword } from '../../lib/password.js';
import { DEMO_PHOTO_PREFIX } from '../../lib/storage.js';
import { publicLocationFor } from '../../modules/sightings/sightings.service.js';
import { db, pool } from '../client.js';
import { sightings, species, users } from '../schema.js';

// fake sightings for trying out the map locally: `pnpm db:seed:demo` adds them, `--clear` removes them
const DEMO_USERNAME = 'demo_naturalist';
const COUNT = 2000;

const HOTSPOTS = [
  { lat: 30.7421, lng: 76.8188 }, // sukhna lake
  { lat: 30.7461, lng: 76.782 }, // rose garden
  { lat: 30.7525, lng: 76.786 }, // leisure valley
  { lat: 30.729, lng: 76.804 }, // ccet, sector 26
  { lat: 30.765, lng: 76.735 }, // botanical garden
  { lat: 30.7411, lng: 76.7682 }, // sector 17
];

const CITY = { minLat: 30.68, maxLat: 30.79, minLng: 76.7, maxLng: 76.84 };

// a small grey square for when no real photos have been uploaded yet
const PLACEHOLDER_PHOTO =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450"><rect width="100%" height="100%" fill="#cfd8d1"/><text x="50%" y="50%" text-anchor="middle" font-family="sans-serif" font-size="32" fill="#5d6a62">demo photo</text></svg>',
  );

const random = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T>(items: T[]) => items[Math.floor(Math.random() * items.length)]!;

// roughly normal spread (box-muller), so points bunch up around the hotspot
function gaussian(spread: number) {
  return (
    Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random()) * spread
  );
}

function randomLocation() {
  if (Math.random() < 0.2) {
    return { lat: random(CITY.minLat, CITY.maxLat), lng: random(CITY.minLng, CITY.maxLng) };
  }

  const spot = pick(HOTSPOTS);
  return { lat: spot.lat + gaussian(0.008), lng: spot.lng + gaussian(0.008) };
}

async function clear() {
  const deleted = await db
    .delete(users)
    .where(eq(users.username, DEMO_USERNAME))
    .returning({ id: users.id });
  console.log(deleted.length ? 'Removed demo user and all demo sightings' : 'No demo data found');
}

async function seed() {
  await clear();

  const [demoUser] = await db
    .insert(users)
    .values({
      username: DEMO_USERNAME,
      email: 'demo@example.invalid',
      // random password nobody knows, the account is never logged into
      passwordHash: await hashPassword(randomUUID()),
    })
    .returning({ id: users.id });

  const allSpecies = await db.select().from(species);
  const realPhotos = await db
    .select({ url: sightings.photoUrl, width: sightings.photoWidth, height: sightings.photoHeight })
    .from(sightings)
    .where(not(like(sightings.photoPublicId, `${DEMO_PHOTO_PREFIX}%`)))
    .limit(50);

  const rows = Array.from({ length: COUNT }, (_, i) => {
    const speciesRow = Math.random() < 0.15 ? null : pick(allSpecies);
    const photo = realPhotos.length > 0 ? pick(realPhotos) : null;
    const location = randomLocation();
    const observedAt = new Date(Date.now() - random(0, 365) * 24 * 60 * 60 * 1000);

    return {
      userId: demoUser!.id,
      speciesId: speciesRow?.id ?? null,
      photoPublicId: `${DEMO_PHOTO_PREFIX}${i}`,
      photoUrl: photo?.url ?? PLACEHOLDER_PHOTO,
      photoWidth: photo?.width ?? 600,
      photoHeight: photo?.height ?? 450,
      location,
      publicLocation: publicLocationFor(location, speciesRow?.isSensitive ?? false),
      locationSource: 'manual' as const,
      observedAt,
      createdAt: new Date(observedAt.getTime() + random(0, 6) * 60 * 60 * 1000),
      note: null,
    };
  });

  // insert in batches to stay under postgres' parameter limit
  for (let i = 0; i < rows.length; i += 500) {
    await db.insert(sightings).values(rows.slice(i, i + 500));
  }

  console.log(
    `Added ${COUNT} demo sightings (${realPhotos.length ? 'reusing your uploaded photos' : 'with placeholder photos'})`,
  );
}

if (env.NODE_ENV === 'production') {
  console.error('Refusing to add demo data in production');
  process.exit(1);
}

await (process.argv.includes('--clear') ? clear() : seed());
await pool.end();

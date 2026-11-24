import { randomUUID } from 'node:crypto';
import { eq, like, not } from 'drizzle-orm';
import { env } from '../../config/env.js';
import { hashPassword } from '../../lib/password.js';
import { DEMO_PHOTO_PREFIX } from '../../lib/storage.js';
import { publicLocationFor } from '../../modules/sightings/sightings.service.js';
import { db, pool } from '../client.js';
import { sightings, species, users } from '../schema.js';

// fake sightings for trying out the map locally: `pnpm db:seed:demo` adds them, `--clear` removes them,
// `--count 1000` adds more (handy for testing clustering)
const DEMO_USERNAME = 'demo_naturalist';
const DEFAULT_COUNT = 150;

// real parks, lakes and campuses, chandigarh weighted higher since that's where testing happens
const HOTSPOTS = [
  { lat: 30.7421, lng: 76.8188, weight: 3 }, // sukhna lake, chandigarh
  { lat: 30.7525, lng: 76.786, weight: 2 }, // leisure valley, chandigarh
  { lat: 30.7605, lng: 76.768, weight: 2 }, // panjab university
  { lat: 30.765, lng: 76.735, weight: 1 }, // botanical garden, chandigarh
  { lat: 28.567, lng: 77.307, weight: 2 }, // okhla bird sanctuary, delhi
  { lat: 28.53, lng: 77.17, weight: 1 }, // sanjay van, delhi
  { lat: 27.16, lng: 77.52, weight: 2 }, // keoladeo, bharatpur
  { lat: 19.21, lng: 72.91, weight: 1 }, // sanjay gandhi national park, mumbai
  { lat: 12.95, lng: 77.585, weight: 1 }, // lalbagh, bengaluru
  { lat: 13.05, lng: 77.59, weight: 1 }, // hebbal lake, bengaluru
];

// most demo sightings use everyday species, so the map looks like a real city's
const COMMON_SPECIES = [
  'Passer domesticus',
  'Acridotheres tristis',
  'Psittacula krameri',
  'Pycnonotus cafer',
  'Copsychus saularis',
  'Corvus splendens',
  'Columba livia',
  'Spilopelia senegalensis',
  'Halcyon smyrnensis',
  'Ardeola grayii',
  'Bubulcus ibis',
  'Egretta garzetta',
  'Vanellus indicus',
  'Milvus migrans',
  'Dicrurus macrocercus',
  'Eudynamys scolopaceus',
  'Merops orientalis',
  'Psilopogon haemacephalus',
  'Cinnyris asiaticus',
  'Microcarbo niger',
  'Anas poecilorhyncha',
  'Mycteria leucocephala',
  'Pavo cristatus',
  'Athene brama',
  'Funambulus pennantii',
  'Macaca mulatta',
  'Semnopithecus entellus',
  'Calotes versicolor',
  'Hemidactylus flaviviridis',
  'Duttaphrynus melanostictus',
  'Danaus chrysippus',
  'Junonia orithya',
  'Pantala flavescens',
];

const NOTES = [
  'Feeding near the water at dawn',
  'A pair, calling loudly',
  'Perched on the electric wire by the gate',
  'Seen on my morning walk',
  'Quite close to the path, not shy at all',
  'Small group moving through the trees',
];

function readCount() {
  const index = process.argv.indexOf('--count');
  const value = index > -1 ? Number(process.argv[index + 1]) : DEFAULT_COUNT;
  return Number.isInteger(value) && value > 0 && value <= 10_000 ? value : DEFAULT_COUNT;
}

// a small grey square for when no real photos have been uploaded yet
const PLACEHOLDER_PHOTO =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450"><rect width="100%" height="100%" fill="#cfd8d1"/><text x="50%" y="50%" text-anchor="middle" font-family="sans-serif" font-size="32" fill="#5d6a62">demo photo</text></svg>',
  );

const random = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T>(items: T[]) => items[Math.floor(Math.random() * items.length)]!;

function pickWeighted<T extends { weight: number }>(items: T[]) {
  let roll = Math.random() * items.reduce((sum, item) => sum + item.weight, 0);
  for (const item of items) {
    roll -= item.weight;
    if (roll <= 0) return item;
  }
  return items[0]!;
}

// roughly normal spread (box-muller), so points bunch up around the hotspot
function gaussian(spread: number) {
  return (
    Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random()) * spread
  );
}

// within about half a kilometre of a hotspot
function randomLocation() {
  const spot = pickWeighted(HOTSPOTS);
  return { lat: spot.lat + gaussian(0.004), lng: spot.lng + gaussian(0.004) };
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
  const common = allSpecies.filter((s) => COMMON_SPECIES.includes(s.scientificName));
  const count = readCount();
  const realPhotos = await db
    .select({ url: sightings.photoUrl, width: sightings.photoWidth, height: sightings.photoHeight })
    .from(sightings)
    .where(not(like(sightings.photoPublicId, `${DEMO_PHOTO_PREFIX}%`)))
    .limit(50);

  const rows = Array.from({ length: count }, (_, i) => {
    // mostly common species, a few anything-goes, and some the poster wasn't sure about
    const roll = Math.random();
    const speciesRow = roll < 0.12 ? null : roll < 0.9 ? pick(common) : pick(allSpecies);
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
      note: Math.random() < 0.4 ? pick(NOTES) : null,
    };
  });

  // insert in batches to stay under postgres' parameter limit
  for (let i = 0; i < rows.length; i += 500) {
    await db.insert(sightings).values(rows.slice(i, i + 500));
  }

  console.log(
    `Added ${count} demo sightings (${realPhotos.length ? 'reusing your uploaded photos' : 'with placeholder photos'})`,
  );
}

if (env.NODE_ENV === 'production') {
  console.error('Refusing to add demo data in production');
  process.exit(1);
}

await (process.argv.includes('--clear') ? clear() : seed());
await pool.end();

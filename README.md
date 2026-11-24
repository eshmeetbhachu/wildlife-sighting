# Wildlife Sighting Map

Post animal and bird sightings with a photo and location, see them on a shared map, get species suggestions from an ML model, and let the community confirm them.

## Project structure

```
client/   React + TypeScript (Vite) + Tailwind
api/      Node + Express + TypeScript, Drizzle for the database
ml/       Python FastAPI service for species suggestions
```

## Requirements

- Node 22+ and pnpm
- Docker Desktop
- Python 3.13

## Getting started

```bash
# 1. install dependencies
pnpm install

# 2. create your env file, then set JWT_ACCESS_SECRET to a long random string
cp .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"

# 3. start postgres (with postgis) and redis
docker compose up -d

# 4. run database migrations and add the species list
pnpm db:migrate
pnpm db:seed

# 5. start the client and the api
pnpm dev
```

Open http://localhost:5173 to sign up. `GET /api/health` shows whether PostGIS and Redis are reachable.

### Photo uploads (Cloudinary)

Photos go straight from the browser to Cloudinary. Create a free account at cloudinary.com, then copy the **cloud name**, **API key** and **API secret** from the dashboard into `CLOUDINARY_*` in `.env` and restart `pnpm dev`.

### Species list

The species are in [api/src/db/seed/species-data.ts](api/src/db/seed/species-data.ts). Edit the file and run `pnpm db:seed` again. Existing species are updated, not duplicated.

### Demo data for the map

`pnpm db:seed:demo` adds 2,000 fake sightings around Chandigarh (owned by a `demo_naturalist` user) so clustering and filters can be tried locally. They reuse photos you've already uploaded, or a grey placeholder if there are none. `pnpm db:seed:demo --clear` removes them all. It refuses to run in production.

### Exact and public locations

Each sighting stores two points: `location` (exact, only shown to the person who posted it) and `public_location` (snapped to a ~3 km grid for sensitive species, exact for everything else). Every public search (the map, area lists, near me) runs on `public_location`, so tightening a search around a sensitive sighting can't reveal its real spot.

### Writing migrations with PostGIS columns

drizzle-kit wraps the PostGIS type in quotes (`"geography(Point, 4326)"`), which Postgres rejects. After `pnpm db:generate`, remove those quotes in the new `.sql` file before running `pnpm db:migrate`.

### Tests

API tests run against a separate `wildlife_test` database, so your dev data is never touched. Docker creates it the first time the postgres volume is made. If your volume is older than that, create it once:

```bash
docker exec wildlife-postgres psql -U wildlife -c "CREATE DATABASE wildlife_test;"
pnpm test
```

### ML service (species suggestions)

The model is [BioCLIP](https://huggingface.co/imageomics/bioclip). It runs on the CPU, no GPU needed. It compares a photo with the names in the species table and returns the 3 most likely, taking about 0.15 s per photo.

```bash
cd ml
python -m venv .venv
.venv\Scripts\activate        # on mac/linux: source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn app.main:app --port 8000
python -m pytest              # tests use a fake model, so they don't need the download
```

The first start downloads about 600 MB of model weights (a couple of minutes). After that it starts in about 15 seconds. `GET /health` shows `"model_loaded": true` once it's ready.

How a suggestion flows: when a photo finishes uploading, the browser calls `POST /api/suggestions`. The API queues a BullMQ job, and a worker running inside the API process sends the photo URL plus the species list to the ML service. The browser polls `GET /api/suggestions/:jobId` until the top 3 arrive. When the sighting is posted, the suggestions are saved in `ml_suggestions`. If the ML service is down, nothing breaks: the chips just don't show.

The ML service only downloads images from `res.cloudinary.com`, so it can't be used to reach other servers. Change this with `ALLOWED_IMAGE_HOSTS`.

### Background jobs

BullMQ workers start with the API (`pnpm dev`) and use Redis. Alongside the suggestion worker, a nightly job (3am) deletes expired refresh tokens.

### Community identification

Every person has one vote (an identification) per sighting, and the poster's own pick counts as their vote. After each vote the sighting is recalculated in one transaction:

- **Species**: the one with the most votes. A tie goes to whichever was suggested first.
- **Verified**: that species has at least 2 votes and at least two thirds of all votes. So 2 of 2 or 2 of 3 is verified, and 1 of 1 is not.
- **Public location**: recalculated as well, since the species may have become (or stopped being) a sensitive one.

The model's suggestions are stored separately (`ml_suggestions`) and never count as a vote. `GET /api/stats/model` reports how often the model's top guess matched the verified species.

The weekly leaderboard (Monday to Sunday, India time) ranks people by distinct species posted that week, then by number of sightings. Life lists and badges are worked out from existing sightings, so there is nothing extra to keep in sync.

## Useful scripts

| Command             | What it does                                       |
| ------------------- | -------------------------------------------------- |
| `pnpm dev`          | runs the client and the api together               |
| `pnpm lint`         | eslint over the whole repo                         |
| `pnpm typecheck`    | typescript checks for client and api               |
| `pnpm test`         | runs the api tests                                 |
| `pnpm format`       | formats code with prettier                         |
| `pnpm db:generate`  | creates a migration from schema changes            |
| `pnpm db:migrate`   | applies pending migrations                         |
| `pnpm db:seed`      | adds or updates the species list                   |
| `pnpm db:seed:demo` | adds 2,000 fake sightings (`--clear` removes them) |

## Ports

| Service  | Port |
| -------- | ---- |
| client   | 5173 |
| api      | 4000 |
| ml       | 8000 |
| postgres | 5432 |
| redis    | 6379 |

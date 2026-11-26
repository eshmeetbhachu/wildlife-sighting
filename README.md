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

About 1,250 species from across India: 651 birds, 127 mammals, 121 reptiles, 61 amphibians, 256 insects and 37 others (mostly spiders). They live in [api/src/db/seed/species/](api/src/db/seed/species/):

- About 350 common species are written by hand, one file per group, each with a short description shown in the map's side panel and on sighting pages.
- `inaturalist.ts` adds about 900 more: the species with the most research-grade iNaturalist observations in India. They have no description; the website links to their Wikipedia article instead. Species iNaturalist lists as threatened are marked sensitive.

Edit the files and run `pnpm db:seed` again. Existing species are updated, not duplicated. Species marked `isSensitive` (166 of them) only ever show an approximate location to other people.

The ML model can only suggest names from this list. With the earlier list of 349 species, a test on 75 real iNaturalist photos got the first guess right 81% of the time and had the right answer in the top 3 suggestions 91% of the time. A longer list means more look-alikes, so expect these numbers to be lower now.

### Demo data for the map

`pnpm db:seed:demo` adds 150 fake sightings around real nature spots in Chandigarh, Delhi, Bharatpur, Mumbai and Bengaluru (owned by a `demo_naturalist` user), mostly of everyday species. Use `--count 2000` to test clustering with more. They reuse photos you've already uploaded, or a grey placeholder if there are none. `pnpm db:seed:demo --clear` removes them all. It refuses to run in production.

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

`pnpm test` runs both suites: the API tests (Vitest + Supertest, real Postgres and Redis) and the website tests (Vitest + React Testing Library in jsdom: the API client's token refresh, filters, the species picker, the email pages).

**Smoke tests** (`pnpm e2e`) build the website, start the API on port 4100 against the test database, and drive Chromium through the main flows: the map loads, a new member confirms their email, posts a sighting and finds it on the map, and the forgot-password page works. Cloudinary uploads and map tiles are faked inside the test, so nothing real is touched. The first time, install the browser with `pnpm --filter client exec playwright install chromium`. CI runs all of these on every push.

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

Alongside BioCLIP, the service loads a small general-purpose CLIP model (about 600 MB more RAM) that checks whether a photo shows an animal at all. BioCLIP only knows species names, so it can't tell a selfie or a plate of food from a bird. When the check is very sure (90%+) that a photo is a screenshot, food, people, a vehicle and so on, the sighting is still posted but flagged for an admin to look at. In a test on 60 real field photos from iNaturalist, one was flagged by mistake. Set `WILDLIFE_CHECK=off` to skip this model locally.

### Background jobs

A BullMQ worker starts with the API (`pnpm dev`) and uses Redis for species suggestions. Expired refresh tokens are cleaned up by a plain timer, on every start and once a day. It isn't a BullMQ schedule, because a waiting scheduled job makes BullMQ poll Redis every 10 seconds, and that would use up Upstash's free plan.

### Email verification and password reset

New accounts get an email with a link to confirm their address. Until they click it they can browse everything, but can't post, vote, comment or report. Accounts that existed before this was added count as confirmed. The login page has a "Forgot password?" link that emails a reset link (valid 30 minutes, works once). A reset logs the account out everywhere. Links are stored only as hashes, like refresh tokens.

Emails go out through [Brevo](https://www.brevo.com)'s free plan (300 a day). Without `BREVO_API_KEY` (locally and in tests) emails aren't sent: they are written to the API log, and `GET /api/dev/emails?to=<address>` lists them, so you can click the links while developing. That route doesn't exist in production.

### Rate limits and logging

Every `/api` route allows 1,000 requests per 15 minutes per IP. Writes have tighter limits, counted per user when logged in: login 10 / 15 min, sign up 5 / hour, posting a sighting 30 / hour, comments 20 / 10 min, votes 60 / 10 min, reports 20 / hour. Limits are kept in memory, which is fine for a single API process. Request bodies are capped at 20 KB.

Asking for emails (a new verification link or a password reset) is limited to 5 an hour.

Logs are JSON lines in production and readable output locally (`LOG_LEVEL` sets the detail). Every response carries an `X-Request-Id`. Server errors show the first 8 characters of it to the user ("ref 1a2b3c4d"), so a bug report can be matched to a log line. If the website crashes, it shows a reload screen and posts the error to `/api/client-errors`, so crashes end up in the same log.

### Scaling switches

The defaults suit one free server. If traffic grows enough to run more than one API process, three things are ready:

- **Shared rate limits:** set `RATE_LIMIT_STORE=redis` and the strict limits (login, sign-up, posting, comments, votes, reports, emails) are counted in Redis, so every process shares them. The loose 1,000-per-15-minutes limit stays in memory on purpose. Counting every request in Redis would use up Upstash's free 500,000 commands a month.
- **Separate worker:** set `RUN_WORKER=false` on the API processes and run one `pnpm start:worker` (`pnpm dev:worker` locally). It runs the suggestion queue and the daily cleanup. Render's background workers aren't free, so the live site keeps the worker inside the API.
- **Leaderboard cache:** the top of the weekly board is worked out at most once a minute and shared by every visitor. Your own rank is still live. This is always on.

### Moderation

- Anyone logged in can report a sighting or comment. After **3 reports from different people** it is hidden from every list, the map, stats and leaderboards. The owner can still open it and sees a notice.
- Photos the "is this wildlife" check flags are not hidden, only queued for review.
- Admins see everything waiting at `/admin/reports`. **Restore** puts the item back and closes its reports. **Delete** removes it for good.
- Make someone an admin with `pnpm make-admin <username>` (`--remove` takes it away).

### Campus challenges

A challenge is a time-limited event in a circle on the map, for example a two-week BioBlitz on a campus. Any sighting seen inside the circle during the event counts automatically. Scoring is the same as the weekly board: distinct species first, then number of sightings. Counting uses the exact location, so sensitive species still count, but their pins on the challenge map stay approximate. Each challenge has a page at `/challenges/<slug>`, and a banner shows on the map while one is live.

```bash
pnpm challenge:create --slug pu-bioblitz-2026 --title "PU BioBlitz 2026" \
  --lat 30.7605 --lng 76.7680 --radius 1200 --start 2026-12-01 --end 2026-12-14 \
  --description "Spot as many species as you can on campus"
```

Dates are whole days in India time, and the end day is included. Running the command again with the same slug updates that challenge.

### Community identification

Every person has one vote (an identification) per sighting, and the poster's own pick counts as their vote. After each vote the sighting is recalculated in one transaction:

- **Species**: the one with the most votes. A tie goes to whichever was suggested first.
- **Verified**: that species has at least 2 votes and at least two thirds of all votes. So 2 of 2 or 2 of 3 is verified, and 1 of 1 is not.
- **Public location**: recalculated as well, since the species may have become (or stopped being) a sensitive one.

The model's suggestions are stored separately (`ml_suggestions`) and never count as a vote. `GET /api/stats/model` reports how often the model's top guess matched the verified species.

The weekly leaderboard (Monday to Sunday, India time) ranks people by distinct species posted that week, then by number of sightings. Life lists and badges are worked out from existing sightings, so there is nothing extra to keep in sync.

## Deploying (free tiers)

| Part               | Host                     | Free plan notes                                                  |
| ------------------ | ------------------------ | ---------------------------------------------------------------- |
| website            | Vercel                   | also forwards `/api` to Render, so the browser sees one site     |
| api + worker       | Render (web service)     | sleeps after 15 min without traffic, the next visit takes ~1 min |
| postgres + postgis | Neon                     | 1 GB storage, photos aren't stored here so that's plenty         |
| redis              | Upstash                  | 500K commands a month, the worker is tuned to stay well under it |
| ml service         | Hugging Face Space (CPU) | 2 vCPU / 16 GB, sleeps after 48 h without use                    |
| photos             | Cloudinary               | 25 credits a month                                               |

If the ML service is asleep or missing, nothing breaks: suggestion chips and the wildlife check just don't run. Note that new Docker Spaces now need a Hugging Face PRO plan, so the live site currently runs without the ML service (leave `ML_SERVICE_URL` and `ML_API_KEY` empty on Render).

1. **Neon:** create a project in the Singapore region. Copy the **pooled** connection string (ends in `sslmode=require`) for the API, and the **direct** one for backups. From your machine, create the tables and load the species list: `DATABASE_URL="<direct url>" pnpm db:migrate`, then `DATABASE_URL="<direct url>" pnpm db:seed`. After that the API applies new migrations itself on every start.
2. **Upstash:** create a Redis database (Singapore) and copy its `rediss://` URL.
3. **Hugging Face:** create a Space with the **Docker** SDK (blank template, CPU basic). Push the `ml` folder to it (use an access token with write access as the password):
   ```bash
   git remote add hf https://huggingface.co/spaces/<your-name>/wildlife-ml
   git subtree push --prefix ml hf main
   ```
   In the Space settings, add a secret `ML_API_KEY` (any long random string). The first build downloads the models and takes a while. The URL is `https://<your-name>-wildlife-ml.hf.space`.
4. **Render:** New > Blueprint > pick this repo (it reads [render.yaml](render.yaml)). Fill in the values it asks for: the Neon and Upstash URLs, Cloudinary keys, the Space URL and the same `ML_API_KEY`. Leave `CLIENT_URL` for the next step. If the name `wildlife-api` is taken, Render picks another URL. Put that URL in [client/vercel.json](client/vercel.json).
5. **Vercel:** import the repo with **client** as the root directory (framework: Vite). Add an environment variable `VITE_SITE_URL` set to the site address (for example `https://wildlife-map.vercel.app`, with no slash at the end), which the link previews need. Copy the same address into `CLIENT_URL` on Render and redeploy the API. If Render gave the API a different name, also update both Render addresses in `client/vercel.json`.
6. **First admin:** sign up on the live site, then run `DATABASE_URL="<pooled url>" pnpm make-admin <username>` from your machine. Challenges are created the same way.
7. **Backups:** make the GitHub repo private, then add a `DATABASE_URL` secret (Neon's direct URL). [backup.yml](.github/workflows/backup.yml) dumps the database every night and keeps 7 days. Restore with `pg_restore --no-owner -d "<url>" wildlife.dump`.

**Email (Brevo):** sign up at brevo.com (free). Under **Senders, Domains & Dedicated IPs → Senders**, add the address emails should come from (a Gmail works) and confirm it with the code Brevo sends. Under **SMTP & API → API keys**, create a key. On Render set `BREVO_API_KEY` to the key and `EMAIL_FROM` to that sender address. Without a domain of your own, some emails may land in spam, so the site tells people to check their spam folder.

**Keeping it awake (recommended before you share the link):** create a free monitor on [UptimeRobot](https://uptimerobot.com) that opens `https://<your-site>/api/health` every 10 minutes. That stops Render putting the API to sleep, so the first visitor from a shared post doesn't wait a minute. One always-on service fits in Render's 750 free hours a month, and Redis use stays far below Upstash's limit.

### Sharing

The Share button on a sighting shares a `/s/<id>` link. Vercel passes it to the API, which answers with link-preview tags (the photo, the species and who spotted it, never the location) and sends people straight on to the sighting. The site itself uses `client/public/og.png` as its preview image. To check a preview before posting, paste the link into WhatsApp or X's post composer.

The API refuses to start in production if the Cloudinary keys are placeholders, `CLIENT_URL` isn't https, or the email settings are missing. Vercel adds a Content Security Policy that only allows images from Cloudinary and Esri (the map tiles, which have English place names; OpenStreetMap's own tiles label every country in its local script). If you add another image or tile host, add it to `img-src` in `client/vercel.json`.

`TRUST_PROXY=2` tells the API that requests pass through two proxies (Vercel, then Render), so rate limits see the visitor's real IP. Someone calling the Render URL directly could fake that header. At this size, that only lets them dodge the per-IP limits on the direct URL. The per-user limits still apply.

## Useful scripts

| Command                 | What it does                                     |
| ----------------------- | ------------------------------------------------ |
| `pnpm dev`              | runs the client and the api together             |
| `pnpm lint`             | eslint over the whole repo                       |
| `pnpm typecheck`        | typescript checks for client and api             |
| `pnpm test`             | runs the api tests                               |
| `pnpm format`           | formats code with prettier                       |
| `pnpm db:generate`      | creates a migration from schema changes          |
| `pnpm db:migrate`       | applies pending migrations                       |
| `pnpm db:seed`          | adds or updates the species list                 |
| `pnpm db:seed:demo`     | adds 150 fake sightings (`--clear` removes them) |
| `pnpm make-admin`       | gives a user the admin role                      |
| `pnpm challenge:create` | creates or updates a campus challenge            |

## Ports

| Service  | Port |
| -------- | ---- |
| client   | 5173 |
| api      | 4000 |
| ml       | 8000 |
| postgres | 5432 |
| redis    | 6379 |

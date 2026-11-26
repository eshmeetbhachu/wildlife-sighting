# Architecture

How the Wildlife Sighting Map fits together, as built at commit `7ac85d4`. Status marks: ✅ verified · 🟡 implemented, not verified · 🟠 partial · 📋 planned · ❌ abandoned.

---

## 1. One-paragraph summary

The project has three parts:

- a **React single-page app** (`client/`)
- an **Express API** written in TypeScript (`api/`), which also runs a **BullMQ background worker**
- a **Python FastAPI service** (`ml/`) that suggests species from photos

**Postgres with PostGIS** stores everything, and every location is a `geography(Point, 4326)`. **Redis** only holds the job queue. **Photos never pass through the API.** The browser uploads them straight to **Cloudinary** with a signature from the API. When the sighting is posted, the API checks Cloudinary's response signature. The browser always talks to _one origin_ (`/api/...`):

- in development, the Vite dev server forwards those calls to Express
- in production, Vercel rewrites them to Render

Because of this, the refresh-token cookie can be `SameSite=Strict` and CORS never comes into play.

---

## 2. System diagrams

### 2.1 Development (your laptop)

```
                 http://localhost:5173
Browser ─────────────────────────────────► Vite dev server (client/)
   │                                         │  proxy: /api/*  → http://localhost:4000
   │                                         │  proxy: /s/*    → http://localhost:4000
   │                                         ▼
   │                                    Express API (api/, tsx watch, :4000)
   │                                    ├─ BullMQ worker (same process)
   │                                    ├─► Postgres 16 + PostGIS 3.4  (docker, :5432)
   │                                    │     databases: wildlife (dev), wildlife_test (tests)
   │                                    ├─► Redis 7 (docker, :6379)
   │                                    ├─► Cloudinary API (sign, destroy)
   │                                    └─► ML service (uvicorn, :8000) ──► downloads photo from res.cloudinary.com
   ├──────► api.cloudinary.com (direct upload)
   ├──────► res.cloudinary.com (images)
   └──────► server.arcgisonline.com (map tiles)
```

### 2.2 Production (free tiers)

```
Browser ──► Vercel  https://wildlife-sighting.vercel.app
              static files from `client/dist`
              rewrites:  /api/:path*  → https://wildlife-api-2bjq.onrender.com/api/:path*
                         /s/:id       → https://wildlife-api-2bjq.onrender.com/s/:id
                         everything else (not /assets/) → /index.html   (SPA fallback)
              headers: CSP, nosniff, referrer policy, permissions policy, immutable cache on /assets
                 │
                 ▼
          Render free web service "wildlife-api" (Singapore, Node 22, port 10000)
             build:  corepack enable && pnpm install --frozen-lockfile --prod=false && pnpm --filter api build
             start:  node dist/db/migrate.js && node dist/index.js
             health: /api/health
             ├──► Neon Postgres 17 + PostGIS 3.6 (Singapore), pooled connection string
             ├──► Upstash Redis (Singapore), rediss:// TLS URL
             ├──► Cloudinary
             └──► ML service: NOT DEPLOYED (Hugging Face Docker Spaces need PRO)
GitHub Actions
   ├─ ci.yml: lint, format check, typecheck, API tests (with postgis + redis services), ML ruff + pytest
   └─ backup.yml: nightly pg_dump of Neon (direct URL secret) as a 7-day artifact   🟡 never confirmed running
```

**Why a request goes through Vercel's rewrite instead of the browser calling Render directly:**

- **Same origin:** `wildlife-sighting.vercel.app/api/...` is same-origin, so the httpOnly refresh cookie (path `/api/auth`, SameSite=Strict) is sent, and there is no CORS preflight.
- **Simpler security:** the CSP `connect-src 'self'` stays strict.
- **The cost:** `TRUST_PROXY=2`. There are two proxy hops (Vercel, then Render's own load balancer) before Express, so `trust proxy` must skip both for `req.ip` to be the real visitor. Rate limits depend on that.

---

## 3. Folder structure

```
WILDLIFE_SIGHTING/
├── package.json             root scripts (dev, lint, format, typecheck, test, db:*, make-admin, challenge:create)
├── pnpm-workspace.yaml      workspaces: client, api. allowBuilds: esbuild yes, msgpackr-extract no
├── pnpm-lock.yaml
├── tsconfig.base.json       shared strict compiler options
├── eslint.config.js         flat config: typescript-eslint, react-hooks, react-refresh, prettier
├── .prettierrc              singleQuote, trailingComma all, printWidth 100, semi
├── .prettierignore
├── .gitattributes           * text=auto eol=lf   (stops Windows CRLF breaking format checks)
├── .gitignore               node_modules, dist, .env, .venv, caches…
├── .env.example             every env var with safe defaults (the real .env is git-ignored)
├── docker-compose.yml       postgis/postgis:16-3.4 + redis:7-alpine, healthchecks, named volumes
├── docker/postgres/init/01-create-test-db.sql   CREATE DATABASE wildlife_test (runs on first volume init)
├── render.yaml              Render blueprint for the API
├── README.md                setup, features, deploy guide, scripts, ports
├── .github/workflows/
│   ├── ci.yml               web job + ml job
│   └── backup.yml           nightly pg_dump
├── api/
│   ├── package.json         scripts: dev, build, start, typecheck, db:generate, db:migrate, test, db:seed, db:seed:demo, make-admin, challenge:create
│   ├── tsconfig.json        NodeNext modules, noEmit (typecheck incl. tests)
│   ├── tsconfig.build.json  emits src/ → dist/
│   ├── drizzle.config.ts    drizzle-kit: schema path, migrations folder, DATABASE_URL
│   ├── vitest.config.ts     test env (test DB, fake Cloudinary), globalSetup, setupFiles, no file parallelism
│   ├── src/
│   │   ├── index.ts         starts HTTP server + jobs, graceful shutdown
│   │   ├── app.ts           builds the Express app (middleware order, routers)
│   │   ├── redis.ts         lazy ioredis client (health check only)
│   │   ├── config/env.ts    loads root .env, validates env with Zod, production checks
│   │   ├── db/
│   │   │   ├── client.ts    pg Pool + drizzle instance
│   │   │   ├── schema.ts    all tables, enums, indexes
│   │   │   ├── geography.ts custom Drizzle type for PostGIS points (EWKB decoding)
│   │   │   ├── migrate.ts   runtime migrator used in production start
│   │   │   ├── migrations/  0000–0008 .sql + meta/ snapshots + _journal.json
│   │   │   └── seed/        index.ts, seed-species.ts, species-data.ts, species/*.ts (349), demo.ts
│   │   ├── lib/             errors, logger, password, tokens, storage (cloudinary), validation
│   │   ├── middleware/      require-auth, optional-auth, require-admin, rate-limit, error-handler
│   │   ├── modules/         feature folders: auth, users, species, uploads, sightings, community,
│   │   │                    suggestions, leaderboard, stats, moderation, challenges
│   │   ├── jobs/            connection, suggestions (queue+worker), ml-client, maintenance, index
│   │   ├── routes/          health, client-errors, share (/s/:id)
│   │   ├── scripts/         make-admin, create-challenge
│   │   └── types/express.d.ts  adds req.userId
│   └── tests/               9 *.test.ts files + setup.ts, global-setup.ts, helpers.ts
├── client/
│   ├── package.json         scripts: dev, build (tsc + vite build), preview, typecheck
│   ├── vite.config.ts       react + tailwind plugins, dev proxy, VITE_SITE_URL default
│   ├── vercel.json          rewrites + security headers
│   ├── index.html           meta + OG tags with %VITE_SITE_URL%
│   ├── public/              favicon.svg, og.png (1200×630)
│   └── src/
│       ├── main.tsx         providers: ErrorBoundary > BrowserRouter > QueryClientProvider > AuthProvider
│       ├── App.tsx          routes (4 lazy pages)
│       ├── index.css        Tailwind 4 + colour tokens (light/dark) + map styles
│       ├── types.ts         API response types
│       ├── auth/            AuthProvider, auth-context, route-guards
│       ├── lib/             api (fetch wrapper), queries (TanStack hooks), photo (EXIF/resize/upload),
│       │                    suggestions (polling hook), filters, format, query-client
│       ├── hooks/           useDebouncedValue, useMediaQuery, usePageTitle
│       ├── components/      Layout, Logo, UserMenu, ErrorBoundary, AuthCard, ProfileCard, LeaderboardTable,
│       │                    ui/, map/, sightings/, community/, profile/, challenges/
│       └── pages/           13 pages
└── ml/
    ├── app/                 main.py (FastAPI), classifier.py (BioCLIP), wildlife_check.py (CLIP), images.py
    ├── tests/test_api.py    9 tests with a fake classifier
    ├── requirements.txt     runtime (CPU torch index)
    ├── requirements-dev.txt + pytest, ruff
    ├── requirements-ci.txt  no torch (tests don't load models)
    ├── Dockerfile           python:3.13-slim, user 1000, models baked in, port 7860
    ├── .dockerignore
    └── README.md            Hugging Face Space front-matter
```

---

## 4. Dependencies and versions (as declared)

### 4.1 Root (dev tooling)

| Package                     | Version     | Why                                                                                                   |
| --------------------------- | ----------- | ----------------------------------------------------------------------------------------------------- |
| eslint                      | ^10.15.0    | Linting with the flat config                                                                          |
| @eslint/js                  | ^10.0.1     | Recommended JS rules                                                                                  |
| typescript-eslint           | ^8.73.0     | TS parser and rules                                                                                   |
| eslint-plugin-react-hooks   | ^7.1.1      | Rules of hooks, exhaustive deps (also the React 19 compiler-style rules like "no setState in effect") |
| eslint-plugin-react-refresh | ^0.5.8      | Fast-refresh safety                                                                                   |
| eslint-config-prettier      | ^10.1.8     | Turns off rules that would fight Prettier                                                             |
| globals                     | ^17.14.0    | Node and browser globals                                                                              |
| prettier                    | ^3.10.1     | Formatting                                                                                            |
| **packageManager**          | pnpm@12.8.1 | Pinned through corepack                                                                               |
| **engines.node**            | >=22        | `process.loadEnvFile` needs Node 21+                                                                  |

### 4.2 API (`api/package.json`)

| Package             | Version  | Role in this project                                                                                                               |
| ------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| express             | ^5.3.0   | HTTP server. Express 5 forwards rejected promises from async handlers to the error handler, so no `asyncHandler` wrapper is needed |
| drizzle-orm         | ^0.45.4  | Typed SQL query builder and migrator                                                                                               |
| pg                  | ^8.23.1  | Postgres driver (`pg.Pool`)                                                                                                        |
| zod                 | ^4.6.7   | Validation of env, bodies, queries and params                                                                                      |
| jose                | ^6.2.18  | Signs and verifies HS256 access JWTs                                                                                               |
| bcryptjs            | ^3.0.3   | Password hashing (pure JS, so nothing to compile natively on Windows)                                                              |
| cookie-parser       | ^1.4.7   | Reads the `refresh_token` cookie                                                                                                   |
| cors                | ^2.8.6   | CORS for `CLIENT_URL` (rarely needed thanks to the same-origin setup)                                                              |
| helmet              | ^8.3.0   | Security headers on API responses                                                                                                  |
| express-rate-limit  | ^8.7.5   | In-memory rate limiting                                                                                                            |
| cloudinary          | ^2.11.0  | Signing, URL transformations, delete                                                                                               |
| bullmq              | ^6.7.8   | Job queue and worker                                                                                                               |
| ioredis             | ^6.0.0   | Redis client (BullMQ needs it)                                                                                                     |
| pino                | ^10.4.0  | JSON logger                                                                                                                        |
| pino-http           | ^11.0.0  | One log line per request, with a request id                                                                                        |
| **dev:** typescript | ^7.0.2   | Type checking and build (`tsc`)                                                                                                    |
| tsx                 | ^4.23.15 | Runs TS directly in dev, seeds and scripts                                                                                         |
| drizzle-kit         | ^0.31.11 | Generates SQL migrations from the schema diff                                                                                      |
| vitest              | ^5.1.1   | Test runner                                                                                                                        |
| supertest           | ^7.3.2   | HTTP assertions against the Express app without a port                                                                             |
| pino-pretty         | ^13.2.0  | Readable dev logs                                                                                                                  |
| @types/*            | various  | Typings for express, node, pg, cors, cookie-parser, supertest                                                                      |

### 4.3 Client (`client/package.json`)

| Package                                                     | Version  | Role                                                                                  |
| ----------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------- |
| react, react-dom                                            | ^19.3.1  | UI                                                                                    |
| react-router                                                | ^8.5.2   | Routing (`BrowserRouter`, `Routes`, `useSearchParams`, `Navigate`, `Outlet`)          |
| @tanstack/react-query                                       | ^5.108.3 | Server-state caching, infinite lists, mutations, polling                              |
| leaflet                                                     | ^1.9.4   | Map engine                                                                            |
| react-leaflet                                               | ^5.0.0   | React components for Leaflet (`MapContainer`, `TileLayer`, `CircleMarker`, `useMap`…) |
| exifr                                                       | ^7.1.3   | Reads the GPS and DateTimeOriginal from photos in the browser                         |
| @fontsource-variable/inter                                  | ^5.3.0   | Self-hosted Inter font (no Google Fonts, so the CSP stays `font-src 'self'`)          |
| **dev:** vite                                               | ^8.3.8   | Dev server and bundler                                                                |
| @vitejs/plugin-react                                        | ^6.3.0   | JSX and fast refresh                                                                  |
| tailwindcss, @tailwindcss/vite                              | ^4.3.5   | Utility CSS (v4: CSS-first config with `@theme inline`)                               |
| typescript                                                  | ^7.0.2   | Type checking                                                                         |
| @types/leaflet, @types/react, @types/react-dom, @types/node | various  | Typings                                                                               |

### 4.4 ML (`ml/requirements.txt`, pinned)

| Package                               | Version                                                                         | Role                                                                                |
| ------------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| fastapi                               | 0.165.0                                                                         | HTTP API, Pydantic validation, dependency injection                                 |
| uvicorn[standard]                     | 0.54.0                                                                          | ASGI server                                                                         |
| torch                                 | 2.15.0 (CPU wheel via `--extra-index-url https://download.pytorch.org/whl/cpu`) | Tensors and inference                                                               |
| torchvision                           | 0.29.2                                                                          | Image transforms used by open_clip                                                  |
| open_clip_torch                       | 4.2.2                                                                           | Loads BioCLIP (`hf-hub:imageomics/bioclip`) and CLIP ViT-B-32 (`laion2b_s34b_b79k`) |
| pillow                                | 13.0.0                                                                          | Image decoding                                                                      |
| httpx                                 | 0.28.1                                                                          | Streaming image download with a size cap                                            |
| **dev/ci:** pytest 9.2.0, ruff 0.17.6 |                                                                                 | Tests and lint/format                                                               |

### 4.5 Infrastructure

| Piece          | Local                                         | Production                                        |
| -------------- | --------------------------------------------- | ------------------------------------------------- |
| Postgres       | `postgis/postgis:16-3.4`                      | Neon Postgres 17, PostGIS 3.6, Singapore          |
| Redis          | `redis:7-alpine`                              | Upstash free (500K commands per month), Singapore |
| Node           | 22                                            | Render `NODE_VERSION=22`                          |
| Python         | 3.13 venv                                     | `python:3.13-slim` image (not deployed)           |
| Image host     | Cloudinary (the same account in dev and prod) | Cloudinary free                                   |
| Static hosting | Vite dev server                               | Vercel Hobby                                      |
| Map tiles      | Esri World Street Map                         | same                                              |

---

## 5. Request lifecycle (what happens on every API call)

`api/src/app.ts` builds the middleware chain in this order:

1. `app.set('trust proxy', env.TRUST_PROXY)` sets how many proxy hops to trust when Express reads `X-Forwarded-For`.
2. **`httpLogger`** (pino-http) does three things:
   - assigns `req.id` (keeps an incoming `X-Request-Id` if it matches `^[\w-]{8,64}$`, otherwise makes a UUID)
   - sets the `X-Request-Id` response header
   - logs one line when the response finishes (`/api/health` is skipped)
3. **`helmet()`** adds the security headers.
4. **`cors({ origin: CLIENT_URL, credentials: true })`**.
5. **`express.json({ limit: '20kb' })`**: a bigger body gets a 413 `BODY_TOO_LARGE`, and invalid JSON gets a 400 `INVALID_JSON`.
6. **`cookieParser()`**.
7. **`/api` → `apiLimiter`**: 1000 requests per 15 min per IP.
8. **Routers**, in mount order:
   - `/api/health`
   - `/api/client-errors`
   - `/api/auth`
   - `/api/users`
   - `/api/species`
   - `/api/uploads`
   - `/api/sightings` (three routers: sightings, community, reports)
   - `/api/admin`
   - `/api/map`
   - `/api/suggestions`
   - `/api/leaderboard`
   - `/api/challenges`
   - `/api/stats`
9. **`/s` → `apiLimiter`, then `shareRouter`**: share pages, outside `/api`.
10. **`/api` → `notFound`**: throws a 404 AppError for an unknown `/api` path.
11. **`errorHandler`** turns any error into `{ error: { code, message, fields?, requestId? } }`.

Inside a route the pattern is always the same:

1. Per-route middleware: `requireAuth` or `optionalAuth`, then `limits.x`, then `requireAdmin`.
2. `parse(zodSchema, req.body / req.query / req.params)`, which throws a 400 with field errors if the input is invalid.
3. A **service function** does the database work (the modules' `*.service.ts`, or inline in the route for small ones like species, stats and share).
4. `res.json(...)` with a DTO (never raw rows: `toSightingDto`, `toPublicUser`, `toCurrentUser`).
5. Thrown `AppError`s bubble up to the error handler (Express 5 catches async rejections).

---

## 6. Core data flows (short; full detail in the deep dives)

### 6.1 Login and staying logged in ✅

- **Logging in:**
  1. `POST /api/auth/login` checks the bcrypt hash.
  2. The response sets the `refresh_token` cookie (httpOnly, SameSite=Strict, path `/api/auth`, 30 days, Secure in production) and returns `{ user, accessToken }`. The access token is a 15-minute JWT.
  3. The access token is kept only in a module variable in `client/src/lib/api.ts`.
- **On page reload:** `AuthProvider` calls `POST /api/auth/refresh`. The cookie is sent automatically. The server rotates the token: the old one is revoked and a new one is issued.
- **When a request gets a 401:** `apiFetch` refreshes once (shared between concurrent callers) and retries the request.
- **Reuse detection:** if an already-revoked refresh token is presented again, every session for that user is revoked.

### 6.2 Posting a sighting ✅

1. The user picks a photo. In parallel:
   - **(a)** `exifr` reads GPS and DateTimeOriginal.
   - **(b)** The photo is resized on a canvas to a 2048 px max JPEG at quality 0.85. Re-encoding drops the EXIF data, including GPS.
2. `POST /api/uploads/sign` returns `{ uploadUrl, apiKey, signature, timestamp, folder: 'wildlife/sightings', allowed_formats }`.
3. An XHR uploads the file to `https://api.cloudinary.com/v1_1/<cloud>/image/upload`, showing a progress bar. Cloudinary replies with `public_id`, `version`, `signature`, `width`, `height`.
4. In the background, `POST /api/suggestions` with the photo proof returns `{ jobId }`, and the client polls `GET /api/suggestions/:jobId` every 1 s for up to 30 s. In production this ends in "unavailable" because ML isn't deployed.
5. When the user clicks Post, `POST /api/sightings` runs these steps:
   1. It checks the Cloudinary signature and that the public id is in the `wildlife/sightings/` folder.
   2. It checks the species.
   3. In one transaction it inserts the sighting and the poster's identification.
   4. It copies any finished ML suggestions and the not-wildlife flag.
   5. It returns the full sighting.

### 6.3 Browsing the map ✅

1. Leaflet reports the bbox, zoom and centre on `moveend`, and the URL updates with `replace` so map moves don't pile up in history.
2. After a 300 ms debounce, two requests go out:
   - `GET /api/map?bbox&zoom&filters` returns grid clusters plus single sightings.
   - `GET /api/sightings?bbox&filters` returns the paged side list.
3. Turning on "Near me" swaps both for `GET /api/sightings/nearby`.
4. Clicking a pin sets `?s=<id>`, which opens the side panel or bottom sheet.

### 6.4 Identifying ✅

1. `PUT /api/sightings/:id/identifications { speciesId }` runs in a transaction:
   1. It locks the sighting row with `SELECT ... FOR UPDATE`.
   2. It upserts the vote.
   3. It recounts the votes. The top species wins, and a tie goes to whichever was suggested first.
   4. It sets `species_id`, `status` (verified if the top species has at least 2 votes and at least ⅔ of all votes) and `public_location` (recomputed for sensitivity).
2. The response returns the fresh sighting and its identifications.

### 6.5 Sharing ✅

1. The Share button shares `https://<site>/s/<id>`.
2. Vercel rewrites it to the API's `/s/:id`.
3. The API returns a tiny HTML page with OG/Twitter tags. The title is "Sambar spotted by @user", the description is the note or the species description, and the image is a Cloudinary 1200×630 crop. No location is included.
4. A `meta refresh` sends people on to `/sightings/<id>`. Link-preview bots read the tags and don't follow the redirect.

---

## 7. Cross-cutting design rules (the "why" in one place)

| Rule                                                             | Where it shows up                                                                                                                                                                               |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Exact locations never leave the server except to their owner** | `toSightingDto` (approximate = sensitive && !owner), `public_location` for all searches, share pages have no location, challenge counts use the exact location but only return totals and names |
| **One error shape everywhere**                                   | `AppError` + `errorHandler`; client `ApiError` + `formErrors`                                                                                                                                   |
| **Validate at the edge with Zod**                                | `parse()` in every route; env validated at startup                                                                                                                                              |
| **The model is only a hint**                                     | `ml_suggestions` table separate from `identifications`; the model never votes; the not-wildlife check flags rather than blocks                                                                  |
| **Nothing that needs keeping in sync**                           | Leaderboard, badges and life list are computed with SQL on read                                                                                                                                 |
| **Posting must never fail because of an optional part**          | `saveSuggestionsFor(...).catch(log)`; `deletePhoto(...).catch(log)`                                                                                                                             |
| **Free-tier aware**                                              | Worker `drainDelay: 60`, `stalledInterval: 5 min`; `setInterval` maintenance; lazy Redis connections; `TRUST_PROXY`                                                                             |
| **Same origin**                                                  | Vite proxy in dev, Vercel rewrites in prod                                                                                                                                                      |
| **The URL is the state**                                         | Map position, filters and the open sighting (`?s=`) all live in the query string                                                                                                                |

---

## 8. Environment variables

| Variable                                           | Used by                   | Default / production value                                               | Notes                                                                      |
| -------------------------------------------------- | ------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| `NODE_ENV`                                         | API                       | development / `production` on Render                                     | `test` set by vitest                                                       |
| `API_PORT`                                         | API                       | 4000 / `10000` on Render                                                 |                                                                            |
| `CLIENT_URL`                                       | API                       | http://localhost:5173 / `https://wildlife-sighting.vercel.app`           | CORS origin and share-link target; **must be https in production**         |
| `DATABASE_URL`                                     | API, drizzle-kit, scripts | local docker URL / Neon **pooled** URL on Render                         | Use the Neon **direct** URL for migrations from the laptop and for backups |
| `TEST_DATABASE_URL`                                | vitest                    | local `wildlife_test`                                                    |                                                                            |
| `REDIS_URL`                                        | API                       | redis://localhost:6379 / Upstash `rediss://…`                            |                                                                            |
| `JWT_ACCESS_SECRET`                                | API                       | must be ≥32 chars / Render `generateValue: true`                         |                                                                            |
| `ACCESS_TOKEN_TTL`                                 | API                       | `15m`                                                                    |                                                                            |
| `REFRESH_TOKEN_DAYS`                               | API                       | 30                                                                       |                                                                            |
| `CLOUDINARY_CLOUD_NAME`, `_API_KEY`, `_API_SECRET` | API                       | placeholders locally until set; production rejects placeholders          | The key needs upload ("create") permission                                 |
| `ML_SERVICE_URL`                                   | API                       | `http://localhost:8000`                                                  | **Unset in production** → falls back to localhost → jobs fail              |
| `ML_API_KEY`                                       | API + ML                  | empty                                                                    | Bearer shared secret                                                       |
| `TRUST_PROXY`                                      | API                       | 0 / `2` on Render                                                        |                                                                            |
| `LOG_LEVEL`                                        | API, ML                   | info                                                                     |                                                                            |
| `VITE_SITE_URL`                                    | client build              | http://localhost:5173 / `https://wildlife-sighting.vercel.app` on Vercel | Used in `index.html` OG tags at **build time**                             |
| `ALLOWED_IMAGE_HOSTS`                              | ML                        | `res.cloudinary.com`                                                     |                                                                            |
| `WILDLIFE_CHECK`                                   | ML                        | `on`                                                                     | `off` saves ~600 MB RAM                                                    |
| `POSTGRES_USER/PASSWORD/DB`                        | docker compose            | wildlife/wildlife/wildlife                                               | Local only                                                                 |

---

## 9. Ports

| Port  | What                                            |
| ----- | ----------------------------------------------- |
| 5173  | Vite dev server (client)                        |
| 4173  | `vite preview` (used for the Playwright review) |
| 4000  | Express API locally                             |
| 8000  | ML service locally (uvicorn)                    |
| 7860  | ML service in Docker / Hugging Face             |
| 5432  | Postgres (docker)                               |
| 6379  | Redis (docker)                                  |
| 10000 | API on Render                                   |

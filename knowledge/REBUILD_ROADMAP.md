# Rebuild Roadmap

A dependency-ordered plan for rebuilding the Wildlife Sighting Map **yourself**, so that you understand every part. The original repo is the reference answer. Study the listed files **after** you've tried each step yourself, not before.

**Ground rules for the rebuild:**

- **Start a new repo** (for example `wildlife-rebuild`). Don't copy files. Type everything; reading the original first is fine.
- **One phase at a time.** Write your own short plan for the phase (tables, routes, screens) before coding, the same way the original was built.
- **Write a test before or alongside each API feature.** The original suite (86 tests) is your checklist.
- **When stuck for more than 30 minutes,** look at the original file, close it, and write it again from memory.
- **Commit in small, human-style commits:** "added …", "fixed …".

**Dependency graph:**

```
R0 tooling ─► R1 database+health ─► R2 auth ─► R3 species+uploads+sightings ─► R4 privacy+map
                                                       │                           │
                                                       ▼                           ▼
                                                 R5 client core ◄────────── R6 map UI
                                                       │
                     R7 jobs+ML ◄──────────────────────┤
                     R8 community ◄────────────────────┤
                     R9 hardening+moderation+challenges ◄┘
                     R10 sharing+deploy
```

(The client can be built alongside the API from R5 on. Each API phase gets its UI right after.)

---

## R0. Tooling and monorepo (½ day)

- **Learn first:** LEARN_01 §0–1, LEARN_08 Part A (Docker), pnpm workspaces docs.
- **Build:**
  - root `package.json` with workspaces `api` and `client`
  - `pnpm-workspace.yaml`
  - `tsconfig.base.json` (strict)
  - ESLint flat config and Prettier
  - `.gitattributes` with LF line endings
  - `.gitignore`
  - `.env.example`
  - `docker-compose.yml` (postgis 16-3.4 and redis 7) with healthchecks
  - a `docker/postgres/init` script that creates `wildlife_test`
- **Study:** `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `eslint.config.js`, `.prettierrc`, `.gitattributes`, `docker-compose.yml`.
- **Expected:** `docker compose up -d` → both services healthy; `pnpm lint` passes on an empty project.
- **Tests:** none yet.
- **Common mistakes:**
  - CRLF line endings on Windows making Prettier fail
  - pnpm 12 blocking build scripts (`allowBuilds`)
  - expecting the init SQL to rerun on an existing volume
- **Done when:** Docker is up, lint runs, and the first commit is made.

## R1. Express skeleton, env, database client, first migration, health (1 day)

- **Learn first:** LEARN_02 §1–3 (Node ESM, Express, Zod), LEARN_03 Part 1 and Part 7.1–7.2, 7.9.
- **Build:**
  - `api/src/config/env.ts`: Zod schema and `process.loadEnvFile`
  - `db/client.ts`: Pool and drizzle
  - `drizzle.config.ts`
  - migration 0000 (`CREATE EXTENSION postgis`)
  - `redis.ts`
  - `routes/health.ts` using `Promise.allSettled`
  - `app.ts` / `index.ts` split
  - `tsx watch`
  - `lib/errors.ts`, `lib/validation.ts`, `middleware/error-handler.ts`
- **Study:** `api/src/config/env.ts`, `db/client.ts`, `db/migrate.ts`, `routes/health.ts`, `app.ts`, `index.ts`, `lib/errors.ts`, `lib/validation.ts`, `middleware/error-handler.ts`.
- **Expected:** `GET /api/health` → `{status:'ok', postgis:'3.4…', redis:true}`. Stopping Redis → 503 `degraded`. A missing `DATABASE_URL` → the process exits with a clear message.
- **Tests:** set up Vitest + Supertest, `vitest.config.ts` pointing at `TEST_DATABASE_URL`, and a `global-setup.ts` that migrates. Write a test for health and one for an unknown route returning 404 in the error shape.
- **Common mistakes:**
  - missing `.js` in imports (NodeNext)
  - `__dirname` in ESM
  - forgetting `pool.end()` in scripts, so the process hangs
- **Done when:** health and error-shape tests pass in CI (add `ci.yml` now with Postgres and Redis services).

## R2. Auth (2–3 days)

- **Learn first:** LEARN_08 Part D completely, LEARN_03 §2.11–2.12 (RETURNING, atomic UPDATE).
- **Build:**
  - migration 0001 (`users`, `refresh_tokens`)
  - `lib/password.ts` and `lib/tokens.ts`
  - the auth schemas, service and routes (`register`, `login`, `refresh`, `logout`)
  - `require-auth`, `optional-auth`, the `express.d.ts` merge
  - users routes (`/me`, `/:username`)
  - the login rate limit
- **Study:** `modules/auth/*`, `lib/tokens.ts`, `lib/password.ts`, `middleware/require-auth.ts`, `optional-auth.ts`, `types/express.d.ts`, `modules/users/*`, `tests/auth.test.ts`.
- **Expected:** the refresh rotates the cookie; replaying an old cookie kills every session; logout makes the cookie useless; a wrong email and a wrong password give the same 401.
- **Tests:** rewrite the 14 tests in `auth.test.ts` (names listed in TESTING_AND_SECURITY §2).
- **Common mistakes:**
  - storing raw refresh tokens
  - `clearCookie` with different options from the ones that set the cookie
  - forgetting the `revoked_at IS NULL` condition (race)
  - deleting revoked tokens in cleanup, which breaks reuse detection
  - putting the role in the JWT
  - not lowercasing emails
- **Done when:** all 14 pass, and you can explain rotation and reuse detection on a whiteboard.

## R3. Species, uploads and sightings CRUD (3 days)

- **Learn first:** LEARN_04 §1 (geography, axis order, EWKB), LEARN_03 §2.3–2.9, the Cloudinary upload and signature docs.
- **Build:**
  - migration 0002: enums, species, sightings with `location`, all indexes
  - the custom `geographyPoint` type
  - hand-fix the quoted type in the generated SQL
  - the species seed (start with ~20 species), `seed-species.ts` upsert
  - species search with escaping and prefix-first ordering
  - `lib/storage.ts`: `signUpload`, `isGenuineUpload` with `timingSafeEqual`, the folder check, URL builders
  - uploads route
  - sightings schemas
  - service: `selectSightings`, `toSightingDto`, `createSighting` (transaction), list with a **cursor**, detail, delete
  - user sightings and stats
- **Study:** `db/geography.ts`, `db/schema.ts` (species, sightings), migration 0002, `seed/*`, `modules/species/species.routes.ts`, `lib/storage.ts`, `modules/sightings/sightings.schemas.ts`, `sightings.service.ts` (list, create, detail, delete), `tests/sightings.test.ts`, `tests/helpers.ts` (`fakeUpload`).
- **Expected:** a forged signature, the wrong folder, a duplicate photo, a future date, an unknown species and out-of-range coordinates are all rejected. The list pages correctly under inserts.
- **Tests:** the 21 tests in `sightings.test.ts`, except the sensitive ones, which come in R4.
- **Common mistakes:**
  - lat/lng swapped in `ST_MakePoint`
  - `timestamptz` without precision 3 breaking the cursor
  - OFFSET pagination
  - trusting `publicId` without verifying its signature
  - forgetting `%` escaping
  - `count()` returned as a string (cast `::int`)
- **Done when:** the tests pass and you can post a sighting through curl or Postman with a real Cloudinary upload.

## R4. Location privacy, then map queries (2–3 days)

- **Learn first:** LEARN_04 completely.
- **Build:**
  - `isSensitive` + `publicLocationFor` (0.03 grid)
  - `toSightingDto` approximate logic
  - migration 0003: `public_location` with the backfill pattern, plus the GIST, observed_at and species_id indexes
  - the filters schema (group with "unknown", species, status, dates), the bbox schema
  - `getMapView` (snap-to-grid clustering), `getNearbySightings` (`ST_DWithin` + `<->`)
  - the map route and the nearby route (**before** `/:id`)
  - the demo seeder
- **Study:** `sightings.service.ts` (privacy, `filterConditions`, `insideBbox`, `getMapView`, `getNearbySightings`), migration 0003, `seed/demo.ts`, `tests/map.test.ts`, the sensitive tests in `sightings.test.ts`.
- **Expected:**
  - **The leak test passes:** a tiny box or a 500 m circle around the owl's real spot returns nothing.
  - Cluster counts add up to the total.
  - `EXPLAIN ANALYZE` shows the GIST index for small areas.
- **Tests:** the 9 tests in `map.test.ts` and the 2 sensitive tests.
- **Common mistakes:**
  - searching on `location` instead of `public_location`
  - random jitter instead of a deterministic grid
  - not clamping the bbox
  - using `ST_Distance < r` instead of `ST_DWithin`
- **Done when:** you can explain the triangulation attack and why the second column fixes it.

## R5. Client core: auth, pages, data fetching (3 days)

- **Learn first:** LEARN_05 §1–3, LEARN_01 §13.
- **Build:**
  - Vite + React + Tailwind 4, the dev proxy
  - `index.css` tokens with dark mode
  - `lib/api.ts`: an in-memory token, a shared refresh, retry once on 401, `ApiError`
  - AuthProvider, `useAuth`, the route guards
  - Layout, Login, Signup, Profile, PublicProfile
  - TanStack Query client defaults, `lib/queries.ts` (sightings list infinite query, detail)
  - SightingsPage, SightingDetailPage
  - `lib/photo.ts` (EXIF, canvas resize, XHR upload with progress)
  - NewSightingPage (the upload state machine), SpeciesPicker combobox, LocationPicker
- **Study:** `client/vite.config.ts`, `src/main.tsx`, `App.tsx`, `lib/api.ts`, `auth/*`, `lib/query-client.ts`, `lib/queries.ts`, `lib/photo.ts`, `pages/NewSightingPage.tsx`, `components/sightings/SpeciesPicker.tsx`, `components/sightings/maps.tsx`, `index.css`.
- **Expected:** a reload keeps you logged in; a stale tab refreshes once and retries; posting a phone photo reads its GPS and time and shows progress.
- **Tests:** optional. Try adding Vitest + Testing Library for `formErrors`, `readFilters` / `toApiParams` and `timeAgo`. This is an improvement over the original, which has none.
- **Common mistakes:**
  - the token in localStorage
  - several parallel refreshes (looks like theft)
  - not clearing the query cache on login and logout
  - fetch for uploads (no progress events)
  - forgetting `URL.revokeObjectURL`
  - the guard redirecting before `loading` ends
- **Done when:** the full flow works in the browser at desktop and phone widths.

## R6. Map UI (2–3 days)

- **Learn first:** LEARN_05 §4 (Leaflet, controller components), §2 (URL state).
- **Build:**
  - `BaseTiles` (Esri, with attribution)
  - `SightingsMap`: ViewportWatcher with a ref, cluster markers, pin CSS classes, approximate rings
  - MapPage: URL state, a 300 ms debounce, `keepPreviousData`
  - FilterPanel, AreaList, NearMeControl, BottomSheet, `useMediaQuery`
  - the side panel with `?s=`, the FocusOn/JumpTo controllers
  - geolocation on the first visit
  - lazy-loading the map pages
  - stack markers
- **Study:** `components/map/*`, `pages/MapPage.tsx`, `hooks/*`, `lib/filters.ts`, `App.tsx` (lazy).
- **Expected:** panning updates the URL without filling history; Back closes the panel; a shared `/?s=<id>` zooms to it; filters survive a reload.
- **Common mistakes:**
  - expecting `MapContainer` props to move the map after the first render
  - re-subscribing `moveend` on every render
  - lazy-loading Leaflet's CSS
  - Leaflet z-index covering menus (use `isolate`)
  - new tile hosts not added to the CSP
- **Done when:** it behaves like the live site.

## R7. Background jobs and ML (3–4 days)

- **Learn first:** LEARN_06, LEARN_07.
- **Build:**
  - **ML service:** FastAPI + BioCLIP classifier with a text cache, an image download allowlist, Pydantic models, the lifespan, a sync `predict`, tests with a fake classifier.
  - **API:** migration 0004 `ml_suggestions`; `jobs/connection.ts`, `ml-client.ts` (UnrecoverableError on 4xx), `suggestions.ts` (sha1 job id, state-first status, save-on-post), `maintenance.ts` (`setInterval`); suggestions routes.
  - **Client:** `lib/suggestions.ts` polling, SuggestionChips.
  - **Later:** the wildlife check (CLIP ViT-B-32) and the Dockerfile.
- **Study:** `ml/app/*`, `ml/tests/test_api.py`, `api/src/jobs/*`, `modules/suggestions/suggestions.routes.ts`, `tests/suggestions.test.ts`, `client/src/lib/suggestions.ts`.
- **Expected:** chips appear about 1–2 s after an upload; with the ML service stopped, posting still works and the chips say "unavailable"; the same photo never runs twice.
- **Tests:** the 8 API suggestion tests (mock `ml-client`), and the 9 pytest tests.
- **Common mistakes:**
  - an `async def` endpoint blocking the event loop during inference
  - retrying 4xx
  - reading the job before its state (race B09)
  - a static import that defeats `vi.mock`
  - deterministic test ids colliding with leftover jobs
  - a BullMQ repeatable job burning Redis commands
  - forgetting to close queues in `afterAll`
- **Done when:** you can draw the queue flow and explain `drainDelay`.

## R8. Community (2–3 days)

- **Learn first:** LEARN_03 Part 3 (transactions, `FOR UPDATE`), §2.5–2.8 (FILTER, CTE, window functions).
- **Build:**
  - migration 0005 with the backfill
  - `identifications.service` (lock, upsert with `setWhere`, tally with the tie-break, update species, status and `public_location`)
  - comments
  - life list, badges, weekly leaderboard (IST week), model accuracy stat
  - client: IdentificationsPanel, CommentsPanel, ProfileTabs, LifeList, BadgeList, LeaderboardPage, All / Needs ID tabs
- **Study:** `modules/community/*`, `modules/leaderboard/*`, `modules/stats/*`, `sightings.service.ts` (`getUserStats`, `getLifeList`), `tests/community.test.ts`, the client community and profile components.
- **Expected:** 2 of 2 → Verified; 1–1 → keeps the first species; voting a sparrow into an owl moves its public location.
- **Tests:** the 14 tests in `community.test.ts`. Also try writing a concurrency test that sends two votes at once.
- **Common mistakes:**
  - no row lock (lost updates)
  - forgetting to recompute `public_location`
  - the model's guess counting as a vote
  - `count()` coming back as a string
  - the week start in UTC instead of IST
- **Done when:** you can explain the Verified rule and the lock.

## R9. Hardening, logging, moderation, challenges (3 days)

- **Learn first:** LEARN_02 §4 (rate limiting, pino), LEARN_08 Part D.
- **Build:**
  - `createLimiter` + limits on every write, `trust proxy`, the 20 KB body limit, production env checks
  - pino + pino-http with request ids, client-errors, ErrorBoundary
  - migration 0006: role, reports with the CHECK, `hidden_at`, `photo_flag`; the reports service (3 hide), admin routes with `require-admin`, `make-admin`; ReportButton, AdminReportsPage
  - migration 0007: challenges; the service (exact-location counting, `DISTINCT ON`), routes, `create-challenge` (IST dates); ChallengePage and banner
- **Study:** `middleware/rate-limit.ts`, `lib/logger.ts`, `routes/client-errors.ts`, `modules/moderation/*`, `middleware/require-admin.ts`, `scripts/*`, `modules/challenges/*`, `tests/hardening.test.ts`, `moderation.test.ts`, `challenges.test.ts`.
- **Expected:** 20 junk requests → none return 500; 3 reports hide an item; admin restore resolves the reports.
- **Tests:** 5 + 7 + 4.
- **Common mistakes:**
  - logging headers (tokens!)
  - forgetting `trust proxy` behind hosts
  - checking admin from the JWT
  - counting challenge sightings on `public_location` (undercounts sensitive species) or returning exact pins
- **Done when:** all 86 tests pass.

## R10. Sharing, polish and deployment (2 days)

- **Learn first:** LEARN_08 Parts B–C.
- **Build:**
  - `/s/:id` share pages (escape HTML, OG tags, meta refresh), ShareButton, About page, OG tags with `VITE_SITE_URL`, favicon
  - migration 0008 (descriptions), the India-wide species list
  - `render.yaml`, `client/vercel.json` (rewrites + CSP), `migrate.ts` on start, `backup.yml`
  - deploy to Neon, Upstash, Render and Vercel; UptimeRobot
- **Study:** `routes/share.ts`, `tests/share.test.ts`, `render.yaml`, `client/vercel.json`, `.github/workflows/*`, README "Deploying", DEVELOPMENT_HISTORY "Deployment log".
- **Expected:** pasting a share link in WhatsApp shows the photo card; the live health check passes; migrations ran on start.
- **Common mistakes** (all of these really happened):
  - typing the `<>` placeholders
  - forgetting `VITE_SITE_URL` before building
  - a placeholder `CLIENT_URL`
  - Vercel's "Services" mode
  - a Render URL suffix
  - using the pooled URL for `pg_dump`
- **Done when:** your own live URL works end to end.

---

## Stretch goals (improvements over the original)

1. Skip queueing suggestions when no ML URL is configured.
2. Block votes and comments on hidden sightings.
3. Frontend tests (Vitest + Testing Library) and a Playwright smoke test in CI.
4. Email verification and password reset.
5. A cleanup job for unused Cloudinary uploads.
6. A Redis-backed rate limit store, if running more than one instance.
7. Host the ML service on Oracle Always Free.
8. Distance-based clustering (Supercluster) or H3 hexagons.
9. Notifications ("someone identified your sighting").
10. Sentry, or another error alerting service.

# Development History

All 52 commits, grouped by phase. The work ran from 23 to 25 Nov 2026 in one long assistant session with the user approving each step. Test counts are from the end of each phase.

---

## Timeline at a glance

| Phase            | Date   | Commits | API tests  | Headline                                                                  |
| ---------------- | ------ | ------- | ---------- | ------------------------------------------------------------------------- |
| 0 Setup          | 23 Nov | 7       | 0          | Monorepo, Docker, Express health, Vite client, FastAPI skeleton, CI       |
| 1 Auth           | 23 Nov | 4       | 14         | Sign up, log in, refresh rotation, profiles                               |
| 2 Sightings core | 24 Nov | 5       | 35         | Species seed (83), uploads, sightings CRUD, list and detail pages         |
| 3 Map            | 24 Nov | 4       | 44         | public_location, server clustering, near me, filters, demo data           |
| 4 ML             | 24 Nov | 5       | 51 (+7 ML) | BioCLIP service, BullMQ jobs, suggestion chips, token cleanup             |
| 5 Community      | 24 Nov | 4       | 65         | IDs + Verified, comments, life list, badges, weekly board, model accuracy |
| 6 Polish/launch  | 24 Nov | 11      | 82 (+9 ML) | Rate limits, logging, moderation, challenges, lazy loading, deploy files  |
| Post-6 changes   | 24 Nov | 6       | 86         | 349 India species, 150 demo, side panel, share previews, about            |
| Deploy           | 24 Nov | 2       | 86         | README fix, Render URL in vercel.json                                     |
| Review fixes     | 25 Nov | 4       | 86         | Esri tiles, shared-link zoom, phone leaderboard, tab titles               |

---

## Phase 0: Setup (23 Nov 2026)

```
840910e set up monorepo with pnpm workspaces, eslint and prettier
4944a0a added docker compose for postgres with postgis and redis
a063588 added express api with health check and drizzle migration for postgis
1521ed5 added react client with vite and tailwind
f3b7b1c added fastapi ml service skeleton
9b93d3f added github actions for lint and typecheck
efbe212 keep line endings as lf
```

- **Built:**
  - root tooling
  - Compose with healthchecks
  - `GET /api/health` (PostGIS version and Redis ping)
  - migration 0000
  - a client status page that calls `/api/health` through the Vite proxy
  - ML `/health`
  - CI for lint and typecheck
- **Verified:** Postgres 16, PostGIS 3.4 and Redis 7 came up healthy; `SELECT postgis_version()` returned 3.4; the client showed `{"status":"ok","postgis":"3.4 …","redis":true}`; ML health returned ok; lint, typecheck, format and ruff all passed.
- **Issues:**
  - pnpm 12 blocked build scripts, fixed with `allowBuilds`.
  - Windows CRLF broke the Prettier check, fixed with `.gitattributes` (the last commit above).
- **Noted:** pnpm installed the newest majors (Express 5, Zod 4, TypeScript 7, Vite 8), so many tutorials will show older syntax.

## Phase 1: Auth (23 Nov)

```
93c2713 added users and refresh tokens tables
b571e67 added signup, login, refresh and logout to the api
8f4d1a0 added auth tests and run them in ci
d7b3cc8 added login, signup and profile pages
```

- **Built:**
  - migration 0001
  - auth service and routes
  - `lib/tokens.ts`, `lib/password.ts`, `lib/errors.ts`, `lib/validation.ts`
  - the require-auth middleware and the login limiter
  - user routes `/me` and `/:username`
  - client `lib/api.ts`, AuthProvider and route guards
  - Login, Signup, Profile and PublicProfile pages
  - the design tokens in index.css
- **Verified:**
  - 14 tests.
  - A live run through the proxy: sign up → refresh → profile → public profile → logout. A refresh after logout was rejected, and the 11th bad login was blocked.
  - The demo account was deleted afterwards.
- **Not seen:** the screens. The assistant couldn't open a browser here and asked the user to check light and dark mode.
- **Deferred:** a token cleanup job, and the same-domain cookie requirement for deployment.

## Phase 2: Sightings core (24 Nov)

```
e184b6a added species and sightings tables with a postgis location column
118d444 added species seed list for chandigarh
d747ffc added sightings, species search and photo upload endpoints
97d0137 added tests for sightings and updated readme
a9e7e12 added pages to post, browse and view sightings
```

- **Built:**
  - migration 0002 and the geography custom type
  - 83 Chandigarh species (10 sensitive)
  - storage.ts (signing and verification)
  - species search
  - the sightings service: create, list with cursor, detail, delete, profile counts
  - client photo.ts (EXIF, resize, XHR upload)
  - NewSightingPage, SightingsPage, SightingDetailPage
  - LocationPicker and LocationMap with Leaflet
  - SpeciesPicker and TanStack Query
- **Verified:**
  - 35 tests (21 new).
  - A live spotted owlet post: the owner saw `30.765234, 76.786123`, and a guest saw `30.78, 76.80`.
- **Not verified then:** a real upload, because the Cloudinary keys were still placeholders.
- **Bug:** drizzle-kit quoted `"geography(Point, 4326)"`, so the SQL was fixed by hand and the README documents it.
- **Noted:**
  - HEIC in Chrome falls back to uploading the original.
  - The bundle went over 500 KB because of Leaflet.
  - The Docker database had stopped overnight.

## Phase 3: Map (24 Nov)

```
9927e3e added public location column so sensitive sightings can't be found by searching
623f4e3 added map clustering, area filters and near me search to the api
2018a48 added demo data script for testing the map
ffacae8 made the map the home page with filters, clusters and near me
```

- **Built:**
  - migration 0003 with its backfill
  - filtersSchema, bbox, the map and nearby services
  - the demo seeder (2,000 points at the time)
  - MapPage, SightingsMap, FilterPanel, AreaList, NearMeControl, MapLegend, GuestIntro, BottomSheet
  - URL state, `useDebouncedValue`
- **Verified:**
  - 44 tests, including the leak test.
  - Cluster counts at zoom 10, 12 and 14 (4, 41+1, 220+141) always added up to 2,000.
  - A city-wide query took about 35 ms.
  - The bird filter narrowed 2,000 to 1,031, and "past week" narrowed it to 28.
  - EXPLAIN showed the spatial index used for small areas and near me.
- **Known limits then:**
  - pins at the same point couldn't be clicked (fixed in Phase 6)
  - OSM tiles use mobile data

## Phase 4: ML (24 Nov)

```
6b946ad added bioclip species classifier to the ml service
b93a2d0 added table for the model's species suggestions
3629406 added bullmq jobs for species suggestions and token cleanup
9471556 added tests for suggestions and ran redis and pytest in ci
52c7a54 show species suggestions while adding a sighting
```

- **Hardware discussion first:** an i5-12500H, 16 GB of RAM and no GPU, so the plan was kept deliberately modest.
- **Built:**
  - ml classifier, images and main
  - migration 0004
  - jobs: connection, ml-client, suggestions and maintenance
  - suggestions routes
  - client suggestions.ts and SuggestionChips
  - CI with Redis, plus the ML job with pytest
- **Verified:**
  - 51 API tests and 7 ML tests.
  - 8 out of 8 Wikipedia photos right, at 0.14 s each.
  - A Cloudinary demo image got its top 3 in about 1 s, and a disallowed host was refused.
  - The full chain (API → BullMQ → worker → ML → polling) ran with retries. With placeholder keys it ended "failed", which was the correct result.
- **Change from the plan:** 4xx errors from the ML service skip retries.
- **Bugs and fixes:** see B04–B07 below.

## Phase 5: Community (24 Nov)

```
ffddc59 added identifications and comments tables
64c0f2f added community ids with verified rule, comments, life list, badges and leaderboard
91bfe22 added identifications, comments, life list and leaderboard pages
53f752e registered the community, leaderboard and stats routes
```

- **Built:**
  - migration 0005 with its backfill
  - identifications.service (lock, tally, upsert) and comments.service
  - the leaderboard and stats routes, life list and badges
  - IdentificationsPanel, CommentsPanel, ProfileTabs, LifeList, BadgeList, LeaderboardPage
  - the All / Needs ID tabs
- **Verified:**
  - 65 tests.
  - A live two-account run: needs_id → agree → verified; the comment, life list ✓, badges and leaderboard (#2 behind demo_naturalist) were right; the model stats were null.
- **Mistake:** `app.ts` was left out of the feature commits, so the routes were registered in a separate commit (`53f752e`).

## Phase 6: Polish and launch (24 Nov)

```
5cdfba0 added rate limits on every route, body size limit and production env checks
c0ec4ac fixed types in the hardening test
be1f150 added request logging with request ids, a crash screen and crash reports from the website
6d06623 added reports, admin review and a not-wildlife check on photos
9432f30 added report buttons and the admin reports page
5c6c3ce added campus challenges with their own leaderboard and species list
69ea2f4 added the challenge page and a banner on the map while one is live
1704057 split the map pages out of the main bundle and grouped pins on the same spot
520f773 fixed suggestions returning a 500 when a poll lands just as the job finishes
1d0c064 added deploy setup for vercel, render, neon, upstash and hugging face, plus nightly backups
f0ae713 quieted the per-download logs in the ml service
```

- **Before building:** the user said "we are not making an installable app", so the PWA was dropped. The user chose hosting Option B ("everything free") and asked what a challenge is.
- **Built:**
  - the rate-limit module, `trust proxy` and the 20 KB body limit, env superRefine
  - the pino logger, client-errors and ErrorBoundary
  - migration 0006 for moderation, with the reports service and routes, require-admin, make-admin, ReportButton and AdminReportsPage
  - `wildlife_check.py`
  - migration 0007 and the challenges service, routes and script, plus ChallengePage, ChallengeMap, ChallengeBanner, ChallengeList and LeaderboardTable
  - React.lazy for the map pages and StackMarker
  - render.yaml, vercel.json (CSP), the ML Dockerfile, backup.yml and migrate.ts
- **Verified:**
  - 82 API tests and 9 ML tests.
  - A live run: report → hide → admin restore; challenge totals; client errors; request ids.
  - The ML Docker image used about 1.5 GB of RAM, refused requests without the key (401), passed a cat and flagged a dessert.
- **Changes from the plan:**
  - The wildlife check uses a second CLIP model.
  - The maintenance job became a `setInterval`.
  - The global rate limit went from 300 to 1000.
- **Mistakes:** a commit with a type error (fixed next), and two commits made while the race-condition test was failing.

## Post-Phase-6 changes (24 Nov, after the user's four-point request)

```
99349fa added an india-wide species list of 349 species with short descriptions
cf0a726 cut the demo data down to 150 sightings around real nature spots
9a03f4c added share links with previews for x and whatsapp
3d49f43 added a side panel that opens when you click a pin on the map
a245cb0 made the map start on all of india or on the visitor's location
3399627 added an about page, link previews and a favicon
```

- **Built:**
  - migration 0008, split species files, descriptions
  - the demo rewrite with hotspots
  - routes/share.ts and `shareImageUrl`
  - ShareButton, SightingPanel, `useMediaQuery`
  - the India default view and geolocation
  - AboutPage, index.html OG tags, og.png and favicon
- **Verified:**
  - 86 tests.
  - A `/s/<id>` preview using the real sambar photo, with the image returning 200.
  - A species search for "tiger".
  - The About page, favicon, og.png and `/?s=` all returned 200.
- **Measured:** BioCLIP accuracy on 75 iNaturalist photos was 81%/91% with 349 species, down from 92%/95% with 83.
- **Before this:** the user had fixed the Cloudinary key permission ("missing permissions (actions=["create"])") and uploaded a real sambar photo.

## Deployment (24 Nov)

```
da7d7b7 fixed the demo data count in the readme
095fdf4 pointed the vercel rewrites at the render api and noted the site runs without the ml service for now
```

See the deployment log below.

## Review fixes (25 Nov)

```
4299813 switched to esri map tiles so place names show in english
b4da062 zoomed in on shared sightings and moved the welcome card out of the way
6ee8d37 added the leaderboard to the phone header
7ac85d4 gave every page its own tab title
```

- **Checked:** in Playwright at desktop and 360 px against the live API, then live after pushing (44 tiles, 0 CSP blocks).

---

## Bugs and root causes

### B01. Quoted PostGIS type in the generated migration

- **Symptom:** the migration failed because the type `"geography(Point, 4326)"` doesn't exist.
- **Root cause:** drizzle-kit treats a custom `dataType()` string as an identifier and quotes it. Postgres reads `"geography(Point, 4326)"` as one type name with parentheses in it.
- **Fix:** remove the quotes by hand in the SQL (0002 and 0007).
- **Why it works:** unquoted, Postgres parses it as the type `geography` with modifiers `(Point, 4326)`.
- **Prevention:** always read the generated migration SQL.

### B02. pnpm 12 blocked build scripts

- **Root cause:** a new pnpm security default: dependency lifecycle scripts don't run unless allowed.
- **Fix:** `allowBuilds: { esbuild: true, msgpackr-extract: false }`. esbuild needs its binary. msgpackr-extract is an optional native speed-up for BullMQ and works fine without it.

### B03. CRLF line endings broke `prettier --check`

- **Root cause:** Git's `core.autocrlf` on Windows.
- **Fix:** `.gitattributes` `* text=auto eol=lf`.

### B04. `vi.mock` didn't replace the ML client

- **Root cause:** `tests/setup.ts` statically imported `jobs/suggestions.js` (to close the queue), which imported the real `ml-client.js` before the test file's `vi.mock` hoisting could take effect for that module graph.
- **Fix:** `const { closeSuggestionQueue } = await import(...)` inside `afterAll`.
- **Why it works:** the module now first loads after the mocks are registered.

### B05. BullMQ job id collisions across test runs

- **Root cause:** test photo ids were deterministic (`test-photo-1`, …), job id = sha1(publicId), and completed jobs live for an hour in Redis. A new run "found" the old completed job.
- **Fix:** `randomUUID()` in `fakeUpload`.

### B06. Wasted retries on bad images

- **Root cause:** every error was retried. A 422 "not a readable image" can never succeed.
- **Fix:** `UnrecoverableError` for responses below 500. BullMQ moves the job straight to failed.

### B07. Wikimedia 403 and blocked hosts while testing the ML service

- **Root cause:** the allowlist correctly blocked `upload.wikimedia.org` / `thumb.wikimedia.org`, and Wikimedia returns 403 to clients without a User-Agent.
- **Fix:** added the User-Agent `wildlife-map-ml/1.0`, and tested with Cloudinary's demo and iNaturalist photos.

### B08. `dataUpdateCount` doesn't exist

- **Root cause:** a misremembered TanStack Query API.
- **Fix:** the give-up timer compares `dataUpdatedAt` timestamps.

### B09. The suggestion poll returned a 500 (a real race, 520f773)

- **Symptom:** a test that failed now and then. In real use, the suggestion chips sometimes silently vanished.
- **Root cause:** `getSuggestionStatus` called `getJob(id)` and then `job.getState()`. If the worker finished between the two calls, the snapshot showed no `returnvalue` but the state said `completed`, so the code dereferenced an empty result and crashed.
- **Fix:** read `getJobState(id)` **first**. Only if it's `completed`, fetch the job, and return `done` only if `returnvalue` exists; otherwise `pending`, and the next poll gets it.
- **Why it works:** a job's state only ever moves forward. Reading the state first means "completed" is always seen with its stored result.
- **Lesson:** a flaky test is often a real concurrency bug. It passed 10 runs in a row after the fix.

### B10. BioCLIP as a non-wildlife detector

- **Root cause:** a domain-specific model with no concept of screenshots or food. Its softmax is forced to choose among the prompts it is given.
- **Fix:** a general CLIP model with a 0.9 summed threshold.

### B11. A BullMQ repeatable job would drain the Upstash quota

- **Root cause:** a scheduled (delayed) job caps the worker's blocking timeout at about 10 s, so the worker polls Redis around 260K times a month while idle.
- **Fix:** `setInterval` plus a run on startup, and `drainDelay: 60`.

### B12. Lazy Leaflet CSS would override the app's styles

- **Root cause:** CSS loaded later wins at equal specificity.
- **Fix:** keep `leaflet.css` imported in main.tsx, before index.css.

### B13. setState-in-effect lint error for the focus jump

- **Root cause:** the React hooks lint rule.
- **Fix:** a `FocusOn` component inside the map that calls `map.setView` (an imperative call, not React state).

### B14. Encoding crash in Python edit scripts on Windows

- **Root cause:** Python defaults to cp1252 on Windows.
- **Fix:** `open(p, encoding='utf-8', newline='')`.

### B15. Shell quoting mangled TypeScript template literals

- **Root cause:** bash heredocs expand `${}` and backticks, and Windows backslashes get mangled.
- **Fix:** use the file tools for code, and forward slashes in paths.

### B16. Deploy: migrate failed against Neon

- **Root cause:** the user typed the guide's `<…>` placeholder brackets, so the URL was invalid. drizzle-kit's spinner hid the error.
- **Fix:** type only the value. To see real errors, run `pnpm exec tsx src/db/migrate.ts`.

### B17. Deploy: og:image pointed to localhost

- **Root cause:** `VITE_SITE_URL` is substituted at **build** time; it was added after the first build.
- **Fix:** set it and redeploy.

### B18. Deploy: share links went to a placeholder site

- **Root cause:** `CLIENT_URL` on Render was still `https://placeholder.vercel.app`.
- **Fix:** set it to the Vercel URL. Render redeploys itself.

### B19. Live 502s in the morning

- **Root cause:** the Render free tier sleeps after 15 minutes idle; waking takes about 1 minute. A redeploy after the env change was also in progress (`x-render-routing: no-deploy`).
- **Fix (recommended):** UptimeRobot hitting `/api/health` every 5–10 min.

### B20. CARTO tiles said "API KEY REQUIRED"

- **Root cause:** a CARTO policy change.
- **Fix:** Esri World Street Map tiles, with the CSP `img-src` updated.

### B21. The attribution wrapped over the phone buttons

- **Fix:** a shorter attribution string.

### B22. Review UI issues

- **Guest card:** it covered the panel's ✕. Fix: hide it while a sighting is open, and move it to the bottom on phones.
- **Shared link:** it didn't zoom in. Fix: `linkedId` plus `FocusOn` with `zoomIn`.
- **Duplicate title** in the bottom sheet. Fix: the title is now "Sighting".
- **One title for every tab.** Fix: `usePageTitle`.
- **No leaderboard link** on phones. Fix: a trophy icon in the header.

### B23 (found while writing this archive, not fixed). Jobs still queued without an ML URL

See PROJECT_MEMORY §11.

### B24 (found while writing this archive, not fixed). Votes on hidden sightings

`lockSighting` doesn't filter on `hidden_at`.

---

## Failed or replaced approaches

| Approach                               | Replaced by                      | Why                        |
| -------------------------------------- | -------------------------------- | -------------------------- |
| BioCLIP for the wildlife check         | CLIP ViT-B-32                    | Misclassified non-wildlife |
| BullMQ repeatable maintenance job      | `setInterval`                    | Upstash quota              |
| Global limit 300 / 15 min              | 1000                             | Map panning, shared wifi   |
| OSM default tiles                      | Esri                             | Mixed-script labels        |
| CARTO Voyager                          | Esri                             | Needs a key now            |
| Pin popup on the main map              | Side panel or bottom sheet       | User request               |
| 2,000 random demo sightings            | 150 at hotspots                  | Looked fake                |
| 83 Chandigarh species                  | 349 India-wide                   | Users in other cities      |
| VPS deployment (Option A)              | Free managed services            | "keep everything free"     |
| Hugging Face Docker Space              | No ML in production (for now)    | Paywall                    |
| `wildlife-api.onrender.com` assumption | `wildlife-api-2bjq.onrender.com` | Render added a suffix      |

---

## Performance improvements

- **Server-side clustering:** one grouped query instead of thousands of points (~35 ms for 2,000).
- **GIST indexes** on both location columns; the bbox `&&` and `ST_DWithin` use them, and KNN `<->` for nearest.
- **A composite `(created_at DESC, id DESC)` index** matching the cursor.
- **A cached text-embedding matrix** in the ML service, so each request only encodes the image (0.14 s).
- **Model-sized images:** a 512 px JPEG from Cloudinary for the model; 600×450 thumbnails for the lists.
- **Bundle:** lazy pages took it from 600 KB to 265 KB; `/assets` is cached as immutable.
- **Client caching:** TanStack `staleTime` of 30 s; `keepPreviousData` on map queries (no flicker); debounced viewport (300 ms) and search (200 ms); date filters rounded to whole days so cache keys stay stable.
- **Fewer Redis commands:** worker `drainDelay` and `stalledInterval`; lazy connections.
- **Tests:** bcrypt drops to 4 rounds.

## Security hardening timeline

1. **Phase 1:** bcrypt; httpOnly Strict cookie with a path; rotation with reuse detection; the same error for both login failures; the login rate limit.
2. **Phase 2:** upload signature check; folder check; unique photo; sensitive rounding; EXIF stripping.
3. **Phase 3:** `public_location` closes the search leak.
4. **Phase 4:** ML host allowlist, size cap, no redirects; the upload signature is checked again before queueing.
5. **Phase 6:**
   - rate limits everywhere, `trust proxy` and the body limit
   - production env checks; log redaction by design
   - request ids; reports and admin, with the role read from the database
   - the ML API key with constant-time compare
   - the CSP and security headers on Vercel; helmet on the API
6. **Post-6:** HTML escaping on share pages; no location in previews.

---

## Deployment log (24 Nov 2026)

1. **GitHub:** a private repo was created and pushed. `.env` was not committed.
2. **Neon:**
   - A project in AWS Singapore with Postgres 17.
   - Both URLs (pooled with `-pooler`, and direct) were copied.
   - From PowerShell, with `$env:DATABASE_URL` set to the direct URL, `pnpm db:migrate` and `pnpm db:seed` were run.
   - The first try failed because the placeholder brackets had been typed (B16). The second try worked.
   - The env var was removed afterwards so local commands couldn't hit production.
3. **Upstash:** the user asked "i have to create database?". Yes: Create Database, free plan, AWS Singapore, no read regions, and copy the **TCP `rediss://`** URL (not REST).
4. **Hugging Face:** "sdk docker takes money. it is not free". Skipped, and the user chose option C.
5. **Render:**
   - New → Blueprint read `render.yaml`. The DATABASE_URL (pooled), REDIS_URL and Cloudinary keys were filled in. The ML values were left empty, and CLIENT_URL got a placeholder.
   - The service came up as `https://wildlife-api-2bjq.onrender.com`. The health check showed the Neon database (PostGIS) and Redis connected.
   - The assistant updated `vercel.json` and committed the change (`095fdf4`).
6. **Vercel:**
   - It offered a "Services" multi-app import with an agent prompt. The user was told to ignore it and set the Root Directory to `client` (preset Vite).
   - It deployed to `https://wildlife-sighting.vercel.app`.
   - The assistant checked that the home page, About page and og.png loaded and that `/api/species?q=tiger` worked through the rewrite.
7. **Fix-ups:**
   - `VITE_SITE_URL` was set on Vercel and the site redeployed.
   - `CLIENT_URL` was set on Render.
   - Both were verified: og:image now uses the real domain, and the API reports the right client URL.
8. **Step 8 (the user's tasks):**
   - sign up on the live site
   - post a real sighting (the sambar exists live)
   - check the side panel and Share
   - `pnpm make-admin` with the pooled URL (not confirmed)
9. **Steps 9–10, recommended:**
   - UptimeRobot on `https://wildlife-sighting.vercel.app/api/health` every 5 min
   - the GitHub `DATABASE_URL` secret (direct URL) for backups
   - neither is confirmed

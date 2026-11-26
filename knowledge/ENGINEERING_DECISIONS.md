# Engineering Decision Register

Decisions are listed in the order they were made. Each one has the same fields:

- **Problem:** what needed solving
- **Choice:** what was picked
- **Why:** the reason for picking it
- **Alternatives:** what else was considered, and why it was rejected
- **Trade-offs:** what the choice costs
- **Files:** where it lives in the code
- **Still valid?:** whether it still holds
- **Revisit if:** what would justify changing it

"Approved" means the user approved it in the conversation. Decisions that were proposed but never built are included.

---

## Phase 0: Setup (23 Nov)

### D01. Monorepo with pnpm workspaces

- **Problem:** three apps (client, api, ml) need to share tooling.
- **Choice:** one repo with pnpm 12 workspaces (`client`, `api`). `ml` is a plain folder because it's Python.
- **Why:** pnpm was already installed and is fast. It uses one lockfile, and the root scripts fan out with `--filter`.
- **Alternatives:**
  - npm workspaces: slower, and its hoisting rules are messier.
  - Separate repos: more overhead for one person.
- **Trade-offs:** pnpm 12 blocks dependency build scripts by default, so they have to be allowed explicitly (`allowBuilds`).
- **Files:** `package.json`, `pnpm-workspace.yaml`.
- **Still valid?:** ✅
- **Revisit if:** never, at this size.

### D02. Express (not NestJS)

- **Problem:** choosing a backend framework.
- **Choice:** Express 5 with hand-made module folders (`modules/<feature>/<x>.routes.ts` + `.service.ts`).
- **Why:** simple, and it shows how the pieces fit together, which suits a learning project. Express 5 handles async errors natively.
- **Alternatives:** NestJS: more structure (decorators, dependency injection), but more to learn and more boilerplate.
- **Trade-offs:** conventions are kept by hand; there is no built-in DI or validation pipe.
- **Files:** `api/src/app.ts`, `modules/*`.
- **Still valid?:** ✅
- **Revisit if:** a team grows or the module count explodes.

### D03. Drizzle ORM (not Prisma or Knex)

- **Problem:** the project needs typed queries and migrations, including PostGIS columns.
- **Choice:** Drizzle 0.45 with drizzle-kit migrations and a custom `geographyPoint` type.
- **Why:** it supports custom column types, its queries stay close to SQL, the `sql` tag makes raw PostGIS easy, and it generates real SQL files.
- **Alternatives:**
  - Prisma marks PostGIS columns `Unsupported`, so every spatial read and write would be raw SQL.
  - Knex has plain SQL migrations but no types.
- **Trade-offs:**
  - drizzle-kit quotes custom types wrongly, so migrations need a hand fix (D16).
  - The EWKB decoder had to be written by hand.
- **Files:** `api/src/db/*`, `drizzle.config.ts`.
- **Still valid?:** ✅
- **Revisit if:** Drizzle gains native PostGIS support (simplify then).

### D04. Tables arrive with the phase that needs them

- **Problem:** whether to create the whole data model up front.
- **Choice:** migration 0000 only runs `CREATE EXTENSION postgis`; later migrations add tables phase by phase.
- **Why:** each phase stays self-contained and reviewable, and there's no speculative schema.
- **Alternatives:** design the full schema in Phase 0.
- **Trade-offs:** later phases needed backfill migrations (0003, 0005).
- **Files:** `migrations/`.
- **Still valid?:** ✅

### D05. Docker Compose for local Postgres+PostGIS and Redis

- **Problem:** a reproducible local database with PostGIS.
- **Choice:** `postgis/postgis:16-3.4` and `redis:7-alpine`, with healthchecks and named volumes. An init script creates `wildlife_test`.
- **Why:** one command brings everything up, and the versions are pinned.
- **Alternatives:** installing Postgres and PostGIS natively on Windows, which is painful.
- **Trade-offs:** Docker must be running (the container once stopped overnight). The init script only runs the first time the volume is created.
- **Files:** `docker-compose.yml`, `docker/postgres/init/`.
- **Still valid?:** ✅

### D06. A single root `.env`, validated with Zod, loaded with `process.loadEnvFile`

- **Problem:** configuration shared by Compose, the API, drizzle-kit and the tests.
- **Choice:** one `.env` at the repo root, read with Node's built-in `process.loadEnvFile`, validated with Zod at startup. The process exits if it's invalid.
- **Why:** fail fast, typed config, no dotenv dependency.
- **Alternatives:** dotenv, or a separate `.env` per app.
- **Trade-offs:** needs Node 21+, and each tool must find `../.env` itself.
- **Files:** `api/src/config/env.ts`.
- **Still valid?:** ✅

### D07. LF line endings in `.gitattributes`

- **Problem:** Git on Windows converted files to CRLF, which made `prettier --check` fail.
- **Choice:** `* text=auto eol=lf`.
- **Files:** `.gitattributes`.
- **Still valid?:** ✅

### D08. CI from day one

- **Choice:** a GitHub Actions workflow running lint and typecheck, later tests (with PostGIS and Redis services) and an ML job.
- **Why:** catches breakage on every push.
- **Files:** `.github/workflows/ci.yml`.
- **Still valid?:** ✅

### D09. Human-style commits with no AI attribution (user preference)

- **Choice:** messages like "added …" / "fixed …" in lowercase, no conventional prefixes, no Co-Authored-By lines.
- **Why:** the user asked so the history looks human-written.
- **Still valid?:** ✅ (standing rule)

---

## Phase 1: Auth (23 Nov)

### D10. Short-lived JWT access token in memory, plus a rotating opaque refresh token in an httpOnly cookie

- **Problem:** sessions that survive reloads without exposing tokens to XSS, and that support real logout.
- **Choice:**
  - Access: an HS256 JWT valid for 15 minutes, signed with `jose`, kept in a JS module variable.
  - Refresh: 32 random bytes (base64url), stored only as a SHA-256 hash, sent in a cookie with `httpOnly`, `SameSite=Strict`, `Secure` in production and `path=/api/auth`. Valid 30 days.
  - **The refresh token rotates on every use, and reuse is detected:** a revoked token showing up again revokes all of the user's sessions.
- **Why:** this is the standard SPA pattern. localStorage can be read by XSS. The cookie's path limits where it is sent, and Strict stops CSRF.
- **Alternatives:**
  - JWT in localStorage: rejected, readable by XSS.
  - Server sessions only, in a sessions table with a cookie on every request: simpler, but not the JWT the roadmap asked for.
  - Refresh token as a JWT: pointless, since it is checked against the database anyway.
- **Trade-offs:**
  - On reload, the client needs an `/auth/refresh` call before it knows the user (a loading state).
  - Same-origin is required for Strict cookies, which forced D35.
- **Files:** `lib/tokens.ts`, `modules/auth/*`, `client/src/lib/api.ts`, `auth/AuthProvider.tsx`.
- **Still valid?:** ✅
- **Revisit if:** the API moves to a different site than the frontend. You'd need `SameSite=None; Secure` plus CSRF protection.

### D11. Refresh tokens stored in Postgres, not Redis

- **Choice:** a `refresh_tokens` table.
- **Why:** durable, and joinable with users. Revoked rows are needed for reuse detection.
- **Alternatives:** Redis with a TTL. Faster, but it adds a dependency on Redis for auth, and the data could be evicted.
- **Trade-offs:** rows pile up, so a cleanup job was needed (D25).
- **Still valid?:** ✅

### D12. Logout deletes the row, not revokes it

- **Why:** a stale cookie used after logout should be "unknown", not treated as theft, which would kill the user's other sessions.
- **Files:** `auth.service.endSession`.
- **Still valid?:** ✅

### D13. Atomic claim on refresh

- **Problem:** two tabs refreshing at once.
- **Choice:** `UPDATE ... WHERE id=? AND revoked_at IS NULL RETURNING`. The loser of the race is treated as reuse. On the client, one shared in-flight refresh promise means a single tab never races itself.
- **Still valid?:** ✅
- **Revisit if:** multiple tabs often log each other out. You'd add a short grace window.

### D14. Login by email only; identical errors; constant-time miss

- **Choice:**
  - The same message for an unknown email and a wrong password.
  - A dummy bcrypt comparison when the email doesn't exist.
  - Login with email only, not username.
- **Why:** prevents account enumeration.
- **Alternatives:** email or username login. More flexible, and more surface.
- **Still valid?:** ✅

### D15. bcryptjs with cost 12; Vitest + Supertest against a separate test DB; early login rate limit

- **bcryptjs over bcrypt:** pure JS, so there's no native build on Windows. It is the same algorithm.
- **Tests:** auth is where silent bugs cost the most. A separate database protects the dev data.
- **Login rate limit (10 per 15 min):** added in Phase 1 instead of waiting for Phase 6, because it's cheap.
- **Still valid?:** ✅

---

## Phase 2: Sightings core (24 Nov)

### D16. Custom `geography(Point, 4326)` column type; fix the generated SQL by hand

- **Problem:** Drizzle has no PostGIS type.
- **Choice:** `customType` with `toDriver` = `ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography` and `fromDriver` = a hand-written hex EWKB decoder.
- **Why geography, not geometry:** distances and `ST_DWithin` come out in **metres** on the globe, which is exactly what "near me" needs.
- **Alternatives:**
  - `geometry(Point, 4326)`: distances in degrees, so you'd need casts or a projection.
  - Two float columns: no spatial index, and no clustering functions.
- **Trade-offs:** drizzle-kit wraps the type in quotes. This was fixed by hand in 0002 and 0007 and documented in the README.
- **Files:** `db/geography.ts`.
- **Still valid?:** ✅

### D17. Cloudinary with signed direct uploads (not S3/R2, not uploading through the API)

- **Problem:** photo storage, thumbnails, and keeping big uploads off the API.
- **Choice:**
  1. The browser asks the API for a signature.
  2. It uploads straight to Cloudinary.
  3. It sends `{publicId, version, signature}` to the API.
  4. The API recomputes Cloudinary's response signature to prove the upload is genuine, and requires the `wildlife/sightings/` folder.
  5. All delivery goes through URL transformations (resize, auto format and quality, strip metadata).
- **Why:**
  - The free tier is generous (about 25 GB).
  - On-the-fly thumbnails, smart-crop share images and model-sized images come from the same file.
  - The image never touches our server.
- **Alternatives:**
  - Cloudflare R2: 10 GB free, but no resizing, so we'd make thumbnails ourselves.
  - S3: costs money, and the same thumbnail problem.
  - Multipart upload through Express: doubles the bandwidth and memory, and the free host is weak.
- **Trade-offs:**
  - A vendor dependency.
  - Uploads that are never posted stay forever (D27).
  - The API key needs "create" permission. This bit the user once.
- **Files:** `lib/storage.ts`, `client/src/lib/photo.ts`.
- **Still valid?:** ✅

### D18. Resize in the browser to 2048 px JPEG (strips EXIF)

- **Why:**
  - **Privacy:** the canvas re-encode drops the GPS data.
  - Smaller uploads.
  - It stays under Cloudinary's 10 MB free limit.
- **Trade-offs:** HEIC can't be decoded in Chrome, so the original is uploaded and the code relies on Cloudinary's metadata stripping.
- **Still valid?:** ✅

### D19. Read the location and time from EXIF; fall back to a pin on a map

- **Choice:** `exifr` in the browser, plus a Leaflet LocationPicker brought in during Phase 2 (not waiting for Phase 3).
- **Alternatives:** a "use my location" button with number inputs until Phase 3.
- **Still valid?:** ✅

### D20. "Not sure" sightings allowed (`species_id` NULL, Needs ID)

- **Why:** it lowers the barrier to posting, and the community identifies the animal later.
- **Still valid?:** ✅

### D21. Sensitive-location rounding from Phase 2, on a 0.03° grid

- **Choice:** sensitive species show a point snapped to a ~3 km grid to everyone except the poster. The same spot always lands in the same cell, so the spot can't be found by averaging.
- **Why from Phase 2:** that is the first phase where the API returns locations.
- **Alternatives:**
  - Random jitter: repeated posts average out to the true spot. Rejected.
  - Hiding the location entirely: less useful.
  - A per-species radius: more complex.
- **Files:** `sightings.service.publicLocationFor`.
- **Still valid?:** ✅

### D22. Cursor pagination on (created_at, id), with ms-precision timestamps

- **Choice:** a base64url cursor of `createdAt|id`, a row-value comparison, and `limit + 1`. `created_at` is `timestamptz(3)`.
- **Why:**
  - Stable under inserts and fast at any depth, unlike OFFSET.
  - Millisecond precision so the cursor round-trips through a JS Date. Postgres' default microseconds would break the comparison.
- **Alternatives:** OFFSET/LIMIT.
- **Still valid?:** ✅

### D23. TanStack Query for server state

- **Choice:** introduced in Phase 2, when there was real data (Phase 1 used plain fetch).
- **Why:** caching, infinite queries, mutations with invalidation, and polling.
- **Alternatives:** Redux Toolkit Query, SWR, or hand-written state.
- **Still valid?:** ✅

---

## Phase 3: Map (24 Nov)

### D24. The `public_location` column: all public searches run on it

- **Problem:** rounded _responses_ aren't enough, because area and radius _searches_ on the exact point leak it (shrink the box, triangulate with circles).
- **Choice:** a second geography column holding the rounded point for sensitive species and the exact point for others. It has its own GIST index. Every public search uses it. It is recomputed when the species changes (votes). The exact `location` is used only for the owner's view and for challenge counting.
- **Alternatives:** none safe. Filtering in the app after searching would still leak through result counts.
- **Trade-offs:** two columns to keep consistent (always written together through `publicLocationFor`).
- **Files:** schema, migration 0003, `sightings.service`, `identifications.service`.
- **Still valid?:** ✅ (strongly)
- **Revisit if:** never.

### D25. Server-side grid clustering with PostGIS

- **Choice:** `GROUP BY ST_SnapToGrid(public_location::geometry, 360/2^zoom/4)`. It returns clusters (count, centroid, extent) and single sightings. Zoom 17 and above returns raw points (max 500).
- **Why:** the browser never downloads thousands of points, and it is one indexed query (~35 ms for 2,000 points).
- **Alternatives:** client-side `leaflet.markercluster` with up to ~500 points per view. Less code, but it stops scaling at a few thousand points.
- **Trade-offs:**
  - Cells are fixed grids, so a cluster can split at a cell border.
  - Pins at exactly the same point need client-side stacking (D40).
- **Files:** `getMapView`, `SightingsMap.tsx`.
- **Still valid?:** ✅

### D26. The map is the home page; all state lives in the URL

- **Choice:** `/` is the map. `lat`, `lng`, `z`, the filters and `s` (the open sighting) live in the query string. Viewport changes use `replace`; opening a sighting pushes.
- **Why:** shareable links, a working Back button, and no hidden state.
- **Still valid?:** ✅

### Other Phase 3 choices

- **Filter set:** group chips (including "unknown"), species, and date presets (any, week, month, year, custom).
- **Markers:** coloured by group, with a dashed ring for approximate locations.
- **Demo data script:** for testing clustering and EXPLAIN.
- **Near me:** `ST_DWithin` plus `<->` KNN ordering. The position is sent only as query params and never stored.
- **Debounce:** 300 ms after `moveend`.

---

## Phase 4: ML (24 Nov)

### D27. BioCLIP zero-shot on the CPU

See ML_DEEP_DIVE §2.

- **Alternatives:** an ImageNet model (few Indian species, needs label mapping), or training our own (no GPU).
- **Still valid?:** ✅ (its accuracy is the known trade-off).

### D28. Suggest while the user fills in the form: a BullMQ job plus polling

- **Choice:** POST queues a job (with a sha1(publicId) job id, so it's idempotent) and returns 202 with the jobId. The client polls every 1 s for up to 30 s. Results are kept for 1 h.
- **Why:** the suggestion is ready by the time the user reaches the species field, and the HTTP request never waits on the model.
- **Alternatives:**
  - Classify only after posting and show it on the detail page: simpler, but less useful.
  - A synchronous HTTP call to the ML service: ties up a request for seconds, with no retries.
  - Server-sent events or WebSockets instead of polling: more moving parts.
- **Trade-offs:** polling costs a request per second for each user who is posting.
- **Still valid?:** ✅

### D29. Worker inside the API process

- **Why:** nothing extra to deploy, and Render's free tier allows one service. The worker is in its own file so it can be split out later.
- **Alternatives:** a separate worker process or service.
- **Revisit if:** inference moves into the worker, or the API scales to several instances.
- **Still valid?:** ✅

### D30. Stateless ML service with a host allowlist

- **Choice:** the species list is sent with each request, the text embeddings are cached by a hash of the list, and the service only fetches https images from `res.cloudinary.com`.
- **Why:** no database coupling, and SSRF-safe.
- **Still valid?:** ✅

### D31. The model is a hint, never a vote: a separate `ml_suggestions` table

- **Why:** keeps the community's answer honest, and makes it possible to measure the model against the community (the accuracy stat).
- **Still valid?:** ✅

### D32. Don't retry 4xx from the ML service (UnrecoverableError)

- **Why:** a bad image fails the same way every time. This was changed from the approved plan after seeing a 422 retried three times.
- **Still valid?:** ✅

### D33. Clean up expired refresh tokens only; skip unused-upload cleanup

- **Why:**
  - Revoked-but-valid tokens are needed for reuse detection.
  - Cloudinary's 25 GB won't fill at campus scale.
- **Planned, not built:** a job to clean up unused uploads.
- **Revisit if:** storage passes ~50% of the quota.

---

## Phase 5: Community (24 Nov)

### D34. Cut likes, follows, feed and notifications

- **Why:** medium scale. The core loop is post → identify → verify.
- **Status:** 📋 not built.
- **Revisit if:** there are enough active users to need social features.

### D35. The Verified rule: ≥2 votes and ≥⅔ share; the poster's pick counts; ties go to the earliest species

- **Choice:** recount everything inside a transaction with `SELECT … FOR UPDATE` on the sighting. Update `species_id`, `status` and `public_location` together.
- **Why:**
  - A single person can't verify their own sighting.
  - Two people agreeing is enough at small scale.
  - Two thirds tolerates one dissenter in three.
  - The row lock prevents lost updates when votes arrive together.
- **Alternatives:**
  - iNaturalist's "research grade" (more than ⅔ agreement plus a minimum of 2 identifiers): similar.
  - Weighting by reputation: too complex.
- **Still valid?:** ✅

### D36. Leaderboard, badges and life list computed with SQL on read

- **Choice:**
  - Weekly board: a CTE plus `rank()`, Mon–Sun in IST, distinct species then sightings.
  - Badges: rules over aggregate counts.
  - Life list: `GROUP BY` species.
- **Why:** always correct when sightings are deleted, hidden or re-identified. Nothing to keep in sync.
- **Alternatives:** a Redis sorted set (the roadmap's suggestion): good practice at scale, but it has to be updated on every post, delete and ID change.
- **Revisit if:** the leaderboard query gets slow (tens of thousands of weekly sightings).
- **Still valid?:** ✅

### D37. The life list counts any sighting with a species, with a ✓ for verified ones

- **Alternatives:** count verified sightings only. Stricter, but discouraging early on.
- **Still valid?:** ✅

---

## Phase 6: Polish and launch (24 Nov)

### D38. No PWA (user decision)

- "this is just a website."
- **Status:** ❌ dropped.

### D39. Rate limits everywhere, in memory, keyed per user when known

- **Choice:** a global 1000 per 15 min (the plan said 300; raised because map panning and shared campus wifi would hit it), plus per-action limits.
- **Why in memory:** there's one process.
- **Alternatives:** a Redis store (needed with multiple instances; costs Upstash commands).
- **Trade-offs:** the limits reset on restart. The global limiter keys only by IP, since it runs before auth.
- **Still valid?:** ✅ at this scale.

### D40. Stack same-spot pins on the client

- **Choice:** group by identical lat/lng (6 decimals) into a numbered dashed marker with a list popup.
- **Why:** server clusters can't split points that are identical.
- **Still valid?:** ✅

### D41. Lazy-load the map pages

- **Choice:** `React.lazy` for the Map, Detail, New and Challenge pages. Leaflet CSS stays in main.tsx because of CSS ordering.
- **Result:** the main bundle went from 600 KB to 265 KB.
- **Still valid?:** ✅

### D42. Moderation: reports (3 hide an item) plus an admin queue, and the "not wildlife" flag

- **Choice:**
  - One report per person per item.
  - 3 open reports set `hidden_at`.
  - Admins restore (which resolves the reports) or delete.
  - The model's flag only sends a sighting to the queue; it never blocks the post.
  - The role column is set by a CLI script.
- **Alternatives:**
  - Reports only.
  - Adding an NSFW model (+350 MB RAM).
  - Blocking flagged photos (would reject blurry real birds).
- **Still valid?:** ✅

### D43. A second model for the wildlife check (CLIP ViT-B-32, threshold 0.9)

- **Problem:** BioCLIP can't tell non-wildlife apart (reindeer → "people").
- **Measured:** on 60 field photos, 1 false flag.
- **Alternatives:** BioCLIP with extra labels (failed in testing).
- **Trade-offs:** +600 MB RAM. It can be turned off with `WILDLIFE_CHECK=off`.
- **Still valid?:** ✅

### D44. Structured logging with request ids; a crash screen that reports back

- **Choice:**
  - pino + pino-http.
  - `X-Request-Id` kept or generated.
  - The id returned with 500s and shown to users as "ref".
  - An ErrorBoundary that POSTs to `/api/client-errors`.
  - The ML logs use the same id.
- **Alternatives:** Sentry's free tier (📋 optional).
- **Still valid?:** ✅

### D45. Campus challenges as a circle and a date range, scored like the weekly board

- **Choice:** `challenges(center, radius_m, starts_at, ends_at)`, with `ST_DWithin` on the **exact** location so sensitive species count, but only totals and names are returned. Challenges are created with a CLI script; IST whole days, with the end day included.
- **Alternatives:**
  - A drawn boundary polygon: harder to set up.
  - Counting verified sightings only: fairer, but slow to move.
- **Still valid?:** ✅

### D46. Hosting: free managed services (Option B) instead of a VPS (Option A)

- **Problem:** where to deploy, given the ML service needs ~1.5 GB of RAM.
- **Assistant's pick, Option A:** one €4–6/month VPS with Docker Compose and Caddy. One origin, nothing sleeps, about 2.1 GB of the 4 GB used.
- **User's choice, Option B:** Vercel + Render + Neon + Upstash + Hugging Face + Cloudinary, all free.
- **Why:** "we have to keep everything free."
- **Alternatives:** Oracle Cloud Always Free, which could run Option A for free.
- **Trade-offs:**
  - Five dashboards.
  - Cold starts (Render sleeps after 15 min).
  - The Redis command quota.
  - The ML hosting turned out not to be free (D50).
- **Files:** `render.yaml`, `client/vercel.json`, `ml/Dockerfile`, `backup.yml`.
- **Still valid?:** ✅ for the web parts; 🟠 for ML.

### D47. Same origin in production through Vercel rewrites

- **Choice:** Vercel rewrites `/api/*` and `/s/:id` to Render.
- **Why:** the existing Strict cookie, the CSP `connect-src 'self'` and the no-CORS setup all keep working unchanged.
- **Alternatives:** calling Render directly, which would need `SameSite=None` and CORS credentials, plus CSRF protection.
- **Trade-offs:** an extra proxy hop (`TRUST_PROXY=2`) and a little latency.
- **Still valid?:** ✅

### D48. BullMQ tuned for Upstash's free quota

- **Choice:**
  - Worker `drainDelay: 60` and `stalledInterval: 5 min`.
  - The maintenance job uses `setInterval` (plus a run on start) instead of a BullMQ repeatable job, which would keep the worker polling every ~10 s.
  - The queue and the health Redis client are lazy.
- **Why:** 500K commands a month is ~11.5 per minute on average. Default BullMQ idle polling could use most of that.
- **Still valid?:** ✅
- **Revisit if:** you move to self-hosted Redis.

### D49. Migrations run automatically on every API start in production

- **Choice:** `start` = `node dist/db/migrate.js && node dist/index.js`, using drizzle-orm's runtime migrator.
- **Why:** no manual migration step on deploy, and drizzle-kit isn't needed in production.
- **Trade-offs:** a bad migration blocks startup (which is safe).
- **Still valid?:** ✅

### D50. Nightly backup as a GitHub Actions artifact

- **Choice:** `pg_dump` in `postgres:17-alpine`, custom format, kept 7 days. The repo **must be private**.
- **Alternatives:** Neon's own point-in-time restore (limited on the free plan), or Backblaze B2.
- **Status:** 🟡 the secret isn't confirmed as set.

---

## Post-Phase-6 changes (24 Nov)

### D51. India-wide: 349 species with descriptions written by the assistant

- **Why:** friends live in other cities.
- **Trade-off:** BioCLIP accuracy dropped from 92/95% to 81/91% (top-1/top-3) with the longer list.
- **Descriptions:** written by hand, avoiding Wikipedia's licence and download problems.
- **The starting view:** all of India, then the visitor's location if they allow it.
- **Still valid?:** ✅

### D52. 150 demo sightings at real hotspots in 5 cities

- **Why:** 2,000 random points looked fake. `--count` still lets you test clustering.
- **Still valid?:** ✅

### D53. A side panel or bottom sheet instead of the pin popup, with `?s=<id>`

- **Why:** the user wanted an Everglades-style panel with a description. The full page is kept.
- **Alternatives:** keep the popup and add a "Details" button.
- **Still valid?:** ✅

### D54. Share links `/s/:id` served by the API with OG tags and a meta refresh

- **Problem:** an SPA's index.html has the same preview for every URL, and X and WhatsApp bots don't run JavaScript.
- **Choice:** a tiny server-rendered HTML page per sighting with escaped OG/Twitter tags, a Cloudinary 1200×630 image, no location, and a meta refresh to the real page.
- **Alternatives:** site-wide preview only, or server-side rendering for the whole app.
- **Still valid?:** ✅

---

## Deployment and review (24–25 Nov)

### D55. Launch without the ML service (option C), then Oracle Always Free (option B) later

- **Problem:** Hugging Face Docker Spaces need PRO.
- **Alternatives:**
  - A. Rewrite as a Gradio app on ZeroGPU (daily GPU-minute limits).
  - B. Oracle Always Free (no code changes).
  - C. Launch without ML.
- **Choice:** C now, B later.
- **Status:** 📋 Oracle not started.

### D56. Vercel Root Directory = `client`, not Vercel "Services"

- **Why:** Vercel functions start and stop per request, so they can't host the long-running API with its BullMQ worker and Redis connection. The API stays on Render.

### D57. Esri World Street Map tiles

- **Problem:** OSM's default tiles label each country in its local script (Urdu, Chinese, Tibetan), which looked messy.
- **Tried:** CARTO Voyager. It now needs an API key and showed "API KEY REQUIRED".
- **Choice:** Esri World Street Map (English labels, free with attribution). The attribution is shortened so it doesn't wrap on phones, and `img-src` was added to the CSP.
- **Revisit if:** the usage terms or the traffic change. MapTiler or Stadia have free tiers that need keys.

### D58. Review fixes

- Shared links zoom in: z=12 for approximate spots, 14 for exact ones.
- The guest card moves aside while a sighting is open, and sits at the bottom on phones.
- A trophy icon links to the leaderboard in the phone header; the Map link is hidden there.
- The bottom sheet title is "Sighting".
- Every page gets its own tab title (`usePageTitle`).

---

## Decisions discussed but never implemented

| Idea                                                  | Why not (yet)                                         |
| ----------------------------------------------------- | ----------------------------------------------------- |
| Single VPS with Docker Compose + Caddy (Option A)     | The user chose free tiers                             |
| Domain name (₹100–900/yr) or DuckDNS                  | Not needed; the vercel.app subdomain is used          |
| `docker-compose.prod.yml`, a `Caddyfile`, `deploy.sh` | Only part of Option A                                 |
| Swappable tile URL setting                            | The tile host was changed in code instead (BaseTiles) |
| Sentry                                                | Optional; not needed yet                              |
| Cleanup of unused uploads                             | The quota is fine                                     |
| Likes, follows, feed, notifications                   | Medium scale                                          |
| PWA                                                   | User decision                                         |
| NSFW model                                            | RAM; reports cover it                                 |
| Redis sorted-set leaderboard                          | SQL is simpler and always correct                     |
| Hugging Face ZeroGPU rewrite                          | Not chosen                                            |
| Oracle Always Free ML host                            | Planned next                                          |
| A separate worker process                             | Not needed at this scale                              |
| Skip queueing when the ML URL isn't set               | Found while writing this archive; worth doing         |

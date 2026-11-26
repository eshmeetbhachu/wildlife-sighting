# Backend Deep Dive (`api/`)

Every file in the Express API: what it does and why. Code excerpts are quoted from commit `7ac85d4`. Status marks: ✅ verified · 🟡 implemented, not verified · 🟠 partial.

---

## 1. Entry points and process lifecycle

### `api/src/index.ts`

```ts
const server = app.listen(env.API_PORT, () => logger.info(`API running on port ${env.API_PORT}`));
const stopJobs = startJobs();

async function shutdown() {
  server.close();
  await stopJobs();
  process.exit(0);
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
```

- **One process does everything:** it serves HTTP and runs the BullMQ worker and the maintenance timer.
- **Graceful shutdown:**
  - `SIGINT` (Ctrl+C) and `SIGTERM` (sent by Render on redeploy) stop new connections, close the worker (letting the current job finish) and close the queue.
  - `process.once` is used so a second Ctrl+C kills the process immediately.
- **`app.ts` is separate from `index.ts`** so the tests can import `app` and run it with supertest without opening a port or starting workers.

### Scripts (`api/package.json`)

| Script             | Command                                                                                                                                   | Purpose                                                          |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `dev`              | `tsx watch src/index.ts`                                                                                                                  | Restarts on save                                                 |
| `build`            | `tsc -p tsconfig.build.json`                                                                                                              | Emits `dist/`                                                    |
| `start`            | `node dist/db/migrate.js && node dist/index.js`                                                                                           | Production: migrate, then serve                                  |
| `typecheck`        | `tsc --noEmit`                                                                                                                            | Includes tests                                                   |
| `db:generate`      | `drizzle-kit generate`                                                                                                                    | Diffs schema.ts against snapshots and writes a new SQL migration |
| `db:migrate`       | `drizzle-kit migrate`                                                                                                                     | Applies migrations (dev tool)                                    |
| `test`             | `vitest run`                                                                                                                              |                                                                  |
| `db:seed`          | `tsx src/db/seed/index.ts`                                                                                                                | Upserts the 349 species                                          |
| `db:seed:demo`     | `tsx src/db/seed/demo.ts`                                                                                                                 | 150 fake sightings (`--count N`, `--clear`)                      |
| `make-admin`       | `tsx src/scripts/make-admin.ts <username> [--remove]`                                                                                     |                                                                  |
| `challenge:create` | `tsx src/scripts/create-challenge.ts --slug … --title … --lat … --lng … --radius … --start YYYY-MM-DD --end YYYY-MM-DD [--description …]` | Upserts by slug                                                  |

**ES modules:** both `package.json` files have `"type": "module"`, and TS uses `module: NodeNext`. That is why every relative import ends in **`.js`** even though the source file is `.ts`: Node resolves the emitted file. Top-level `await` is used in the scripts.

---

## 2. Configuration: `api/src/config/env.ts` ✅

1. **It finds the root `.env`** with `fileURLToPath(new URL('../../../.env', import.meta.url))`. That path works from both `src/config/` and `dist/config/`.
2. **It loads the file with `process.loadEnvFile`**, which is built into Node 21+, so no `dotenv` is needed. It does this only if the file exists, since Render and CI have no `.env`.
3. **It validates `process.env` with a Zod object.**
   - `z.coerce.number()` turns strings into numbers.
   - `.default()` supplies defaults.
   - `z.url()` checks URLs.
   - `JWT_ACCESS_SECRET` must have `.min(32)`.
4. **It adds production checks with `superRefine`:** placeholder Cloudinary values (`your-cloud-name`, etc.) are rejected, and `CLIENT_URL` must start with `https://`.
5. **If validation fails**, it prints `z.flattenError(error).fieldErrors` and calls `process.exit(1)`, so the API fails fast at startup instead of crashing later.
6. **It exports `env`**, which is fully typed: `env.API_PORT` is a `number`, and `env.NODE_ENV` is the union `'development' | 'test' | 'production'`.

**Gotcha:**

- `ML_SERVICE_URL` has a default (`http://localhost:8000`). Leaving it unset in production falls back to localhost.
- Setting it to an empty string fails validation, because `""` is not a URL.

`api/drizzle.config.ts` and `api/vitest.config.ts` load `../.env` the same way, because those tools run from the `api/` folder.

---

## 3. Database access

### `api/src/db/client.ts`

```ts
export const pool = new pg.Pool({ connectionString: env.DATABASE_URL });
export const db = drizzle(pool, { schema });
```

- **The pool:** one `pg.Pool` per process. Every query borrows a connection and returns it.
- **Neon:** production uses Neon's _pooled_ URL (PgBouncer). Short-lived connections suit it.
- **`{ schema }`:** gives the relational API typed access. It is mostly unused; the code uses the SQL-like builder.

### `api/src/db/geography.ts`: the custom PostGIS type ✅

Drizzle has no built-in `geography` type, so `customType` defines one:

- `dataType()` → `'geography(Point, 4326)'`, used when generating migrations.
- `toDriver({lat, lng})` → ``sql`ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography` ``. Note that **longitude comes first**: PostGIS uses (x = lng, y = lat).
- `fromDriver(hex)`: Postgres returns geography as **hex EWKB** (Extended Well-Known Binary). The decoder works through it byte by byte:
  - **byte 0:** byte order (1 = little-endian)
  - **bytes 1–4:** the geometry type, as a uint32. The flag `0x20000000` means an SRID is present.
  - **next 4 bytes:** the SRID, if present. So the coordinates start at offset 9 with an SRID, or 5 without.
  - **then two float64s:** x (lng) and y (lat).

It returns `{ lat, lng }`, so the rest of the code never sees PostGIS formats. More in [DATABASE_DEEP_DIVE.md](DATABASE_DEEP_DIVE.md).

### `api/src/db/migrate.ts` ✅ (runs on every Render start)

Uses `drizzle-orm/node-postgres/migrator`. That is a runtime dependency, so production doesn't need `drizzle-kit`. The SQL files live in `src/db/migrations`. The path `../../src/db/migrations`, taken relative to `import.meta.url`, works from both `src/db/` and `dist/db/`. Applied migrations are tracked in the `drizzle.__drizzle_migrations` table, so re-running is safe.

### `api/src/redis.ts`

`new Redis(env.REDIS_URL, { maxRetriesPerRequest: null, lazyConnect: true })` is used **only by the health check**. `lazyConnect` means no connection opens until the first command. BullMQ makes its own connections (see §8).

---

## 4. Shared library (`api/src/lib/`)

### `errors.ts`

- `class AppError extends Error { status; code; fields? }` is the only kind of error that is thrown on purpose.
- `isUniqueViolation(err)` checks for Postgres error code `23505`, looking at both `err.cause.code` (Drizzle wraps errors) and `err.code`. It is used to turn race conditions on unique constraints into a clean 409.

### `validation.ts`

```ts
export function parse<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const { fieldErrors } = z.flattenError(result.error) as {
      fieldErrors: Record<string, string[]>;
    };
    throw new AppError(400, 'VALIDATION_ERROR', 'Some fields are invalid', fieldErrors);
  }
  return result.data;
}
```

A generic function: the return type is inferred from the schema. Every route calls this.

### `password.ts`

`bcrypt.hash(password, ROUNDS)` uses `ROUNDS` = 12 normally and **4 in tests**, which keeps the suite fast. Each extra round doubles the time. `verifyPassword` = `bcrypt.compare`.

### `tokens.ts`

- `signAccessToken(userId)` signs a JWT with `jose`'s `SignJWT`: `alg HS256`, `sub = userId`, `iat`, `exp = ACCESS_TOKEN_TTL` ('15m'). The secret is `TextEncoder().encode(JWT_ACCESS_SECRET)`.
- `verifyAccessToken(token)` runs `jwtVerify` with `algorithms: ['HS256']`. Pinning the algorithm stops `alg` confusion attacks. Any failure becomes a 401 `INVALID_TOKEN`.
- `createRefreshToken()` = `randomBytes(32).toString('base64url')`. That is 256 bits of randomness. It is **not a JWT**, because it is always checked against the database anyway.
- `hashToken(token)` = SHA-256 hex. Only this hash is stored. SHA-256 is enough here, and bcrypt isn't needed, because the token is already high-entropy random. Slow hashing protects _guessable_ secrets like passwords.

### `storage.ts`: Cloudinary ✅ signing / 🟡 real delete

- `cloudinary.config({... secure: true })`.
- `UPLOAD_FOLDER = 'wildlife/sightings'`, `ALLOWED_FORMATS = 'jpg,png,webp,heic'`.
- `signUpload()` returns the upload URL, the API key, the `timestamp`, `folder` and `allowed_formats`, plus `signature = api_sign_request(params, secret)`. The browser must send **exactly** these signed params, or Cloudinary rejects the upload.
- `isGenuineUpload(publicId, version, signature)`:
  - Cloudinary's upload _response_ includes a signature over `{public_id, version}`, made with our secret. The server recomputes it and compares with `timingSafeEqual`, checking the lengths first.
  - This proves the photo was really uploaded to **our** account and lets the server trust `publicId` without calling Cloudinary.
- `assertGenuineUpload()` also requires the id to start with `wildlife/sightings/`.
- **URL builders.** Every image is served through a transformation, which strips any leftover metadata:
  - `photoUrl`: limit 2048, `quality auto`, `fetch_format auto` (WebP/AVIF where supported).
  - `thumbnailUrl`: 600×450 `fill` with `gravity auto` (smart crop). Demo ids pass the URL through unchanged.
  - `modelImageUrl`: limit 512 JPG for the ML service, since the model resizes to 224 anyway.
  - `shareImageUrl`: 1200×630 fill JPG, the OG card size. It returns null for demo ids.
- `deletePhoto(publicId)` = `uploader.destroy(publicId, { invalidate: true })`, which also clears the CDN cache. It skips `demo/` ids.

### `logger.ts` ✅

- `logger = pino({ level, transport })`:
  - **level:** `silent` in tests, otherwise `LOG_LEVEL`.
  - **transport:** `pino-pretty` in development. Production writes plain JSON lines, which Render's log viewer reads.
- `httpLogger = pinoHttp({...})`:
  - `genReqId` keeps an incoming `x-request-id` that matches `/^[\w-]{8,64}$/` (so nobody can inject junk into the logs), and otherwise makes a `randomUUID()`. It also sets the `X-Request-Id` response header.
  - `autoLogging.ignore` skips `/api/health`, so uptime pings don't flood the logs.
  - `customLogLevel`: 5xx or an error → `error`, 4xx → `warn`, everything else → `info`.
  - **Serializers keep only** `{id, method, url}` from the request and `{statusCode}` from the response. Headers and bodies are never logged, so tokens, cookies and passwords can't leak into the logs.

---

## 5. Middleware (`api/src/middleware/`)

| File               | What it does                                                                                                                                                                                                                                                                              |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `require-auth.ts`  | Reads `Authorization: Bearer <jwt>` and calls `verifyAccessToken`, which sets `req.userId`. With no header → 401 `UNAUTHORIZED`. A bad token → 401 `INVALID_TOKEN`.                                                                                                                       |
| `optional-auth.ts` | Same, but never fails: an invalid token just leaves `req.userId` undefined. Used on public reads that show more to the owner (exact location, `isOwner`).                                                                                                                                 |
| `require-admin.ts` | Goes after `requireAuth`. `isAdmin(req.userId)` reads `users.role` **fresh from the database**. The role is not in the JWT, so demoting someone takes effect immediately.                                                                                                                 |
| `rate-limit.ts`    | `createLimiter({windowMs, limit, message, skipInTests=true})` wraps `express-rate-limit`. See below.                                                                                                                                                                                      |
| `error-handler.ts` | `notFound` throws a 404. `errorHandler` handles `AppError` → its status and body, `entity.parse.failed` → 400 `INVALID_JSON`, `entity.too.large` → 413 `BODY_TOO_LARGE`, and anything else → logs it with the requestId and returns a 500 `INTERNAL_ERROR` that includes the `requestId`. |

`api/src/types/express.d.ts` adds `userId?: string` to Express's `Request` interface through **declaration merging** (`declare global { namespace Express { interface Request {...} } }`).

### Rate limits ✅

`keyGenerator: (req) => req.userId ? 'user:'+userId : ipKeyGenerator(req.ip)`.

- **Per user when logged in,** so many students on one campus wifi IP aren't punished together.
- **`ipKeyGenerator`** groups IPv6 addresses by /56 subnet, so one person can't rotate addresses.

**The handler** passes an `AppError(429, 'TOO_MANY_REQUESTS', message)`, so the response has the usual error shape. Headers follow `standardHeaders: 'draft-8'` (a combined `RateLimit` header).

| Limiter       | Window | Limit | Applied to                                                                             |
| ------------- | ------ | ----- | -------------------------------------------------------------------------------------- |
| `apiLimiter`  | 15 min | 1000  | everything under `/api` and `/s` (**always keyed by IP**, because it runs before auth) |
| `login`       | 15 min | 10    | POST /auth/login                                                                       |
| `signup`      | 60 min | 5     | POST /auth/register                                                                    |
| `upload`      | 60 min | 30    | POST /uploads/sign                                                                     |
| `suggestions` | 60 min | 30    | POST /suggestions                                                                      |
| `sighting`    | 60 min | 30    | POST /sightings                                                                        |
| `comment`     | 10 min | 20    | POST comments                                                                          |
| `vote`        | 10 min | 60    | PUT/DELETE identifications                                                             |
| `report`      | 60 min | 20    | POST report (sighting/comment)                                                         |
| `clientError` | 10 min | 10    | POST /client-errors                                                                    |

**Storage is in memory**, so the limits reset on restart and aren't shared between instances. That's fine for one process.

**In tests**, every limiter is skipped unless the test builds its own with `skipInTests: false` (the hardening test does).

---

## 6. All 39 endpoints

Auth: — = public · opt = optionalAuth · ✓ = requireAuth · admin = requireAuth + requireAdmin.

| #   | Method | Path                                            | Auth   | Limit       | Handler / service                          | What it does                                                                                                                                 |
| --- | ------ | ----------------------------------------------- | ------ | ----------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | GET    | `/api/health`                                   | —      | api         | routes/health.ts                           | `SELECT postgis_version()` and `redis.ping()` in parallel (`Promise.allSettled`). 200 `{status:'ok', postgis, redis:true}` or 503 `degraded` |
| 2   | POST   | `/api/client-errors`                            | —      | clientError | routes/client-errors.ts                    | Zod `{message≤500, stack≤4000?, url≤500}`, logs `website crashed` with the user agent, 204                                                   |
| 3   | POST   | `/api/auth/register`                            | —      | signup      | auth.service `registerUser`, `issueTokens` | 201 `{user, accessToken}` + cookie. 409 `ACCOUNT_EXISTS` with field errors                                                                   |
| 4   | POST   | `/api/auth/login`                               | —      | login       | `authenticate`, `issueTokens`              | 200 + cookie. 401 `INVALID_CREDENTIALS` (same message for unknown email and wrong password)                                                  |
| 5   | POST   | `/api/auth/refresh`                             | cookie | api         | `rotateRefreshToken`                       | New pair + cookie. On any failure it clears the cookie and returns 401                                                                       |
| 6   | POST   | `/api/auth/logout`                              | cookie | api         | `endSession`                               | Deletes the token row, clears the cookie, 204                                                                                                |
| 7   | GET    | `/api/users/me`                                 | ✓      | api         | users.routes                               | `{user (with email, role), stats, badges}`                                                                                                   |
| 8   | GET    | `/api/users/:username`                          | —      | api         |                                            | `{user (no email), stats, badges}`; 404 `USER_NOT_FOUND`                                                                                     |
| 9   | GET    | `/api/users/:username/sightings`                | opt    | api         | `listSightings({userId})`                  | Paged; `?status=&cursor=&limit=`                                                                                                             |
| 10  | GET    | `/api/users/:username/life-list`                | —      | api         | `getLifeList`                              | `{lifeList: [{species, firstSeenAt, sightings, verified}]}`                                                                                  |
| 11  | GET    | `/api/species?q=`                               | —      | api         | species.routes                             | Top 10; prefix matches first; `%`/`_` escaped                                                                                                |
| 12  | GET    | `/api/species/:id`                              | —      | api         |                                            | With description; 404 `SPECIES_NOT_FOUND`                                                                                                    |
| 13  | POST   | `/api/uploads/sign`                             | ✓      | upload      | `signUpload`                               | Cloudinary signed params                                                                                                                     |
| 14  | GET    | `/api/sightings`                                | opt    | api         | `listSightings`                            | Filters + `bbox` + cursor; `{items, nextCursor}`                                                                                             |
| 15  | GET    | `/api/sightings/nearby`                         | opt    | api         | `getNearbySightings`                       | `lat,lng,radiusKm(0.1–50, default 5)` + filters; max 50, nearest first, `distanceMeters`. **Registered before `/:id`**                       |
| 16  | GET    | `/api/sightings/:id`                            | opt    | api         | `getSighting`                              | Full DTO + species description + `modelSuggestion`; hidden → 404 except for owner/admin                                                      |
| 17  | POST   | `/api/sightings`                                | ✓      | sighting    | `createSighting`                           | 201 `{sighting}`; 400 `INVALID_UPLOAD`; 409 `PHOTO_ALREADY_USED`                                                                             |
| 18  | DELETE | `/api/sightings/:id`                            | ✓      | api         | `deleteSighting` → `removeSighting`        | Owner only (403 otherwise); deletes the Cloudinary image; 204                                                                                |
| 19  | GET    | `/api/sightings/:id/identifications`            | —      | api         | `listIdentifications`                      | Oldest first, with `isPoster`                                                                                                                |
| 20  | PUT    | `/api/sightings/:id/identifications`            | ✓      | vote        | `identify`                                 | Body `{speciesId}`; returns `{sighting, identifications}`                                                                                    |
| 21  | DELETE | `/api/sightings/:id/identifications`            | ✓      | vote        | `withdrawIdentification`                   | Same response                                                                                                                                |
| 22  | GET    | `/api/sightings/:id/comments`                   | opt    | api         | `listComments`                             | Oldest first, max 200, hidden left out                                                                                                       |
| 23  | POST   | `/api/sightings/:id/comments`                   | ✓      | comment     | `addComment`                               | Body `{body 1–1000 chars, trimmed}`; 201                                                                                                     |
| 24  | DELETE | `/api/sightings/:id/comments/:commentId`        | ✓      | api         | `deleteComment`                            | Author only; 204                                                                                                                             |
| 25  | POST   | `/api/sightings/:id/report`                     | ✓      | report      | `reportSighting`                           | Body `{reason}`; 400 `OWN_CONTENT`; 204                                                                                                      |
| 26  | POST   | `/api/sightings/:id/comments/:commentId/report` | ✓      | report      | `reportComment`                            |                                                                                                                                              |
| 27  | GET    | `/api/admin/reports`                            | admin  | api         | `getModerationQueue`                       | `{sightings:[…], comments:[…]}`                                                                                                              |
| 28  | POST   | `/api/admin/sightings/:id/restore`              | admin  | api         | `restoreSighting`                          | Unhides, clears `photo_flag`, resolves reports                                                                                               |
| 29  | DELETE | `/api/admin/sightings/:id`                      | admin  | api         | `deleteReportedSighting`                   | Row + photo                                                                                                                                  |
| 30  | POST   | `/api/admin/comments/:id/restore`               | admin  | api         | `restoreComment`                           |                                                                                                                                              |
| 31  | DELETE | `/api/admin/comments/:id`                       | admin  | api         | `deleteReportedComment`                    |                                                                                                                                              |
| 32  | GET    | `/api/map?bbox&zoom&filters`                    | opt    | api         | `getMapView`                               | `{clusters:[{count,lat,lng,bounds}], sightings:[…]}`                                                                                         |
| 33  | POST   | `/api/suggestions`                              | ✓      | suggestions | `requestSuggestions`                       | Body `{photo:{publicId,version,signature}}`; checks the upload; 202 `{jobId}`                                                                |
| 34  | GET    | `/api/suggestions/:jobId`                       | ✓      | api         | `getSuggestionStatus`                      | `{status:'pending'}` / `{status:'failed'}` / `{status:'done', model, notWildlife, suggestions:[{species, confidence}]}`; 404 for unknown     |
| 35  | GET    | `/api/leaderboard`                              | opt    | api         | `getWeeklyLeaderboard`                     | `{weekStart, entries (top 20), me}`                                                                                                          |
| 36  | GET    | `/api/challenges`                               | —      | api         | `listChallenges`                           | Summaries with `status: upcoming / live / ended`                                                                                             |
| 37  | GET    | `/api/challenges/:slug`                         | opt    | api         | `getChallenge`                             | Challenge, totals, leaderboard, found species, up to 300 pins                                                                                |
| 38  | GET    | `/api/stats/model`                              | —      | api         | stats.routes                               | `{verified, correct, accuracy \| null}`                                                                                                      |
| 39  | GET    | `/s/:id`                                        | —      | api         | routes/share.ts                            | HTML with OG/Twitter tags + meta refresh; 404 HTML for missing/hidden                                                                        |

**Why are three routers mounted on `/api/sightings`?** To keep the feature modules separate. Express tries each in turn, and a request that one router doesn't match falls through to the next.

**Why does `/nearby` come before `/:id`?** Express matches routes in order. `/:id` would otherwise catch "nearby" as an id.

---

## 7. Modules: services in detail

### 7.1 `modules/auth` ✅

**auth.schemas.ts**

- **email:** `z.string().trim().toLowerCase().pipe(z.email())`. `pipe` runs the transform first, then validates the result.
- **username:** trimmed, lowercased, then `/^[a-z0-9_]{3,20}$/`.
- **password:** 8–72 characters. bcrypt ignores everything after 72 bytes.
- **The login schema** only requires the password to be non-empty. It shouldn't reveal the password rules.

**auth.service.ts**

- `registerUser`:
  1. One query checks whether the email or username is taken, so both field errors can be returned together.
  2. It inserts the user.
  3. It catches a `23505` unique violation (two signups racing) and turns it into a 409.
- `authenticate`:
  - **Timing safety:** if the email doesn't exist, it still runs `verifyPassword` against a pre-computed `dummyHash`. A wrong email then takes as long as a wrong password, so response time can't reveal which emails exist.
  - It returns the same message in both cases.
- `issueTokens(userId)`: inserts `{userId, tokenHash, expiresAt: now + 30 d}`, then signs the JWT.
- `rotateRefreshToken(token)`:
  1. It finds the row by `hashToken(token)`. If there's none, or it has expired → 401 `INVALID_SESSION`.
  2. If `revokedAt` is already set, the token is being **reused**, which probably means it was stolen. It calls `revokeAllSessions(userId)` and returns 401.
  3. **The atomic claim:** `UPDATE refresh_tokens SET revoked_at=now() WHERE id=? AND revoked_at IS NULL RETURNING id`. Only one concurrent request can win this. If two requests race with the same cookie, the loser gets no row back, which also counts as reuse and revokes everything.
  4. Then it issues a new pair.
- `endSession(token)` **deletes** the row instead of revoking it, so an old cookie used after logout is simply unknown and isn't treated as theft.
- `revokeAllSessions(userId)`: revokes every not-yet-revoked token for the user.

**auth.routes.ts**

- **Cookie:** named `refresh_token`, with:
  - `httpOnly`: JavaScript can't read it.
  - `secure` in production.
  - `sameSite: 'strict'`: never sent on cross-site requests, which is the CSRF defence.
  - `path: '/api/auth'`: only sent to auth routes, never to the rest of the API.
  - `maxAge`: 30 days.
- `sendSession` sets the cookie and returns `{user: toCurrentUser(user), accessToken}`.
- **The refresh route** wraps everything in `try`/`catch`. On any error it **clears the cookie** and rethrows, so a broken cookie doesn't keep failing.

### 7.2 `modules/users` ✅

- `findUserById`, `findUserByUsername` (lowercases), `isAdmin`.
- `toCurrentUser` (id, username, email, role, createdAt) vs `toPublicUser` (id, username, createdAt). **The email is never public.**
- **Stats and badges** come from `sightings.service.getUserStats`.

### 7.3 `modules/species` ✅

- **Search:**
  - It escapes `\`, `%` and `_` with `q.replace(/[\\%_]/g, '\\$&')`, so a user typing `%` doesn't match everything. There's a test for this.
  - The `WHERE` clause is `common_name ILIKE %term% OR scientific_name ILIKE %term%`.
  - **Ordering:** `ORDER BY common_name ILIKE 'term%' DESC, common_name ASC`. The boolean puts prefix matches first, so typing "king" shows "Kingfisher…" before "Pied Kingfisher".
- **`/:id`** includes the description. The client uses it to show the species name when a filter link only has the id.

### 7.4 `modules/sightings`: the core ✅

**sightings.schemas.ts**

- `createSightingSchema`:
  - `photo`: Cloudinary's response fields, with width and height ≤ 20000.
  - `speciesId`: a positive int, or `null` for "not sure".
  - `location`: lat in −90..90, lng in −180..180.
  - `locationSource`: `exif` or `manual`.
  - `observedAt`: `z.coerce.date()`, at most **5 minutes in the future** (some phone clocks run ahead) and in 1990 or later.
  - `note`: trimmed, max 500, and an empty string becomes `null`.
- `FILTER_GROUPS`: the 6 groups plus `'unknown'`.
- `filtersSchema`:
  - `group` is a comma list: `transform(split)` then `pipe(z.array(z.enum(...)))`.
  - `speciesId`, `status`, `from`, `to`.
- `bboxSchema`:
  - The string `"minLng,minLat,maxLng,maxLat"` is split into a 4-number tuple with each value range-checked.
  - `refine` requires min < max.
- `listQuerySchema`: filters + optional bbox + `cursor` (≤200 chars) + `limit` (1–50, default 20).
- `mapQuerySchema`: filters + **required** bbox + zoom (0–22).
- `nearbyQuerySchema`: filters + lat, lng, radiusKm (0.1–50, default 5).

**sightings.service.ts**

- **Privacy helpers:**
  - `GRID_DEGREES = 0.03`. `snapToGrid(v) = round(v / 0.03) * 0.03`, rounded to 4 decimals.
  - `publicLocationFor(location, isSensitive)` returns the snapped point for sensitive species and the exact one for the rest.
  - 0.03° of latitude is about 3.3 km. Longitude spacing shrinks with latitude (about 2.9 km at 30°N).
  - The same spot always snaps to the same cell, so repeated posts don't average out to the real spot.
- `selectSightings()`: the shared query. It selects the `sighting` row, a `species` sub-object (with `isSensitive`) and `user {id, username}`, joining users and left-joining species.
- `toSightingDto(row, viewerId)`:
  - `isOwner = user.id === viewerId`.
  - `approximate = species?.isSensitive && !isOwner`.
  - `location = approximate ? publicLocation : location`.
  - It builds the photo object (url, thumbnailUrl, width, height), the species (without `isSensitive`), `photoFlag` and `hidden`.
  - **This one function decides what any client can see.**
- `notHidden = isNull(sightings.hiddenAt)`, which is always applied by `filterConditions`.
- `filterConditions`:
  - The group filter covers "unknown" with `isNull(sightings.speciesId)`, ORed with `inArray(species.group, groups)`.
  - Then the species, status, `from` (≥) and `to` (<) conditions.
- `insideBbox` = `public_location && ST_MakeEnvelope(minLng, minLat, maxLng, maxLat, 4326)::geography`. `&&` is a bounding-box overlap test, which can use the GIST index.
- **Cursor pagination:**
  - The cursor is `base64url("<createdAt ISO>|<uuid>")`.
  - The query uses the row-value comparison `(created_at, id) < (cursor.createdAt, cursor.id)`, ordered by `created_at DESC, id DESC`, with `limit + 1` to tell whether another page exists.
  - `created_at` has **millisecond precision (3)**, so it round-trips through a JS `Date` exactly. Postgres' default microsecond precision would make the cursor skip or repeat rows.
  - The `id` breaks ties between equal timestamps.
  - A bad cursor → 400 `INVALID_CURSOR`.
- `getMapView`: server-side clustering:
  - At zoom ≥ 17 it returns up to 500 single sightings and no clusters.
  - Otherwise `cellSize = 360 / 2^zoom / 4` degrees, which is about 64 px on screen.
  - It runs `GROUP BY ST_SnapToGrid(public_location::geometry, cellSize)` and, for each cell, returns:
    - the count
    - the centroid of the collected points
    - the extent as min/max lat/lng, used for the cluster's zoom-to bounds
    - `(array_agg(id))[1]`
  - Cells with count 1 are fetched in full by id and returned as sightings. Cells with more become clusters.
- `getNearbySightings`:
  - `ST_DWithin(public_location, point, radiusKm*1000)` keeps only rows within the radius. On geography the distance is in metres, and the index is used.
  - `ORDER BY public_location <-> point` is the KNN operator.
  - `ST_Distance(...)` gives the distance for each row.
  - It returns at most 50 rows, with `distanceMeters` rounded.
- `getSighting(id, viewerId)`:
  - A non-uuid id → 404, rather than letting Postgres fail on the uuid cast.
  - A hidden sighting is visible only to its owner or an admin.
  - It adds `modelSuggestion` (the rank-1 row from `ml_suggestions`, joined to species) and the species `description` (only on the detail view, so lists stay small).
- `createSighting(userId, input)`:
  1. `assertGenuineUpload`.
  2. It looks up the species to read `isSensitive`. An unknown species → 400 with a field error.
  3. **In one transaction** it inserts the sighting (`photoUrl` from `photoUrl(publicId)`, plus `publicLocation`) and, if a species was given, the poster's identification.
  4. A unique violation on `photo_public_id` → 409 `PHOTO_ALREADY_USED`.
  5. `saveSuggestionsFor(...)` runs **after** the transaction, and its errors are caught and logged.
  6. It returns `getSighting(id, userId)`.
- `deleteSighting`: the owner check goes through `getSighting`, then `removeSighting`.
- `removeSighting(id)`: `DELETE ... RETURNING photo_public_id`, then `deletePhoto` (errors only logged). Shared with the admin delete. Cascades remove identifications, comments, reports and ml_suggestions.
- **Badges:** a `BADGES` array of `{code, earned(counts)}` entries:
  - `first_sighting`: at least 1 sighting
  - `ten_species`: at least 10 species
  - `twenty_five_species`: at least 25 species
  - `first_verified`: at least 1 verified sighting
  - `rare_find`: at least 1 sensitive species
- `getUserStats`: one aggregate query counting sightings, distinct species, `count(*) FILTER (WHERE status='verified')` and `count(*) FILTER (WHERE species.is_sensitive)`, leaving out hidden sightings.
- `getLifeList`: grouped by species, with `min(observed_at)` as the first-seen date, the sighting count and `bool_or(status='verified')`, ordered by group and name.

### 7.5 `modules/community` ✅

**identifications.service.ts**

- `isVerified(top, total) = top >= 2 && top >= total * 2/3`.
- `lockSighting(tx, id)` runs `SELECT id, location FROM sightings WHERE id=? FOR UPDATE`. Two votes arriving at the same moment then queue up instead of both counting from stale data. **It doesn't check `hidden_at`** (a known minor gap).
- `applyVotes(tx, sighting)`:
  1. It tallies `GROUP BY species_id, is_sensitive`, ordered by `count(*) DESC, min(created_at) ASC`. On a tie, the species that was suggested first wins.
  2. It updates `species_id` (or null if no votes are left), `status` and `public_location = publicLocationFor(exact location, top.isSensitive)`.
- `identify` (inside a transaction):
  1. lock
  2. check the species exists
  3. `INSERT … ON CONFLICT (sighting_id, user_id) DO UPDATE SET species_id, created_at=now() WHERE identifications.species_id <> excluded.species_id`
  4. apply

  The `setWhere` means voting again for the same species changes nothing. In particular, the timestamp doesn't reset, so the vote keeps its tie-break seniority.

- `withdrawIdentification`: lock, delete the user's row, apply.
- `listIdentifications`: joins users, species and sightings so it can set `isPoster`.

**comments.service.ts**

- `listComments`: up to 200, oldest first, hidden ones left out.
- `addComment`: the sighting must exist and not be hidden. It inserts the comment, then reads it back with the user.
- `deleteComment`: the comment must belong to that sighting, and only its author can delete it.

**community.routes.ts**

- `votingResult()` returns the fresh sighting and the identification list, so the client updates in one round trip.

### 7.6 `modules/moderation` ✅

- `REPORTS_TO_HIDE = 3`.
- `reportSighting`:
  1. The sighting must exist and not be hidden.
  2. Reporting your own content → 400 `OWN_CONTENT`.
  3. `INSERT … ON CONFLICT DO NOTHING`. The unique index on (sighting_id, reporter_id) makes duplicate reports harmless.
  4. If the count of open reports is now 3 or more, it sets `hidden_at`.
- `reportComment`: the same, for comments.
- `getModerationQueue`:
  - Two raw SQL queries. A CTE `open` counts unresolved reports per target and reason. `json_agg(json_build_object('reason', reason, 'count', n))` turns them into an array.
  - It selects items that are hidden **or** flagged by the model (`photo_flag`) **or** have open reports.
  - Hidden items come first, then the newest. Up to 100 of each.
- `restoreSighting`: clears `hidden_at` and `photo_flag`, and sets `resolved_at` on the open reports so they stop counting. `restoreComment` does the same for comments.
- `deleteReportedSighting` → `removeSighting`. `deleteReportedComment` → delete.

### 7.7 `modules/challenges` ✅

- `statusOf(challenge)`: upcoming (before start), live, or ended (`now >= endsAt`).
- `hitsSql(challenge)`: a reusable SQL fragment. It selects sightings that aren't hidden, with `observed_at` in [start, end) and `ST_DWithin(location, center, radius_m)`.
  - It uses the **exact `location`**, so sensitive species still count. Only totals and names leave the function.
- `getChallenge` runs five queries in parallel with `Promise.all`:
  1. **Totals:** distinct species, sightings, distinct people.
  2. **Top 20:** ranked with `rank() OVER (ORDER BY species DESC, sightings DESC)`.
  3. **The viewer's own row.**
  4. **Found species:** `DISTINCT ON (species_id) … ORDER BY species_id, observed_at, id` gives who found each species first, joined to per-species counts.
  5. **Map pins:** built with `selectSightings` + `toSightingDto`, so sensitive pins stay approximate. Up to 300.

### 7.8 `modules/leaderboard` ✅

- `weekStart = date_trunc('week', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata'`.
  - The inner `AT TIME ZONE` turns now into local IST wall-clock time.
  - `date_trunc('week')` gives Monday 00:00 of that week.
  - The outer `AT TIME ZONE` turns that wall-clock time back into a timestamptz.
- **Scores:** for sightings with `created_at >= weekStart` that aren't hidden, `count(DISTINCT species_id)` and `count(*)` per user. They are ranked with `rank()` (ties share a rank).
- **The response:** the top 20 (ordered by rank, then username), the viewer's own row (so they see their position even outside the top 20), and `weekStart`.

### 7.9 `modules/stats` ✅

Model accuracy. It joins verified, non-hidden sightings to their rank-1 `ml_suggestions` row and counts how often `ml.species_id = sightings.species_id`. It returns `accuracy = correct / verified`, or `null` when there are none.

### 7.10 `modules/suggestions` ✅ (mocked ML) / not in production

- **POST:** checks the upload signature again (so nobody can make the server fetch arbitrary photos), then `requestSuggestions(publicId)` → 202.
- **GET:** `getSuggestionStatus(jobId)`. An unknown job → 404.

### 7.11 `modules/uploads` ✅

`POST /sign` → `signUpload()`.

---

## 8. Background jobs (`api/src/jobs/`)

### `connection.ts`

- `QUEUE_PREFIX` is `'wildlife-test'` in tests and `'wildlife'` otherwise, so a dev worker never steals test jobs.
- `createConnection()` = `new Redis(REDIS_URL, { maxRetriesPerRequest: null })`. BullMQ requires that option for its blocking commands.

### `suggestions.ts` ✅

- **A lazy `Queue`** (`getQueue()` with `??=`), so code that never queues anything never opens a Redis connection.
- **`defaultJobOptions`:**
  - 3 attempts.
  - Exponential backoff with a 1 s base (50 ms in tests).
  - `removeOnComplete` / `removeOnFail: { age: 3600 }`: results only need to live while the form is open.
- **`jobIdFor(publicId)` = sha1(publicId).** The same photo always maps to the same job, so polling or re-requesting doesn't run the model twice. It's a form of idempotency.
- **`requestSuggestions`:** if a job with that id exists and has failed, it's removed first, because BullMQ won't re-add a job with an existing id. Then it adds the job.
- **`getSuggestionStatus(jobId)`** (the bug-fixed version) reads `getJobState` **first**:
  - `unknown` → null
  - `failed` → failed
  - `completed` → fetch the job and return `done` with its returnvalue (species expanded to full objects in the model's order)
  - anything else → pending

  The old version read the job first and the state second. A job finishing in between looked "completed" with no `returnvalue`, which crashed with a 500.

- **`saveSuggestionsFor(sightingId, publicId)`:**
  - If the job exists and is completed, it copies `photoFlag` from `notWildlife` and inserts the ranked suggestions (`ON CONFLICT DO NOTHING`).
  - If the model wasn't finished when the user posted, nothing is saved (accepted).
- **`processSuggestionJob`:** loads all species labels (id, scientificName, commonName) and calls `predictSpecies(modelImageUrl(publicId), labels, 'job-<id>')`.
- **`startSuggestionWorker()`:** `new Worker(QUEUE_NAME, processSuggestionJob, {...})`:
  - `concurrency: 2`.
  - **`drainDelay: 60`:** when the queue is empty, the worker's blocking wait lasts 60 s instead of 5 s. New jobs still wake it immediately.
  - **`stalledInterval: 300000`:** the stalled-job check runs every 5 min.

  These two settings keep idle Redis traffic far below Upstash's 500K commands a month.

### `ml-client.ts`

- `fetch(ML_SERVICE_URL + '/predict', ...)`:
  - **Headers:** `X-Request-Id: job-<id>` (so the API and ML logs line up) and an optional `Authorization: Bearer ML_API_KEY`.
  - **Body:** snake_case `{image_url, top_k: 3, species:[{id, scientific_name, common_name}]}`.
  - **Timeout:** `AbortSignal.timeout(30_000)`.
- **Errors:** a non-OK 4xx throws `UnrecoverableError` (BullMQ won't retry). A 5xx or a network error throws a normal `Error` (retried).
- **The response** is mapped from snake_case to camelCase.

### `maintenance.ts` ✅

- `deleteExpiredRefreshTokens()` deletes **only expired** tokens. Revoked-but-unexpired ones must stay, or reuse detection couldn't recognise a stolen token.
- `startMaintenance()` runs once on start (Render's free plan sleeps, so a daily timer alone might never fire), then every 24 h with `setInterval`. It returns a stop function.
- **Why not a BullMQ repeatable job:** a waiting delayed job caps BullMQ's blocking timeout at about 10 s, which means constant Redis polling.

### `index.ts`

`startJobs()` starts the worker and the maintenance timer, logs failed jobs as warnings, and returns `stopJobs()`.

---

## 9. Other routes

### `routes/share.ts` ✅

- `escapeHtml` escapes `& < > " '`. Every interpolated value is escaped, because notes are user input.
- `page({title, description, image, target})` builds:
  - the `og:*` tags (`property=`) and the `twitter:*` tags (`name=`)
  - `twitter:card summary_large_image` when there's an image
  - a canonical link
  - `<meta http-equiv="refresh" content="0; url=...">`
  - a fallback `<a>` link
- **The lookup:** an invalid uuid or a missing or hidden sighting → 404 HTML with a "no longer available" message, pointing to the site.
- **The title:**
  - "{Common name} spotted by @user", or
  - "Can you identify this? Spotted by @user" when there's no species.
- **The description:** the note, otherwise the species description, otherwise a call for IDs. Sliced to 200 characters.
- **Caching:** `Cache-Control: public, max-age=300`.

### `routes/health.ts`

Described above. **Caveat:** it returns 503 if Redis is down, and Render's health check depends on this route.

### `routes/client-errors.ts`

Described above.

---

## 10. Seeds and scripts

- **`seed/seed-species.ts`:** generic over the schema type. It inserts all 349 species with `ON CONFLICT (scientific_name) DO UPDATE SET common_name, group, description, is_sensitive = excluded.*`, so re-running it updates the list without duplicating it. It is also used by the tests' global setup.
- **`seed/species/*.ts`:** small factory functions (`bird(common, scientific, description, isSensitive=false)` and so on) keep the data files readable.
- **`seed/demo.ts`:**
  - It refuses to run in production.
  - `--clear` deletes the `demo_naturalist` user, and the cascade deletes their sightings.
  - It creates 150 sightings by default (`--count` up to 10,000). Each one:
    - is placed with a Box-Muller Gaussian of about 0.004° around **weighted hotspots** (Sukhna Lake ×3, Leisure Valley ×2, Panjab University ×2, Chandigarh Botanical Garden, Okhla ×2, Sanjay Van, Keoladeo ×2, Sanjay Gandhi NP Mumbai, Lalbagh, Hebbal)
    - picks its species: 12% unknown, 78% from 33 common species, 10% any species
    - has `observedAt` in the last year, `createdAt` 0–6 h later, and a random note 40% of the time
  - It reuses up to 50 real uploaded photo URLs, or an SVG placeholder. Its `photoPublicId` values are `demo/<i>`, which storage functions recognise and skip.
  - It inserts in batches of 500, to stay under Postgres' limit of 65,535 bind parameters.
- **`scripts/make-admin.ts`:** updates `users.role` by username. `--remove` sets it back to `user`.
- **`scripts/create-challenge.ts`:**
  - `node:util` `parseArgs` reads the flags, then Zod validates them:
    - slug: `[a-z0-9-]{3,60}`
    - radius: 50–20000 m
    - dates: YYYY-MM-DD
  - **Dates are IST whole days:** `startsAt = <start>T00:00:00+05:30`, and `endsAt` = the end date + 1 day, so the end day is included.
  - It upserts on `slug`.

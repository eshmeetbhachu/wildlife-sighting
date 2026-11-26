# Testing and Security

---

## Test status

**Re-run on 26 Nov 2026 at commit `7ac85d4`:**

| Check        | Command                         | Result                                                                         |
| ------------ | ------------------------------- | ------------------------------------------------------------------------------ |
| Lint         | `pnpm lint`                     | ✅ pass                                                                        |
| Types        | `pnpm typecheck` (api + client) | ✅ pass                                                                        |
| API tests    | `pnpm test`                     | ✅ **9 files, 86 tests passed** in 79 s                                        |
| ML tests     | `python -m pytest` (in ml/)     | 9 tests at the last run (Phase 6). Not re-run while writing this archive       |
| Client tests | —                               | **There are none.** The UI was checked by hand and with Playwright screenshots |

---

## 1. How the API tests are set up

- **Runner:** Vitest 5 with Supertest. Supertest calls the Express `app` in memory, so there's no port and no running server.
- **`api/vitest.config.ts`:**
  - Sets the test environment: `NODE_ENV=test`, `DATABASE_URL = TEST_DATABASE_URL` (the separate `wildlife_test` database), and fake Cloudinary credentials.
  - `globalSetup: tests/global-setup.ts` runs **once**: it migrates the test database and seeds the 349 species.
  - `setupFiles: tests/setup.ts` runs in each file:
    - `beforeEach`: `TRUNCATE users, challenges CASCADE`. Truncating users cascades to tokens, sightings, votes, comments and reports. Species are kept.
    - `afterAll`: closes the suggestion queue (imported **dynamically**, so `vi.mock` in test files still works) and ends the pool.
  - `fileParallelism: false`: the files run one after another, because they share a database.
- **`tests/helpers.ts`:**
  - `CAMPUS` is a fixed point in Chandigarh.
  - `fakeUpload(folder)` builds a Cloudinary-style proof with a **random UUID public id**. The signature is computed with the fake test secret, so it passes `isGenuineUpload`.
  - `signup(username)` returns an access token.
  - `speciesId(scientificName)`.
  - `postSighting(token, overrides)`.
- **Inside the code under test:** bcrypt drops to 4 rounds, logging is silent, every rate limiter is skipped (unless a test builds its own), BullMQ uses the `wildlife-test` prefix and a 50 ms backoff.
- **CI** (`.github/workflows/ci.yml`, web job): Postgres `postgis/postgis:16-3.4` (database `wildlife_test`) and `redis:7-alpine` service containers, env vars set inline, then `pnpm install --frozen-lockfile`, lint, `format:check`, typecheck and test. The **ml job** uses Python 3.13 with `requirements-ci.txt` (no torch), then `ruff check`, `ruff format --check` and pytest.

## 2. Every test file and what it proves

### `auth.test.ts`: 14 tests ✅

- **register:**
  - creates an account and starts a session (201, cookie set, token works)
  - rejects a taken email and username (409 with both field errors)
  - validates every field
- **login:**
  - logs in with the right password
  - **gives the same error for a wrong password and an unknown email**
- **protected routes:**
  - needs a token
  - returns the current user with a valid token
  - rejects a tampered token
- **refresh:**
  - gives a new token pair and a new cookie
  - **ends every session when an old refresh token is reused**
  - fails without a cookie
- **logout:** makes the refresh token useless
- **public profile:**
  - shows the profile without the email
  - 404 for an unknown user

### `sightings.test.ts`: 21 tests ✅

- **species search:**
  - matches part of a common name
  - matches a scientific name
  - prefix matches come first
  - **`%` is treated as a literal character**
- **upload signature:**
  - needs a login
  - signs uploads into the sightings folder
- **create sighting:**
  - saves a sighting with a species
  - allows "not sure"
  - needs a login
  - **rejects a forged signature**
  - **rejects a photo from outside the folder**
  - **rejects the same photo twice**
  - rejects a future date and an unknown species
  - rejects coordinates out of range
- **list:**
  - pages through newest first
  - rejects a broken cursor
  - 404 for a missing sighting
- **sensitive species:**
  - **hides the exact location from everyone except the poster**, in the detail view and in the list
  - shows the exact location for species that aren't sensitive
- **delete:** only the owner can delete, and the photo is removed too
- **profile:** counts sightings and distinct species

### `map.test.ts`: 9 tests ✅

- **clusters:**
  - nearby sightings are grouped and lone ones come back as sightings
  - no grouping at full zoom
  - only what's inside the box is returned
  - a missing or broken bbox is rejected
- **filters:**
  - by group, unknown, species and date
  - an unknown group is rejected
- **near me:** inside the radius, nearest first, with distances
- **The leak test:** **"hides a sensitive sighting from tight area and distance searches around its real spot"**. An owl and a sparrow are posted at the same point. A 0.01° box, a zoom-18 map query and a 500 m near-me search all return only the sparrow. A wide query still finds the owl, marked `approximate`.
- **species by id:** one species, or 404

### `suggestions.test.ts`: 8 tests ✅ (with `vi.mock('../src/jobs/ml-client.js')`)

These run a real worker against real Redis. Only the HTTP call to the ML service is faked.

- **species suggestions:**
  - needs a login and a genuine upload
  - runs the model in the background and returns the top 3 (and checks that the image URL contains the publicId and that more than 80 labels were sent)
  - **doesn't run the model twice for the same photo**
  - saves the suggestions with the sighting and shows the top one
  - **flags a photo the model thinks shows no wildlife, but still posts it**
  - **reports a failure after retrying, and posting still works**
- **bad images:** no retry when the ML service says the image itself is bad (UnrecoverableError)
- **refresh token cleanup:** deletes expired tokens but **keeps used ones that haven't expired**

### `community.test.ts`: 14 tests ✅

- **verified rule (unit test):** at least 2 votes and ⅔ agreement
- **identifications:**
  - the poster's pick plus one agreement makes it Verified
  - the community can overrule the poster
  - **a 1–1 tie keeps the first species and stays unverified**
  - a "not sure" sighting gets its species from the community
  - votes can be changed and withdrawn
  - **the public location moves when the species becomes sensitive** (House Sparrow → Spotted Owlet)
  - needs a login, a real sighting and a real species
- **comments:**
  - add, list and delete, by the author only
  - empty comments are rejected
- **life list and badges:** each species once, with its first sighting, and badges awarded
- **weekly leaderboard:** ranked by distinct species, then sightings, with your own rank
- **model accuracy:** the model's top guess compared with verified species
- **needs id filter**

### `hardening.test.ts`: 5 tests ✅

- **Junk input never causes a 500.** 20 malformed requests, including the id `"not-a-uuid'; drop table users;--"`, `cursor=%%%`, `group=bird,dragon`, `from=yesterday`, a short bbox, `lat=999`, `zoom=99`, a duplicated query param `q=a&q=b`, and wrong body shapes. Every one must return a status below 500.
- **A body over 20 KB** → 413 `BODY_TOO_LARGE`.
- **Rate limits:** a small app with a real limiter (`skipInTests: false`) returns 429 in the usual error shape.
- **Request ids:**
  - every response carries an `X-Request-Id`
  - a sane incoming id is kept
- **Client errors:** crash reports from the website are accepted (204)

### `moderation.test.ts`: 7 tests ✅

- **reporting:**
  - **a sighting is hidden after 3 reports from different people**
  - the reason is checked, and nobody can report their own sighting
  - a comment is hidden after 3 reports
- **admin:**
  - the queue is only open to admins
  - it lists reported, hidden and model-flagged sightings, and can restore them
  - it can delete a reported sighting
  - `/me` tells the website who is an admin

### `challenges.test.ts`: 4 tests ✅

- counts sightings inside the circle during the event
- **counts sensitive species but keeps their pins approximate**
- leaves out hidden sightings
- lists challenges with their status

### `share.test.ts`: 4 tests ✅

- serves the preview tags and sends people on to the sighting
- uses the species description when there's no note, and asks for an ID when the species is unknown
- a plain 404 for hidden or missing sightings
- the species description comes with the sighting detail and the species endpoint

### ML: `ml/tests/test_api.py`, 9 tests ✅ (at the last run)

See ML_DEEP_DIVE §4.

### What is **not** tested automatically

- Any React component or page. There are no Vitest/RTL or Playwright tests in the repo. The Playwright scripts used during the review were throwaway scripts in the scratchpad.
- **The real Cloudinary upload, signature and delete.** The tests sign with a fake secret, and `deletePhoto` runs against fake credentials. The real upload was confirmed by the user's sambar photo.
- The real ML models inside the API flow. The ML client is mocked in API tests, and the model is replaced by a fake in ML tests.
- The production migrator (`src/db/migrate.ts`). It is used live on every Render start, and the global setup calls the same `migrate()` function.
- The backup workflow.
- Behaviour at the real Upstash quota.

---

## 3. Security: threats and defences

| #   | Threat                                                         | Defence                                                                                                                    | Where                                | Status                                                        |
| --- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------- |
| 1   | **Finding a sensitive species' exact spot** from API responses | `toSightingDto` sends `public_location` (0.03° grid) to everyone except the owner                                          | sightings.service                    | ✅ tested                                                     |
| 2   | **Triangulating by shrinking searches** (bbox, radius)         | All public searches run on `public_location`                                                                               | sightings.service, schema            | ✅ tested (leak test)                                         |
| 3   | **GPS in the photo file**                                      | Canvas re-encode strips EXIF before upload; Cloudinary is always delivered through a transformation, which strips metadata | client/lib/photo.ts, lib/storage.ts  | ✅ by design / 🟡 the HEIC fallback relies on Cloudinary only |
| 4   | Location in share previews                                     | `/s/:id` has no coordinates                                                                                                | routes/share.ts                      | ✅                                                            |
| 5   | Challenge counts leaking points                                | Counting uses the exact location, but only totals and names are returned; pins use the DTO (approximate)                   | challenges.service                   | ✅ tested                                                     |
| 6   | Species changes making a point sensitive                       | `public_location` recomputed in the same transaction as the vote                                                           | identifications.service              | ✅ tested                                                     |
| 7   | **Password theft from the database**                           | bcrypt with cost 12; passwords between 8 and 72 characters                                                                 | lib/password.ts                      | ✅                                                            |
| 8   | **Account enumeration** through login                          | Same error message, and the same time (dummy hash)                                                                         | auth.service                         | ✅ message tested; timing by design                           |
| 9   | Brute-force login                                              | 10 attempts per 15 min                                                                                                     | rate-limit                           | ✅ (limiter shape tested)                                     |
| 10  | **XSS stealing tokens**                                        | Access token kept in memory only; refresh token in an httpOnly cookie; strict CSP `script-src 'self'`                      | client/lib/api.ts, vercel.json       | ✅ by design                                                  |
| 11  | **CSRF**                                                       | Cookie `SameSite=Strict`, path `/api/auth`; state-changing routes need a Bearer token that a cross-site page can't read    | auth.routes                          | ✅ by design                                                  |
| 12  | **Stolen refresh token**                                       | Rotation on every use; a reused token revokes all sessions; an atomic claim handles races; only SHA-256 hashes are stored  | auth.service                         | ✅ tested                                                     |
| 13  | JWT forgery / alg confusion                                    | HS256 pinned in `jwtVerify`; secret ≥32 chars enforced at startup; Render generates it                                     | lib/tokens.ts, env.ts                | ✅ tampered-token test                                        |
| 14  | **Privilege escalation to admin**                              | Role read from the database on every admin request (not in the JWT); only changed with a CLI script                        | require-admin, make-admin            | ✅ tested                                                     |
| 15  | **Forged or foreign photos**                                   | Cloudinary response signature checked (timing-safe) and the folder prefix required                                         | lib/storage.ts                       | ✅ tested                                                     |
| 16  | Re-posting someone else's photo                                | `photo_public_id` UNIQUE → 409                                                                                             | schema                               | ✅ tested                                                     |
| 17  | **SQL injection**                                              | All values bound as parameters through Drizzle and the `sql` tag; uuids validated before querying; LIKE wildcards escaped  | everywhere                           | ✅ junk-id test                                               |
| 18  | Crashes from junk input                                        | Zod on every input; a 500 never leaks a stack trace (only a requestId)                                                     | validation.ts, error-handler         | ✅ tested                                                     |
| 19  | Huge bodies / memory                                           | `express.json({limit: '20kb'})` → 413                                                                                      | app.ts                               | ✅ tested                                                     |
| 20  | Scraping / spam                                                | A global 1000 per 15 min, plus per-action limits                                                                           | rate-limit                           | ✅                                                            |
| 21  | **SSRF through the ML service**                                | https only, an allowlisted host, no redirects, 15 MB cap; the API also checks the upload signature again before queueing   | ml/app/images.py, suggestions.routes | ✅ tested                                                     |
| 22  | Anyone calling the public ML endpoint                          | Bearer `ML_API_KEY`, compared with `hmac.compare_digest`                                                                   | ml/app/main.py                       | ✅ tested                                                     |
| 23  | Secrets in logs                                                | pino serializers keep only method, url and status; no headers or bodies                                                    | lib/logger.ts                        | ✅ by design                                                  |
| 24  | Log injection through request ids                              | Incoming id must match `^[\w-]{8,64}$`                                                                                     | lib/logger.ts                        | ✅ tested                                                     |
| 25  | HTML injection in share pages                                  | `escapeHtml` on every value                                                                                                | routes/share.ts                      | ✅                                                            |
| 26  | Clickjacking                                                   | `frame-ancestors 'none'` (Vercel) and helmet on the API                                                                    | vercel.json, app.ts                  | ✅ by config                                                  |
| 27  | Wrong IP for rate limits behind proxies                        | `TRUST_PROXY=2`                                                                                                            | env, render.yaml                     | 🟡 configured; real-IP behaviour not tested in production     |
| 28  | Half-configured production                                     | Zod `superRefine` rejects placeholder Cloudinary values and a non-https `CLIENT_URL`                                       | env.ts                               | ✅                                                            |
| 29  | Abuse content                                                  | Reports (3 → hidden), admin queue, not-wildlife flag                                                                       | moderation                           | ✅ (flag off in production)                                   |
| 30  | **Leaking emails through backups**                             | The repo must be private (it is); artifacts kept 7 days                                                                    | backup.yml                           | 🟡                                                            |
| 31  | Mistakenly loading demo data in production                     | demo.ts refuses when `NODE_ENV=production`                                                                                 | seed/demo.ts                         | ✅                                                            |
| 32  | Leaking `.env`                                                 | `.gitignore`; `.env.example` holds placeholders only                                                                       | repo                                 | ✅                                                            |

### Known gaps (honest list)

1. **No email verification or password reset.** Anyone can sign up with any email address.
2. **Rate limits are in memory:** they reset on Render restarts and sleeps, and aren't shared between instances.
3. **The global limiter counts by IP only** (it runs before auth), so a big campus NAT shares 1000 requests per 15 min.
4. **Hidden sightings can still receive votes**, and their comments are listed if someone knows the id.
5. **The 3-report hide threshold could be abused** by three colluding accounts. An admin can restore the content, but only after noticing.
6. **`style-src 'unsafe-inline'`** in the CSP, needed by Leaflet and React inline styles.
7. **No account deletion endpoint** for users. Deleting a user cascades, but it can only be done in SQL.
8. **No audit log** of admin actions.
9. **No monitoring or alerts** (Sentry was optional and not added). UptimeRobot isn't confirmed.
10. **A JWT stays valid for its 15 minutes** after logout. Logout revokes the refresh token, not access tokens already issued. This is accepted as normal for short-lived JWTs.
11. **Dependency scanning** (Dependabot, `pnpm audit`) isn't set up.

---

## 4. Logging and observability

- **API:**
  - pino JSON lines in production (shown in Render's log viewer, which keeps them only briefly on the free plan).
  - One line per request with a request id, status and duration. `/api/health` is skipped.
  - 5xx responses are logged at `error` level with `{err, requestId}`, and the response includes the `requestId`. The client shows it as "(ref abcd1234)".
- **Worker:** failed jobs are logged as `warn` with the job id, attempt and message.
- **Maintenance:** each run logs how many tokens it deleted.
- **Client:** the ErrorBoundary POSTs to `/api/client-errors`, which is logged as `website crashed` with the user agent.
- **ML:** standard logging, one line per request with `id=job-<id>`, so the two logs line up.
- **Local dev:** pino-pretty, readable with an `HH:MM:ss` timestamp.

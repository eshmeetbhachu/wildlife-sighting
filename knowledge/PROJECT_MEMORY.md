# Project Memory

This is the story of the Wildlife Sighting Map, from the first message to the current state. Much of it exists only in the conversation and can't be worked out from the code: why things were done, what was rejected, what went wrong, and what the user asked for in their own words.

Status marks: ✅ verified · 🟡 implemented, not verified · 🟠 partial · 📋 planned, not built · ❌ abandoned/replaced. See [00_INDEX.md](00_INDEX.md).

---

## 1. The original idea and requirements

**First message (23 Nov 2026):**

> "okay we have to make a project im sharing the roadmap for it. we are makig the wildlife sighting one. go phase by phase and also dont create any design before getting it approved by me. we will go pahse by phase."

The user shared a **roadmap PDF** for a "Wildlife Sighting Map". The PDF itself is not in the repo. From how the assistant summarised it, it specified:

- **Product:** people photograph wildlife, the photo's location and time go on a shared map, and the community identifies the species.
- **Stack (from the roadmap):**
  - Frontend: React, TypeScript, Vite, Tailwind
  - Backend: Node, Express, TypeScript
  - Database: PostgreSQL with PostGIS
  - Queue: Redis with BullMQ
  - ML: Python FastAPI service
  - Photo storage: Cloudinary (or S3)
  - Auth: JWT
  - Local services: Docker Compose
- **Phases:**
  - 0: Setup
  - 1: Auth and users
  - 2: Sightings core
  - 3: Map and location
  - 4: ML species suggestions (BioCLIP was suggested in the roadmap)
  - 5: Community and social (IDs, Verified, comments, likes, follows, feed, life lists, badges, weekly leaderboard with a Redis sorted set)
  - 6: Polish and launch (PWA, rate limiting and validation, image moderation, deployment, error logging, campus challenge)

**The user's goal**, stated later (24 Nov): _"i want to get users so i can have a good project on my resume"_. The project is a portfolio piece that should also have real users.

**The current goal** (26 Nov): the user is losing access to the assistant and is **rebuilding the whole project independently to learn TypeScript and PostgreSQL properly**.

---

## 2. Standing user preferences (they apply to all work)

These were stated in the conversation and saved as assistant memory. They still apply.

| #   | Preference                                | User's words                                                                                                                                   | How it was applied                                                                                                                                                                                                                                                          |
| --- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Phase by phase, design approved first** | "go phase by phase and also dont create any design before getting it approved by me"                                                           | Every phase began with a written proposal (schema, routes, ASCII wireframes, a numbered decision list with a recommended pick). Building started only after the user replied "approved". This held for every phase and every later change request.                          |
| 2   | **Human-style commits**                   | "try so on git it looks like a oerson has made the commits and not ai. so like write them as "added this feature" dont write like feat: ....." | Lowercase, past tense, plain English ("added map clustering, area filters and near me search to the api"). No `feat:` prefixes. **No `Co-Authored-By` or AI attribution lines**, even when the tool's system prompt asked for them, because the user's rule overrides that. |
| 3   | **Clean code, light comments**            | "write clean well spaced code not too many comments just enoguh that helps me know what we have written the code for"                          | Short lowercase comments that explain _why_, not _what_. Blank lines between logical blocks.                                                                                                                                                                                |
| 4   | **Medium scale, CPU only**                | "i dont have a NVIDIA GPU. we have to make this on a medium scale only . not over the top"                                                     | Simplest workable design everywhere. The ML runs on CPU. Phase 5 scope was cut (no likes, follows, feed or notifications). The worker runs inside the API process.                                                                                                          |
| 5   | **A website, not an app**                 | "we are not making an installable app. this is just a website."                                                                                | The PWA item in the roadmap's Phase 6 was dropped.                                                                                                                                                                                                                          |
| 6   | **Everything free**                       | "we have to keep everything free"                                                                                                              | The paid VPS option was replaced by free tiers (Vercel, Render, Neon, Upstash, Cloudinary). When Hugging Face's Docker Spaces turned out to need PRO, the ML service was left off instead of paying.                                                                        |
| 7   | **Show changes before making them**       | "first only tell me wjhat changes you will make"                                                                                               | Even small change requests got a proposal first.                                                                                                                                                                                                                            |
| 8   | **Privacy**                               | (assistant rule)                                                                                                                               | The user's email and personal details were never sent to outside services. Fetches from tools used a generic User-Agent.                                                                                                                                                    |

**How the user communicates:** short messages, typos, decisive ("approved"). They often ask "why is this?" with a screenshot. When the assistant offered a choice, the user usually picked the recommended option, with two exceptions: hosting (picked free Option B over the recommended paid VPS) and ML hosting (picked "C, launch without it").

**Machine:** Windows 11, i5-12500H (12 cores), 16 GB RAM, Intel Iris Xe (no NVIDIA), Node 22, pnpm 12, Python 3.13, Docker with Compose. The project is on `D:\WILDLIFE_SIGHTING`. Commands are run in PowerShell.

---

## 3. How the scope evolved

| When            | Change                                                                                                                                           | Why                                                                                    |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| Phase 0         | Migration 0000 only enables PostGIS; tables arrive in the phase that needs them                                                                  | Keep each phase self-contained                                                         |
| Phase 1         | Added a `refresh_tokens` table (not in the roadmap's data model)                                                                                 | Needed for real logout and theft detection                                             |
| Phase 1         | Added a light login rate limit early (10 per 15 min)                                                                                             | Cheap protection; the roadmap had it in Phase 6                                        |
| Phase 2         | Sensitive-location rounding moved into Phase 2                                                                                                   | The API first returns locations in Phase 2                                             |
| Phase 2         | Species list: proposed ~70, built **83** Chandigarh species with 10 sensitive                                                                    | Fuller coverage of the test area                                                       |
| Phase 3         | Added a `public_location` column                                                                                                                 | Found a location-leak attack (see §6)                                                  |
| Phase 3         | The map became the home page `/`                                                                                                                 | The map is the product                                                                 |
| Phase 4         | Added a daily refresh-token cleanup; **skipped** cleanup of unused Cloudinary uploads                                                            | Free tier's 25 GB won't fill at campus scale                                           |
| Phase 4         | 4xx from the ML service → no retries (UnrecoverableError)                                                                                        | A bad image fails every time                                                           |
| Phase 5         | **Cut:** likes, follows, following feed, notifications                                                                                           | Medium-scale rule                                                                      |
| Phase 5         | Leaderboard by **SQL query**, not the roadmap's Redis sorted set                                                                                 | Always correct, nothing to keep in sync                                                |
| Phase 5         | Badges computed on the fly (no table)                                                                                                            | Nothing to keep in sync                                                                |
| Phase 6         | **Dropped the PWA**                                                                                                                              | User: "this is just a website"                                                         |
| Phase 6         | Hosting: proposed paid VPS (Option A) → user chose **free managed services (Option B)**                                                          | "we have to keep everything free"                                                      |
| Phase 6         | Wildlife check: proposed reusing BioCLIP → built with a **second, general CLIP model**                                                           | BioCLIP called a reindeer "people" and a dessert "a macaque"                           |
| Phase 6         | Token cleanup: BullMQ schedule → **plain `setInterval`**                                                                                         | A scheduled BullMQ job polls Redis every 10 s, which would use up Upstash's free quota |
| Phase 6         | Global rate limit 300 → **1000 per 15 min**                                                                                                      | Panning the map makes many requests; shared campus wifi                                |
| Post-6 (24 Nov) | Demo data 2,000 → **150** sightings at real nature spots across 5 cities                                                                         | User: "we should reduce the number of already put entries"                             |
| Post-6          | **Chandigarh-only → India-wide**: 83 → **349** species, each with a written description; map starts on all of India, then the visitor's location | User: "is this targeted only to chandigarh?"                                           |
| Post-6          | Pin click: popup → **side panel** (desktop) / bottom sheet (phone), with `?s=<id>` in the URL                                                    | User wanted something like an Everglades site they screenshotted                       |
| Post-6          | Added share links `/s/<id>` with link previews, Share button, About page, favicon, og.png                                                        | User wants to post on X and get friends using it                                       |
| Deploy (24 Nov) | **ML service not deployed** (option C)                                                                                                           | Hugging Face Docker Spaces now need the $9/month PRO plan                              |
| Review (25 Nov) | Map tiles: OpenStreetMap → (CARTO tried) → **Esri World Street Map**                                                                             | OSM labels in local scripts looked messy; CARTO now needs an API key                   |
| Review          | Shared links zoom in; welcome card moved; leaderboard icon in the phone header; bottom sheet title fixed; per-page tab titles                    | Fixes 2–7 from the review                                                              |

---

## 4. Architecture: first plan vs what was built

**Phase 0 plan:**

- `client/`: React, Vite, Tailwind
- `api/`: Express, Drizzle
- `ml/`: FastAPI
- Docker Compose with `postgis/postgis:16-3.4` and `redis:7`
- pnpm workspaces
- GitHub Actions for lint and typecheck

**What stayed the same:** the three-folder monorepo, Express, Drizzle, pnpm, and Docker Compose for local Postgres and Redis.

**Major changes over time:**

1. **Vite dev proxy** (Phase 1): the client calls `/api/...` on its own origin and Vite forwards it to `:4000`. This made the `SameSite=Strict` refresh cookie work without CORS changes. The same idea was reused in production through Vercel rewrites.
2. **Two location columns** (Phase 3): `location` (exact) and `public_location` (rounded for sensitive species). Every public search uses `public_location`.
3. **Server-side clustering** (Phase 3) with `ST_SnapToGrid` and `GROUP BY`, not a client-side cluster library.
4. **BullMQ worker inside the API process** (Phase 4), in its own file so it can be split out later.
5. **A stateless ML service** (Phase 4): it gets the species list with each request and never touches the database.
6. **A second ML model** (Phase 6) for the wildlife check.
7. **Production topology** (Phase 6 and deploy), shown below. The ML service, which needs about 1.5 GB of RAM, is not deployed.

```
Browser ──► Vercel (static React build, wildlife-sighting.vercel.app)
               │  rewrites /api/* and /s/:id
               ▼
            Render free web service (Express API + BullMQ worker, Singapore)
               ├──► Neon Postgres 17 + PostGIS 3.6 (Singapore, pooled URL)
               ├──► Upstash Redis (Singapore, rediss://)
               ├──► Cloudinary (signing, delete, URL transforms)
               └──► ML service — NOT DEPLOYED (ML_SERVICE_URL left unset)
Browser ──► Cloudinary directly for photo upload and image delivery
Browser ──► Esri tile server for map tiles
```

---

## 5. Features: added, removed, redesigned

| Feature                                                                                 | Status                                                      | Notes                                                                                                              |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Sign up / log in / log out / stay logged in across reloads                              | ✅                                                          | 14 auth tests; live run in Phase 1; used live in production                                                        |
| Refresh token rotation with reuse detection                                             | ✅                                                          | Tested                                                                                                             |
| Public profiles without email                                                           | ✅                                                          | Tested                                                                                                             |
| Post a sighting with a photo (EXIF location/time, browser resize, signed direct upload) | ✅                                                          | Real sambar photo uploaded locally and live by the user's account. The browser resize was not watched step by step |
| Drop-a-pin location picker when there's no GPS                                          | 🟡                                                          | Code exists; the user was asked to try it; no record of its result                                                 |
| HEIC fallback (upload the original)                                                     | 🟡                                                          | Logic exists; never tested with a real iPhone file                                                                 |
| Sightings list with cursor pagination, All / Needs ID tabs                              | ✅                                                          | Tests                                                                                                              |
| Sighting detail page with map, description, IDs, comments, share, report, delete        | ✅                                                          | Tests for the API; the page was screenshotted during the review                                                    |
| Delete own sighting (removes the Cloudinary image too)                                  | ✅ API test (the Cloudinary call is skipped for test ids)   | Real Cloudinary delete 🟡                                                                                          |
| Sensitive species location rounding (~3 km grid)                                        | ✅                                                          | Tests, plus a live check in Phase 2                                                                                |
| Leak-proof area/radius search on `public_location`                                      | ✅                                                          | A dedicated test                                                                                                   |
| Map with server-side clusters, filters, near me, URL state                              | ✅                                                          | Tests; checked against 2,000 demo points with timing (~35 ms); screenshotted in the review                         |
| Stacked pins at the same point → numbered marker with a list                            | 🟡                                                          | Client code; no automated test                                                                                     |
| Side panel (desktop) / bottom sheet (phone), `?s=<id>`                                  | ✅                                                          | Playwright screenshots during the review                                                                           |
| Shared `?s=` link zooms the map to the sighting                                         | ✅                                                          | Checked live: z=12 at Chandigarh for the sensitive sambar                                                          |
| ML species suggestions (BioCLIP) on the Add page                                        | ✅ locally with mocks and real model / ❌ not in production | Tests mock the ML client; the real model was run by hand; **not deployed**                                         |
| ML "not wildlife" flag (CLIP ViT-B-32)                                                  | ✅ locally / not in production                              | 60 iNaturalist photos: 59 passed, 1 false flag                                                                     |
| Model accuracy stat (`/api/stats/model`)                                                | ✅ API test / shows nothing live                            | Needs ML suggestions on verified sightings, so it is empty in production                                           |
| Identifications and the Verified rule                                                   | ✅                                                          | Tests plus a live two-account run in Phase 5                                                                       |
| Comments (flat, delete own)                                                             | ✅                                                          | Tests                                                                                                              |
| Life list, badges (5)                                                                   | ✅                                                          | Tests                                                                                                              |
| Weekly leaderboard (Mon–Sun IST)                                                        | ✅                                                          | Tests                                                                                                              |
| Reports, 3-report auto-hide, admin queue, restore/delete                                | ✅                                                          | Tests plus a live run in Phase 6                                                                                   |
| `pnpm make-admin`                                                                       | ✅ locally                                                  | On the production database: 🟡 (the user was told how; no confirmation)                                            |
| Campus challenges (circle, dates, leaderboard, found list, map, banner)                 | ✅ API tests                                                | No challenge has been created in production                                                                        |
| Rate limits on every route                                                              | ✅                                                          | Tested shape and 429                                                                                               |
| Request IDs, pino logs, client crash reports                                            | ✅                                                          | Tested                                                                                                             |
| Error boundary crash screen                                                             | 🟡                                                          | Code; never seen triggered                                                                                         |
| Share links `/s/<id>` with OG/Twitter tags                                              | ✅                                                          | Tests; checked live that og:image used the real domain                                                             |
| WhatsApp/X preview cards actually rendering                                             | 🟡                                                          | The user was asked to paste a link into WhatsApp; no confirmation recorded                                         |
| About page, favicon, og.png                                                             | ✅                                                          | Load live (200)                                                                                                    |
| Per-page tab titles                                                                     | ✅                                                          | Checked in Playwright                                                                                              |
| Nightly database backup (GitHub Action)                                                 | 🟡                                                          | The workflow exists; the `DATABASE_URL` secret had not been confirmed as set; never seen running                   |
| UptimeRobot keep-awake                                                                  | 📋 (user's task)                                            | Not confirmed as done                                                                                              |
| Lazy-loaded map pages (bundle 600 KB → 265 KB)                                          | ✅                                                          | Build output                                                                                                       |
| PWA / installable app                                                                   | ❌ dropped                                                  | User decision                                                                                                      |
| Likes, follows, following feed, notifications                                           | 📋 not built                                                | Cut in Phase 5                                                                                                     |
| Redis sorted-set leaderboard                                                            | ❌ rejected                                                 | SQL instead                                                                                                        |
| Cleanup of unused Cloudinary uploads                                                    | 📋 not built                                                | Deliberately skipped                                                                                               |
| NSFW model                                                                              | ❌ rejected                                                 | RAM cost; reports cover it                                                                                         |
| Sentry alerts                                                                           | 📋 optional later                                           | Not built                                                                                                          |
| Separate worker process                                                                 | 📋 possible later                                           | The code is structured for it                                                                                      |
| ML hosted on Oracle Cloud Always Free                                                   | 📋 planned "C now, then B"                                  | Not started                                                                                                        |
| README screenshots and live link                                                        | 📋 user's task                                              | Suggested for the resume                                                                                           |

---

## 6. Important conversations and decisions (only in the chat)

### 6.1 Phase 0 decisions (approved as recommended)

- **Express over NestJS:** simpler, and it shows how the pieces fit together.
- **Drizzle over Prisma or Knex:**
  - Prisma marks PostGIS columns "Unsupported", so they'd need raw SQL.
  - Knex has no types.
- **pnpm workspaces:** already installed.
- **Tables per phase:** each table arrives with the phase that needs it.
- **Local `git init` first**, pushed to GitHub later.

### 6.2 Phase 1 decisions

- **Refresh tokens in Postgres, not Redis.**
- **Login by email only.**
- **Light login rate limit now.**
- **Vitest and Supertest tests** against a separate `wildlife_test` database.
- **Visual style:** off-white background, forest-green accent, Inter font, rounded cards, dark mode that follows the system.
- **Deferred:**
  - Old tokens pile up, so a cleanup job was planned for Phase 4.
  - The cookie only works on the same domain, so this was flagged for the deploy.

### 6.3 Phase 2 decisions

- **Cloudinary over Cloudflare R2:** on-the-fly thumbnails and signed uploads. R2 has no resizing.
- **Leaflet brought in now**, for the pin picker and the detail map.
- **"Not sure" allowed**, which leaves the sighting at Needs ID.
- **Sensitive species**, chosen for these reasons:
  - Owls: trafficked for black-magic rituals in India.
  - Peafowl and leopard.
  - Pangolin, Bengal monitor and flapshell turtle: Schedule I species that are poached.
  - Sambar.
- **Privacy argument for resizing:** resizing the photo in the browser strips its GPS data. Without that, anyone could download the photo and read the exact spot, even for a sensitive species.

### 6.4 Phase 3: the location leak (the most important insight in the project)

Phase 2 already rounded sensitive locations in API _responses_. But the area and radius _searches_ would run on the exact location. An attacker could:

- query smaller and smaller boxes around an owl and watch when it drops out, or
- run "near me" circles from three points and triangulate.

The rounded response wouldn't help, because the search itself leaks the position.

**Fix:** a `public_location` column that holds the rounded point for sensitive species and the exact point for the rest. It has its own GIST index, and every public search uses it. It is recalculated whenever the species changes (Phase 5 votes). A test proves that a tiny box and a 500 m circle around the owl's real position return nothing.

### 6.5 Phase 4 hardware conversation

- **User:** "i dont have a NVIDIA GPU. we have to make this on a medium scale only."
- **Plan:** BioCLIP on the CPU. Estimated at 0.5–1 s per photo; measured at **0.14 s**.
- **Design:**
  - The species list is sent with every request, and its text embeddings are cached.
  - The worker runs inside the API.
  - Results are kept in Redis for 1 hour and polled every 1 s, giving up after 30 s.
- **BioCLIP's confidence is over-confident** (it often says 100%). Treat it as a ranking, not a probability.

### 6.6 Phase 5 scope negotiation

The assistant proposed cutting likes, follows, feed and notifications. The user approved.

- **Verified rule:** at least 2 votes and at least ⅔ agreement. The poster's own pick counts as a vote.
- **The model never votes.**
- **Life list** counts any sighting that has a species, with a ✓ for verified ones.

### 6.7 Phase 6 hosting debate

- **Assistant's pick, Option A:** one €4–6/month VPS with Docker Compose and Caddy. Everything in one place, nothing sleeps, one domain.
- **User's pick:** "i like option B, we have to keep everything free".
- **Option B's known risks, explained at the time:**
  - Hugging Face Docker Spaces might need PRO (the docs and blogs disagreed).
  - BullMQ's idle polling could burn through Upstash's 500K commands a month.
  - Render sleeps after 15 minutes.
  - The repo must be private for the backups, because the dump contains emails.
- **Oracle Cloud Always Free** (ARM, up to 24 GB RAM) was mentioned as a free way to run Option A.

### 6.8 "what is this challenge?"

The user didn't know what the roadmap's "campus challenge" meant. The assistant explained it as a **BioBlitz**: a time-limited event in one place, with its own leaderboard and a species checklist. The user approved keeping it.

### 6.9 Post-Phase-6 request (24 Nov)

- **The user's points:**
  - Reduce the demo entries.
  - "is this targeted only to chandigarh?"
  - A side panel with a description, like the Everglades screenshot.
  - How to get users from X.
- **The four decisions:**
  - India-wide, ~250–300 species. 349 were built.
  - 150 demo sightings.
  - The side panel replaces the popup.
  - Per-sighting link previews.
- **The descriptions were written by the assistant**, not copied from Wikipedia, to avoid licence problems.

### 6.10 Deployment session (24 Nov)

The full step-by-step guide is in [DEVELOPMENT_HISTORY.md](DEVELOPMENT_HISTORY.md#deployment-log-24-nov-2026). The key moments:

- **Neon migrate failed:** the user had typed the `<` `>` placeholder brackets into the URL.
- **Upstash:** "i have to create database?" Yes, the free plan, in Singapore, using the TCP `rediss://` URL.
- **Hugging Face:** "sdk docker takes money. it is not free". The user confirmed the paywall, and the assistant's guide had been out of date. The user chose **option C** (launch without ML), with Oracle Always Free as the later plan.
- **Render address:** it came out as `wildlife-api-2bjq.onrender.com` (with a suffix), so `client/vercel.json` was updated.
- **Vercel:** it offered a "Services" multi-app setup with an agent prompt. The user was told **not** to follow it and to set the Root Directory to `client`. Vercel functions can't keep the BullMQ worker and the Redis connection alive.
- **Two missing settings after the first deploy:**
  - `VITE_SITE_URL` (og:image pointed to localhost).
  - `CLIENT_URL` on Render was still the placeholder.
  - Both were fixed and verified.

### 6.11 Launch review (24–25 Nov)

The user asked: "go through the website and tell me if its acceptable for me to post on X." The assistant ran Playwright against every page at desktop and phone sizes.

**Verdict:** "Not yet". There were no crashes, but:

1. Only one sighting on the whole map. The user's task: post 15–25 real ones and get friends to confirm IDs.
2. The welcome card covered the panel's ✕ on desktop and covered north India on phones.
3. Map labels showed in Urdu, Chinese and Tibetan scripts (OSM's default).
4. A shared link didn't zoom in.
5. Guests on phones couldn't find the Leaderboard.
6. The bottom sheet showed the species name twice.
7. Every tab had the same title.

**Resume advice:**

- Set up UptimeRobot before posting.
- Add README screenshots and the live link.
- Post a 20–30 s screen recording.
- Be honest that ML is off in the live version, while still citing its measured accuracy.

The user approved fixes 2–7, which were built, pushed and verified live.

### 6.12 The atlas and this archive

- **25 Nov:** "create a highly detailed map of all the things we did… leave nothing." This produced a 26-section HTML atlas, published as a private Claude artifact. A copy is in this folder.
- **26 Nov:** this archive was requested. The user is rebuilding the project to learn.

---

## 7. Mistakes made during development (and what was learned)

These were made by the assistant unless noted otherwise. Each is explained in full in [DEVELOPMENT_HISTORY.md](DEVELOPMENT_HISTORY.md#bugs-and-root-causes).

1. **Generated PostGIS SQL was broken.** drizzle-kit wrapped `geography(Point, 4326)` in double quotes, which Postgres rejects. Fixed by hand in migrations 0002 and 0007, and documented in the README. Lesson: always read the generated migration SQL.
2. **A test mock wasn't applying.** `tests/setup.ts` imported the jobs module at the top, so the real ML client loaded before `vi.mock` could swap it. Fixed with a dynamic import inside `afterAll`.
3. **Test photo ids repeated across runs**, which caused BullMQ job-id collisions with leftover jobs. Fixed by using `randomUUID()`.
4. **Retries were wasted on bad images.** A 422 from the ML service was retried three times. Fixed by throwing `UnrecoverableError` for 4xx responses.
5. **A real race condition, first written off as a flaky test.** `getSuggestionStatus` read the job and then its state. If the job finished in between, it looked "completed" with no result, and the route crashed with a 500. Fixed by reading the state first. It had been in the code since Phase 4.
   - **Mistake:** two commits were made while that test was failing, so those points in the history have a failing test.
6. **BioCLIP was a bad wildlife detector** (it called a reindeer "people"). It was replaced by a general CLIP model.
7. **Deferred cleanup would have burned the Redis quota.** A BullMQ repeatable job keeps the worker polling every 10 s. It was replaced with `setInterval`.
8. **The global rate limit of 300 was too low** for map panning on shared wifi. It was raised to 1000.
9. **`app.ts` was left out of the Phase 5 commits**, so it was committed separately ("registered the community, leaderboard and stats routes").
10. **A type error was committed in the hardening test.** It was fixed in the next commit ("fixed types in the hardening test").
11. **The deploy guide was out of date about Hugging Face.** Its free Docker Spaces no longer exist. The user caught it.
12. **The Render URL was assumed** to be `wildlife-api.onrender.com`. It had a `-2bjq` suffix.
13. **The README still said 2,000 demo sightings** after the change to 150. Fixed in commit `da7d7b7`.
14. **CARTO tiles were chosen without checking** that they now need an API key. They showed "API KEY REQUIRED", so Esri was used instead.
15. **The long Esri attribution wrapped** over the phone buttons, so it was shortened.
16. **The user typed placeholder brackets** `<...>` into the Neon URL. The lesson was to say clearly that the brackets mark a placeholder.
17. **Shell problems on Windows:**
    - Bash heredocs mangled backtick template literals and Windows backslash paths.
    - Python opened files as cp1252 by default and crashed on UTF-8.
    - The lesson was to use the file tools, or `encoding='utf-8'`, and forward slashes.
18. **The first atlas draft had two inaccuracies** (how `geography.ts` decodes points, and some test descriptions). They were corrected before publishing.

---

## 8. Debugging sessions and their resolutions

| Session                                                             | Symptom                                               | Root cause                                                                                              | Resolution                                                                                                                                                 |
| ------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Migration quoting (Phase 2)                                         | `type "geography(Point, 4326)" does not exist`        | drizzle-kit quoted the whole custom type string                                                         | Removed the quotes by hand                                                                                                                                 |
| pnpm build scripts (Phase 0)                                        | pnpm 12 blocked install scripts                       | New pnpm default                                                                                        | `allowBuilds: { esbuild: true, msgpackr-extract: false }` in pnpm-workspace.yaml                                                                           |
| Zod 4 and Express 5 types                                           | Type errors                                           | New APIs: `z.email()`, `z.url()`, `z.flattenError`; Express 5 params typed `string \| string[]`         | Updated to the Zod 4 API; wrapped params in `String()`                                                                                                     |
| Cloudinary signing types                                            | TypeScript rejected 4 arguments to `api_sign_request` | SDK typings                                                                                             | Called it with 2 arguments (same result)                                                                                                                   |
| Postgres down overnight                                             | API couldn't connect                                  | Docker container had stopped                                                                            | `docker compose up -d`                                                                                                                                     |
| vi.mock ignored                                                     | Tests called the real ML client                       | Static import in setup.ts                                                                               | Dynamic import                                                                                                                                             |
| Wikimedia 403                                                       | ML test downloads failed                              | The allowlist blocked thumb.wikimedia.org, and Wikimedia needs a User-Agent                             | Added a User-Agent; tested with Cloudinary demo and iNaturalist images instead                                                                             |
| `dataUpdateCount` missing                                           | TS error in the suggestions hook                      | Not on TanStack results                                                                                 | Used `dataUpdatedAt`                                                                                                                                       |
| Flaky suggestion test                                               | Sometimes a 500                                       | Race in `getSuggestionStatus`                                                                           | Read the state first                                                                                                                                       |
| Cloudinary "missing permissions (actions=["create"])" (user, local) | Upload refused                                        | The user's API key had a restricted role                                                                | Use the Root key or an Admin role; restart `pnpm dev`                                                                                                      |
| Neon `pnpm db:migrate` failed with only a spinner                   | `ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL`                   | drizzle-kit hides the error; the URL contained `<` `>`                                                  | Typed it without brackets. Also advised removing `&channel_binding=require` if present, and running `pnpm exec tsx src/db/migrate.ts` for a readable error |
| HF Docker paywall                                                   | Space creation needed PRO                             | HF policy change in 2026                                                                                | Launched without ML                                                                                                                                        |
| Vercel "Multiple applications detected"                             | Offered Services mode                                 | Vercel auto-detected the monorepo                                                                       | Root Directory = `client`                                                                                                                                  |
| Preview image pointed to localhost                                  | og:image was `http://localhost:5173/og.png`           | `VITE_SITE_URL` was not set at build time                                                               | Set it on Vercel and redeploy                                                                                                                              |
| Share links went to a placeholder                                   | `CLIENT_URL` unset                                    | Not filled after Vercel                                                                                 | Set it on Render                                                                                                                                           |
| 502s from the live API (25 Nov morning)                             | First requests failed for about a minute              | Render free tier sleeping overnight, and a redeploy after an env change (`x-render-routing: no-deploy`) | Recommended UptimeRobot every 5–10 min                                                                                                                     |
| Playwright couldn't launch                                          | Chromium version mismatch                             | Installed browser build 1243                                                                            | Passed `executablePath`                                                                                                                                    |
| CARTO tile "API KEY REQUIRED"                                       | Every tile showed text                                | CARTO policy                                                                                            | Switched to Esri                                                                                                                                           |

---

## 9. Known limitations (current)

- **Production:**
  - The ML service is off, so there are no suggestion chips, no wildlife flag, and no model-accuracy number.
  - When `ML_SERVICE_URL` is unset it defaults to `http://localhost:8000`. On Render, suggestion jobs are still queued and fail after 3 tries, and the chips area says "Species suggestions aren't available right now." (See §11 corrections.)
- **Cold starts:** Render free sleeps after 15 minutes idle and takes about a minute to wake. UptimeRobot was recommended but isn't confirmed.
- **Rate limits are in memory.** They reset whenever Render restarts or sleeps, and they wouldn't work across several instances.
- **The global rate limiter keys by IP**, because it runs before authentication sets `req.userId`. Only the per-route write limiters count per user.
- **The health check returns 503 if Redis is unreachable.** If Upstash ever runs out of quota, Render's health check would fail too.
- **Unused uploads** (photos uploaded but never posted) stay in Cloudinary forever.
- **No email verification and no password reset.**
- **No editing** of sightings or comments. Delete and re-post only.
- **A hidden (reported) sighting can still be voted on by its id.** `lockSighting` doesn't check `hidden_at`, and comments on it are still listed through the API. These are minor gaps found while writing this archive; they were not fixed.
- **The weekly leaderboard counts by `created_at`** (when posted), not when observed. This is by design ("posted this week"), but it differs from challenges, which use `observed_at`.
- **The model was tested on 75 iNaturalist photos:** 81% top-1 and 91% top-3. Real phone photos will probably score lower.
- **The species list is fixed** at 349 species. The model can only suggest names from it, and people can only pick from it.
- **No automated frontend tests.** The UI was checked by hand and with Playwright screenshots.
- **The live map has very little real data** (1 real sighting at review time).

---

## 10. Current project state (26 Nov 2026)

- **Code:**
  - 52 commits on `main`, pushed to a **private** GitHub repo.
  - Lint and typecheck pass (re-checked 26 Nov).
  - API tests: 86 at the last count (see TESTING_AND_SECURITY for the re-run).
  - 9 ML pytest tests.
- **Live:**
  - Website: https://wildlife-sighting.vercel.app
  - API: https://wildlife-api-2bjq.onrender.com (health showed PostGIS 3.6 and redis true on 25 Nov)
  - Database: Neon Postgres 17, Singapore, with 349 species seeded
  - Redis: Upstash, Singapore
  - Photos: Cloudinary
  - ML: not deployed
- **User's own open tasks:**
  1. UptimeRobot monitor on `/api/health`.
  2. GitHub secret `DATABASE_URL` (Neon **direct** URL) so the nightly backup runs.
  3. `pnpm make-admin <username>` against the live database (pooled URL).
  4. Post 15–25 real sightings and get 2–3 friends to confirm IDs.
  5. Record a 20–30 s screen video for X.
  6. Add README screenshots and the live link.
  7. Optional: host the ML service on Oracle Cloud Always Free.
- **What the user is doing now:** rebuilding the whole project independently, to learn TypeScript and PostgreSQL. See [REBUILD_ROADMAP.md](REBUILD_ROADMAP.md) and [AI_HANDOVER.md](AI_HANDOVER.md).

---

## 11. Corrections made while writing this archive

The code was re-read in full while writing this archive. These points correct earlier statements in the conversation or the atlas:

1. **"Leave `ML_SERVICE_URL` empty and the API skips suggestions quietly"** was not accurate.
   - The env schema has `ML_SERVICE_URL: z.url().default('http://localhost:8000')`. If the variable is **absent**, it falls back to localhost. If it were set to an **empty string**, `z.url()` would reject it and the API would refuse to start.
   - Since the live API runs, the variable must be absent. So the client still asks for suggestions, the API still queues a job, and the worker tries localhost three times before marking it failed. The user sees "Species suggestions aren't available right now."
   - Nothing breaks, but it isn't "skipped". A cleaner version would skip queueing when no ML URL is configured.
2. **The test count is confirmed:** `pnpm test` re-run on 26 Nov 2026 shows **9 test files, 86 tests, all passing** (79 s). `pnpm lint` and `pnpm typecheck` also pass.
3. **Sensitive species count:** 51 of the 349 (birds 17, mammals 20, reptiles and amphibians 12, insects and other 2), confirmed by counting the seed files.
4. **Species group counts:** birds 209, mammals 47, reptiles 28, amphibians 10, insects 50, other 5 (total 349), confirmed by counting the seed files.

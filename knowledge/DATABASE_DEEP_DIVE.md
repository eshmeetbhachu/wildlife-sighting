# Database Deep Dive

PostgreSQL with PostGIS, defined in `api/src/db/schema.ts` and built by 9 SQL migrations. All of it is verified by the API test suite (86 tests), which runs every migration against a fresh `wildlife_test` database.

---

## 1. Entity-relationship overview

```
users 1───* refresh_tokens            (cascade delete)
users 1───* sightings                 (cascade)
species 1─* sightings.species_id      (nullable = "not sure"; no cascade)
sightings 1─* ml_suggestions          (cascade; PK = sighting_id + rank)
sightings 1─* identifications *─1 users     (cascade both; UNIQUE sighting_id+user_id)
identifications *─1 species
sightings 1─* comments *─1 users      (cascade both)
reports: exactly one of sighting_id / comment_id (CHECK), reporter_id → users (cascade)
challenges (stand-alone: centre point + radius + dates)
```

Deleting a **user** cascades to their tokens, sightings (and, through those, other people's votes, comments and reports on them), their own identifications, comments and reports. Deleting a **sighting** cascades to its suggestions, identifications, comments and reports. **Species** are never deleted: the foreign keys have no cascade, so a species that is in use can't be removed.

---

## 2. Enums (Postgres `CREATE TYPE ... AS ENUM`)

| Enum              | Values                                            | Added in |
| ----------------- | ------------------------------------------------- | -------- |
| `species_group`   | bird, mammal, reptile, amphibian, insect, other   | 0002     |
| `sighting_status` | needs_id, verified                                | 0002     |
| `location_source` | exif, manual                                      | 0002     |
| `report_reason`   | not_wildlife, inappropriate, spam, wrong_location | 0006     |
| `user_role`       | user, admin                                       | 0006     |

**Why enums rather than text with a CHECK:** they are type-safe in the database, and Drizzle infers TS unions from them. The downside is that adding a value needs `ALTER TYPE ... ADD VALUE`.

---

## 3. Tables, column by column

### `users` (0001, +role in 0006)

| Column                 | Type                                | Notes                                                                                       |
| ---------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------- |
| id                     | uuid PK default `gen_random_uuid()` | Random, so ids can't be enumerated                                                          |
| username               | text UNIQUE NOT NULL                | Lowercase `[a-z0-9_]{3,20}`, enforced in Zod rather than the database                       |
| email                  | text UNIQUE NOT NULL                | Stored lowercase; never sent publicly                                                       |
| password_hash          | text NOT NULL                       | bcrypt with 12 rounds                                                                       |
| role                   | user_role default 'user'            | Read fresh on every admin request                                                           |
| created_at, updated_at | timestamptz default now()           | `updated_at` uses Drizzle's `$onUpdate(() => new Date())`, which is app-side, not a trigger |

### `refresh_tokens` (0001)

| Column     | Type                                         | Notes                                                                 |
| ---------- | -------------------------------------------- | --------------------------------------------------------------------- |
| id         | uuid PK                                      |                                                                       |
| user_id    | uuid FK→users ON DELETE CASCADE, btree index |                                                                       |
| token_hash | text UNIQUE                                  | SHA-256 hex of the raw token                                          |
| expires_at | timestamptz                                  | now + 30 days                                                         |
| revoked_at | timestamptz null                             | Set when the token is used (rotated) or when all sessions are revoked |
| created_at | timestamptz                                  |                                                                       |

Lifecycle:

1. **Issued** on login, signup or refresh.
2. **Revoked** when it is used for a refresh.
3. **Deleted** on logout.
4. **Deleted by the daily cleanup** once expired.

Revoked-but-unexpired rows must be kept, because they are how reuse is detected.

### `species` (0002, +description in 0008)

| Column          | Type                                   | Notes                                                                                                      |
| --------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| id              | integer `GENERATED ALWAYS AS IDENTITY` | The modern alternative to `serial`                                                                         |
| common_name     | text                                   |                                                                                                            |
| scientific_name | text UNIQUE                            | The natural key: the seed upserts on it, and the ML service's labels contain it                            |
| group           | species_group                          | `group` is a reserved word in SQL, hence the quoting in raw SQL (`sp.group` works because it is qualified) |
| description     | text default ''                        | 2–3 sentences written for each of the 349 species                                                          |
| is_sensitive    | boolean default false                  | 51 species                                                                                                 |

### `sightings` (0002, +public_location 0003, +photo_flag/hidden_at 0006)

| Column                    | Type                             | Notes                                                                                  |
| ------------------------- | -------------------------------- | -------------------------------------------------------------------------------------- |
| id                        | uuid PK                          |                                                                                        |
| user_id                   | uuid FK cascade                  |                                                                                        |
| species_id                | integer FK null                  | null = not sure; otherwise the _current community answer_, recomputed after every vote |
| status                    | sighting_status default needs_id |                                                                                        |
| photo_public_id           | text UNIQUE                      | Cloudinary id; the unique constraint stops the same upload being posted twice          |
| photo_url                 | text                             | Transformed delivery URL                                                               |
| photo_width, photo_height | integer                          | Lets the client reserve the layout space, which avoids layout shift                    |
| location                  | geography(Point,4326) NOT NULL   | **Exact**; only the owner sees it, and challenge counting uses it                      |
| public_location           | geography(Point,4326) NOT NULL   | **What everyone else sees and every search runs on**                                   |
| location_source           | location_source                  | exif or manual                                                                         |
| observed_at               | timestamptz                      | When the animal was seen (from EXIF or the form)                                       |
| note                      | text null                        | ≤500 characters (Zod)                                                                  |
| photo_flag                | text null                        | e.g. "a screenshot", from the wildlife check                                           |
| hidden_at                 | timestamptz null                 | Set after 3 reports; hidden sightings are left out of every public query               |
| created_at                | **timestamptz(3)** default now() | Millisecond precision so the cursor round-trips through a JS Date                      |

Indexes:

- `sightings_location_idx`: GIST(location). Used by challenge `ST_DWithin`.
- `sightings_public_location_idx`: GIST(public_location). Used by map, bbox and nearby queries.
- `sightings_created_at_idx`: btree(created_at DESC, id DESC). Matches the list's `ORDER BY` and cursor comparison exactly.
- `sightings_observed_at_idx`: btree. Date filters.
- `sightings_user_id_idx`: btree. Profiles, stats, leaderboard grouping.
- `sightings_species_id_idx`: btree. Species filter and joins.

### `ml_suggestions` (0004)

| Column                     | Notes                                             |
| -------------------------- | ------------------------------------------------- |
| sighting_id FK cascade     |                                                   |
| rank                       | 1, 2, 3                                           |
| species_id FK              |                                                   |
| confidence                 | `real` (float4) 0–1                               |
| model                      | e.g. "bioclip"                                    |
| created_at                 |                                                   |
| **PK (sighting_id, rank)** | A composite natural key; there is no surrogate id |

It is kept separate from `identifications` **on purpose**: the model is a hint and must never count as a vote.

### `identifications` (0005)

| Column                            | Notes                                                                          |
| --------------------------------- | ------------------------------------------------------------------------------ |
| id uuid PK                        |                                                                                |
| sighting_id, user_id FKs cascade  |                                                                                |
| species_id FK                     |                                                                                |
| created_at timestamptz(3)         | Reset when the vote _changes_ species; used for tie-breaks                     |
| **UNIQUE (sighting_id, user_id)** | One current vote per person, which is what makes the `ON CONFLICT` upsert work |

Migration 0005 **backfills**: `INSERT INTO identifications SELECT id, user_id, species_id, created_at FROM sightings WHERE species_id IS NOT NULL`. Every sighting that already existed got its poster's vote.

### `comments` (0005, +hidden_at 0006)

id, sighting_id, user_id, body, hidden_at, created_at. The index on (sighting_id, created_at) matches "this sighting's comments, oldest first".

### `reports` (0006)

| Column                                                              | Notes                                                                                                                                               |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| sighting_id null FK cascade, comment_id null FK cascade             | **CHECK `(sighting_id IS NULL) <> (comment_id IS NULL)`**: exactly one target                                                                       |
| reporter_id FK cascade                                              |                                                                                                                                                     |
| reason                                                              | report_reason                                                                                                                                       |
| resolved_at                                                         | Set when an admin restores the item, so old reports stop counting                                                                                   |
| UNIQUE (sighting_id, reporter_id), UNIQUE (comment_id, reporter_id) | One report per person per target. NULLs are distinct in a unique index, so a comment report (sighting_id NULL) never collides with sighting reports |

### `challenges` (0007)

| Column                  | Notes                                                |
| ----------------------- | ---------------------------------------------------- |
| id identity             |                                                      |
| slug unique             | URL `/challenges/:slug`                              |
| title, description      |                                                      |
| center geography(Point) | The quotes were removed by hand in the generated SQL |
| radius_m integer        | 50–20000 (script validation)                         |
| starts_at, ends_at      | `[start, end)` half-open interval                    |
| created_at              |                                                      |

---

## 4. The migrations, one by one

| File                                          | Contents                                                                                                                                                                                                                    | Hand edits                                             |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `0000_enable_postgis.sql`                     | `CREATE EXTENSION IF NOT EXISTS postgis;`                                                                                                                                                                                   | Written by hand                                        |
| `0001_users_and_refresh_tokens.sql`           | Both tables, FK, index                                                                                                                                                                                                      | —                                                      |
| `0002_species_and_sightings.sql`              | 3 enums, species, sightings, FKs, GIST on location, created_at and user_id indexes                                                                                                                                          | **Removed the quotes** around `geography(Point, 4326)` |
| `0003_public_location_and_filter_indexes.sql` | 1. Add nullable `public_location`. 2. **Backfill**: sensitive → `ST_SnapToGrid(location::geometry, 0.03)::geography`, else location. 3. `SET NOT NULL`. 4. GIST on public_location, plus observed_at and species_id indexes | The backfill and NOT NULL steps were hand-written      |
| `0004_ml_suggestions.sql`                     | Table, composite PK, FKs                                                                                                                                                                                                    | —                                                      |
| `0005_identifications_and_comments.sql`       | Both tables, indexes, the unique index, **backfill** of the posters' identifications                                                                                                                                        | Backfill hand-written                                  |
| `0006_moderation.sql`                         | 2 enums, reports with the CHECK, `comments.hidden_at`, `sightings.photo_flag/hidden_at`, `users.role`, FKs, unique indexes                                                                                                  | —                                                      |
| `0007_challenges.sql`                         | The challenges table                                                                                                                                                                                                        | **Removed the geography quotes**                       |
| `0008_species_descriptions.sql`               | `ALTER TABLE species ADD COLUMN description text DEFAULT '' NOT NULL`                                                                                                                                                       | —                                                      |

**The "add nullable, backfill, then set NOT NULL" pattern** (0003) is the safe way to add a required column to a table that already has rows. Adding it NOT NULL straight away would fail on the existing rows.

**`--> statement-breakpoint`** markers split one file into separate statements for the migrator.

**`meta/_journal.json`** and the `NNNN_snapshot.json` files are drizzle-kit's record of the schema at each step. `db:generate` compares `schema.ts` with the latest snapshot to produce the next SQL. **Don't delete them.**

**The workflow for a schema change:**

1. Edit `schema.ts`.
2. Run `pnpm db:generate`.
3. **Read the generated SQL**: fix any geography quotes and add backfills.
4. Run `pnpm db:migrate`.
5. Commit both the SQL and the meta files.

---

## 5. How Drizzle is used here

- **Schema as code:**
  - `pgTable('name', { columns }, (table) => [indexes])`.
  - `pgEnum`, `uuid().defaultRandom()`, `integer().generatedAlwaysAsIdentity()`, `timestamp({ withTimezone: true, precision: 3 })`, `.references(() => users.id, { onDelete: 'cascade' })`.
  - `index().using('gist', col)`, `uniqueIndex().on(a, b)`, `check(name, sql\`...\`)`, `primaryKey({ columns: [...] })`.
- **Inferred types:** `typeof users.$inferSelect` → the `User` type.
- **Query builder:**
  - `db.select({...}).from(t).innerJoin(...).leftJoin(...).where(and(...)).orderBy(desc(...)).limit(n)`.
  - `db.insert(t).values(...).returning()`, `.onConflictDoUpdate({ target, set, setWhere })`, `.onConflictDoNothing()`.
  - `db.update(t).set({...}).where(...).returning({...})`, `db.delete(t).where(...).returning(...)`.
- **Operators:** `eq, and, or, isNull, inArray, gte, lt, ilike, desc, asc, count, countDistinct, sql`.
- **The `sql` template tag:**
  - Embeds raw SQL with **parameters bound safely**. `${value}` becomes `$1`, never string concatenation.
  - `${column}` references render as quoted identifiers.
  - Used for PostGIS functions, `FILTER (WHERE ...)`, window functions, row comparisons and CTEs.
- **`db.execute<RowType>(sql\`...\`)`:** fully raw queries (leaderboard, moderation queue, challenges). They return `{ rows }`with snake_case column names, which is why those files declare`Row` types with snake_case fields and map them by hand.
- **Transactions:** `db.transaction(async (tx) => { ... })`. Everything inside uses `tx`. A thrown error rolls the transaction back. The `Transaction` type is derived with `Parameters<Parameters<typeof db.transaction>[0]>[0]`.
- **Row locks:** `.for('update')` adds `FOR UPDATE`.
- **Runtime migrator:** `migrate(db, { migrationsFolder })` from `drizzle-orm/node-postgres/migrator`.

---

## 6. Every important query, explained

### 6.1 Sensitive location snapping (SQL and JS)

- **JS** (`publicLocationFor`): `round(v / 0.03) * 0.03`.
- **SQL** (the migration 0003 backfill): `ST_SnapToGrid(location::geometry, 0.03)::geography`.

Both snap to the same 0.03° grid. The `::geometry` cast is needed because `ST_SnapToGrid` works on planar geometry.

### 6.2 Bounding box (map, area list)

```sql
public_location && ST_MakeEnvelope(minLng, minLat, maxLng, maxLat, 4326)::geography
```

- `ST_MakeEnvelope` builds a rectangle.
- `&&` means "the bounding boxes overlap". For points, that is "inside the box".
- **The GIST index answers `&&` directly.** It is the cheapest spatial predicate.
- **Measured** on 2,000 demo points: small boxes used the index. A box covering most of the city used a sequential scan, which is the planner correctly deciding it is cheaper when most rows match.

### 6.3 Server-side clustering

```sql
SELECT count(*)::int,
       ST_Y(ST_Centroid(ST_Collect(p))) AS lat, ST_X(ST_Centroid(ST_Collect(p))) AS lng,
       ST_YMin(ST_Extent(p)), ST_XMin(ST_Extent(p)), ST_YMax(ST_Extent(p)), ST_XMax(ST_Extent(p)),
       (array_agg(id))[1] AS first_id
FROM sightings LEFT JOIN species ...
WHERE <bbox> AND <filters> AND hidden_at IS NULL
GROUP BY ST_SnapToGrid(p, cellSize)          -- p = public_location::geometry
```

- **`ST_SnapToGrid(p, size)`** moves each point to its grid-cell corner, so `GROUP BY` puts every point in the same cell into one group.
- **Cell size:** `cellSize = 360 / 2^zoom / 4`. At zoom z, one 256 px tile spans `360/2^z` degrees of longitude, so a quarter of that is about 64 px.
- **Per cell:**
  - `ST_Collect` gathers the group's points into a multipoint.
  - `ST_Centroid` is where the bubble is drawn.
  - `ST_Extent` gives the box to zoom into when the bubble is clicked.
- **Measured counts** (2,000 demo points over Chandigarh): zoom 10 → 4 clusters; zoom 12 → 41 clusters + 1 single; zoom 14 → 220 clusters + 141 singles. The counts always add up to 2,000. About 35 ms city-wide.
- **At zoom ≥ 17**, no grouping: up to 500 raw points.

### 6.4 Near me

```sql
WHERE ST_DWithin(public_location, ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography, radius_m)
ORDER BY public_location <-> point
LIMIT 50
-- and ST_Distance(public_location, point) AS distance
```

- `ST_DWithin` on **geography** takes metres and uses the index.
- `<->` is the K-nearest-neighbour distance operator. It can walk the GIST index in distance order.
- `ST_Distance` on geography returns metres on the spheroid.

### 6.5 Cursor pagination

```sql
WHERE (created_at, id) < ($cursorTime::timestamptz, $cursorId::uuid)
ORDER BY created_at DESC, id DESC
LIMIT limit + 1
```

- **Row-value comparison** compares created_at first, then id, which is lexicographic order.
- It is stable and fast thanks to the matching composite index.
- **Better than OFFSET:** no slowdown on deep pages, and no duplicates or skips when new rows are inserted.

### 6.6 Voting tally

```sql
SELECT species_id, count(*)::int AS votes, species.is_sensitive
FROM identifications JOIN species ...
WHERE sighting_id = $1
GROUP BY species_id, is_sensitive
ORDER BY count(*) DESC, min(identifications.created_at) ASC
```

- The first row is the winner. A tie goes to the species whose earliest vote is oldest.
- It runs inside a transaction **after** `SELECT ... FOR UPDATE` on the sighting row.

### 6.7 Upsert a vote, only when it changes

```sql
INSERT INTO identifications (sighting_id, user_id, species_id) VALUES (...)
ON CONFLICT (sighting_id, user_id) DO UPDATE
  SET species_id = excluded.species_id, created_at = now()
  WHERE identifications.species_id <> excluded.species_id
```

`excluded` is the row that was proposed for insertion.

### 6.8 User stats with FILTER

```sql
SELECT count(*), count(DISTINCT species_id),
       count(*) FILTER (WHERE status = 'verified')::int,
       count(*) FILTER (WHERE species.is_sensitive)::int
FROM sightings LEFT JOIN species ... WHERE user_id = $1 AND hidden_at IS NULL
```

`FILTER` lets one scan compute several conditional counts. `count(DISTINCT x)` ignores NULLs, so "not sure" sightings don't count as a species.

### 6.9 Life list

`GROUP BY species.id` with `min(observed_at)`, `count(*)` and `bool_or(status = 'verified')` (true if any row is verified).

### 6.10 Weekly leaderboard (window function)

```sql
WITH scores AS (
  SELECT user_id, count(DISTINCT species_id)::int AS species, count(*)::int AS sightings
  FROM sightings
  WHERE created_at >= date_trunc('week', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata'
    AND hidden_at IS NULL
  GROUP BY user_id)
SELECT rank() OVER (ORDER BY species DESC, sightings DESC)::int AS rank, users.id, users.username, species, sightings
FROM scores JOIN users ON users.id = scores.user_id
```

- **`rank()`** gives tied users the same rank and leaves gaps (1, 1, 3). The outer query takes the top 20, or filters to `user_id = viewer` for "my rank".
- **The `::int` casts** are needed because Postgres `count()` returns bigint, which node-pg returns as a **string**. Casting to int gives JS numbers.

### 6.11 Challenge "first finder"

```sql
SELECT DISTINCT ON (species_id) species_id, user_id, observed_at
FROM hits WHERE species_id IS NOT NULL
ORDER BY species_id, observed_at, id
```

`DISTINCT ON` is Postgres-only. It keeps the first row of each `species_id` group according to the `ORDER BY`. Here that is the earliest observation, with `id` breaking ties.

### 6.12 Moderation queue (CTE + JSON aggregation)

```sql
WITH open AS (SELECT sighting_id, reason, count(*)::int AS n FROM reports
              WHERE resolved_at IS NULL AND sighting_id IS NOT NULL GROUP BY sighting_id, reason)
SELECT ..., COALESCE((SELECT json_agg(json_build_object('reason', reason, 'count', n))
                      FROM open WHERE open.sighting_id = s.id), '[]') AS reports
FROM sightings s ... WHERE s.hidden_at IS NOT NULL OR s.photo_flag IS NOT NULL
   OR EXISTS (SELECT 1 FROM open WHERE open.sighting_id = s.id)
ORDER BY hidden DESC, s.created_at DESC LIMIT 100
```

- `json_agg` returns a JSON array that node-pg parses into JS objects automatically.
- `COALESCE(..., '[]')` turns "no reports" into an empty array instead of null.

### 6.13 Model accuracy

```sql
SELECT count(*)::int AS verified,
       count(*) FILTER (WHERE ml.species_id = sightings.species_id)::int AS correct
FROM sightings JOIN ml_suggestions ml ON ml.sighting_id = sightings.id AND ml.rank = 1
WHERE sightings.status = 'verified' AND sightings.hidden_at IS NULL
```

### 6.14 Health

`SELECT postgis_version()` proves that the connection works and that the extension is installed.

---

## 7. Seed data

- **349 species** in `api/src/db/seed/species/`:

  | Group      | Count | Sensitive                             |
  | ---------- | ----- | ------------------------------------- |
  | Birds      | 209   | 17                                    |
  | Mammals    | 47    | 20                                    |
  | Reptiles   | 28    | 12 (reptiles and amphibians together) |
  | Amphibians | 10    |                                       |
  | Insects    | 50    | 2 (insects and other together)        |
  | Other      | 5     |                                       |

  Insects are mostly butterflies and dragonflies. "Other" includes spiders such as the Indian Ornamental Tarantula.

- **Sensitive examples:** all owls, vultures, Indian Peafowl, Great Hornbill, Sarus Crane, Great Indian Bustard, Common Hill Myna (pet trade), Peregrine Falcon, big cats, pangolin, Lion-tailed Macaque, Indian Giant Squirrel, monitors, tortoises and turtles, Southern Birdwing, Indian Ornamental Tarantula.
- **Before 24 Nov** there were 83 Chandigarh species, 10 of them sensitive.
- **The seed is idempotent:** it upserts on `scientific_name`.
- **Demo data:** see BACKEND_DEEP_DIVE §10. Never run it on production.

---

## 8. Local vs production databases

|            | Local                                                                                                                               | Production                                                                                                                                                                                                                    |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Engine     | `postgis/postgis:16-3.4` in Docker                                                                                                  | Neon Postgres 17, PostGIS 3.6                                                                                                                                                                                                 |
| Databases  | `wildlife` (dev) and `wildlife_test` (created by `docker/postgres/init/01-create-test-db.sql` the first time the volume is created) | `neondb`                                                                                                                                                                                                                      |
| Connection | Direct                                                                                                                              | API: **pooled** (host contains `-pooler`). Migrations from the laptop and the backup: **direct**                                                                                                                              |
| Migrations | `pnpm db:migrate` (drizzle-kit)                                                                                                     | Run automatically on every Render start (`dist/db/migrate.js`); were also run once from the laptop with `$env:DATABASE_URL`                                                                                                   |
| Backups    | none                                                                                                                                | `.github/workflows/backup.yml`: `pg_dump --format=custom --no-owner` in `postgres:17-alpine`, uploaded as an artifact kept 7 days. Runs at 21:30 UTC (03:00 IST). 🟡 needs the `DATABASE_URL` secret; never confirmed running |

**Neon tips from the deploy session:**

- Copy the URL without the `<>` placeholder marks.
- Remove `&channel_binding=require` if the driver complains.
- The `sslmode=require` warning from `pg-connection-string` is harmless.

**Why use the direct URL for migrations and dumps?** The pooled URL goes through PgBouncer in transaction mode, which doesn't support some session-level features that migrations and `pg_dump` rely on.

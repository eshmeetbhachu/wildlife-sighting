# Learn 03: PostgreSQL, SQL and Drizzle ORM, taught through this project

This is one of the two main things you want to learn, so it goes deep. Every SQL concept here is used somewhere in the Wildlife Sighting Map.

---

## Part 1: PostgreSQL basics

### 1.1 What Postgres is

- **A relational database:** data lives in **tables** (rows and columns). Tables relate through **keys**, and you query them with **SQL**.
- **Postgres specifically** adds rich types (uuid, timestamptz, enums, JSON, arrays), extensions (**PostGIS**) and a strong query planner.
- **Running it here:** locally in Docker (`postgis/postgis:16-3.4`); in production on Neon (Postgres 17).

### 1.2 Connecting and poking around (do this!)

```powershell
docker exec -it wildlife-postgres psql -U wildlife -d wildlife
```

Useful `psql` meta-commands:

| Command        | Does                                         |
| -------------- | -------------------------------------------- |
| `\dt`          | List tables                                  |
| `\d sightings` | Columns, indexes and foreign keys of a table |
| `\di`          | List indexes                                 |
| `\dT+`         | List enum types and their values             |
| `\x`           | Toggle expanded output                       |
| `\timing`      | Show query time                              |
| `\q`           | Quit                                         |

### 1.3 Data types used in this project

| Type                                   | Used for                                     | Notes                                                                                                         |
| -------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `uuid`                                 | ids of users, sightings, comments…           | `DEFAULT gen_random_uuid()`. Can't be guessed or enumerated                                                   |
| `integer GENERATED ALWAYS AS IDENTITY` | species.id, challenges.id                    | The modern auto-increment; better than `serial`                                                               |
| `text`                                 | names, notes, hashes                         | Postgres has no performance reason to prefer `varchar(n)`; length is enforced in app code                     |
| `boolean`                              | is_sensitive                                 |                                                                                                               |
| `real`                                 | ml_suggestions.confidence                    | 4-byte float                                                                                                  |
| `timestamptz` / `timestamptz(3)`       | all times                                    | Stored as UTC and shown in the session's time zone. **Always use timestamptz.** `(3)` = millisecond precision |
| Enum types (`CREATE TYPE … AS ENUM`)   | status, group, role, reason, location_source |                                                                                                               |
| `geography(Point, 4326)`               | locations                                    | From PostGIS (LEARN_04)                                                                                       |

### 1.4 Constraints: the database protecting itself

| Constraint                                     | Example                                                               | What it stops                                    |
| ---------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------ |
| `PRIMARY KEY`                                  | `users.id`, `(sighting_id, rank)` on ml_suggestions                   | Duplicate or NULL ids                            |
| `NOT NULL`                                     | most columns                                                          | Missing data                                     |
| `UNIQUE`                                       | `users.email`, `sightings.photo_public_id`, `species.scientific_name` | Duplicate accounts, posting the same photo twice |
| Unique **index** on several columns            | `(sighting_id, user_id)` on identifications                           | Two votes from one person                        |
| `FOREIGN KEY … REFERENCES … ON DELETE CASCADE` | `sightings.user_id → users.id`                                        | Orphan rows; deleting a user removes their data  |
| `CHECK`                                        | `reports_one_target: (sighting_id IS NULL) <> (comment_id IS NULL)`   | A report with zero or two targets                |
| `DEFAULT`                                      | `status DEFAULT 'needs_id'`, `created_at DEFAULT now()`               |                                                  |

**Lesson:** the app validates with Zod for good error messages, and the database enforces invariants for correctness. Both are needed. Race conditions get past app checks; constraints catch them. That's why `isUniqueViolation` exists.

---

## Part 2: SQL, from basic to the advanced queries in the repo

### 2.1 SELECT, WHERE, ORDER BY, LIMIT

```sql
SELECT id, common_name FROM species WHERE "group" = 'bird' ORDER BY common_name LIMIT 10;
```

`group` is a reserved word, so it's quoted, or qualified as `sp.group`.

### 2.2 Pattern matching: ILIKE, and escaping wildcards (species search)

```sql
SELECT ... FROM species
WHERE common_name ILIKE '%king%' OR scientific_name ILIKE '%king%'
ORDER BY common_name ILIKE 'king%' DESC, common_name ASC
LIMIT 10;
```

- `ILIKE` is case-insensitive LIKE. `%` matches any run of characters and `_` matches one character.
- **Ordering by a boolean expression:** `true` sorts after `false`, so `DESC` puts prefix matches first.
- **The user's input must have `%` and `_` escaped** (`\%`), or typing `%` would match everything.

### 2.3 JOINs

```sql
SELECT s.*, sp.common_name, u.username
FROM sightings s
JOIN users u ON u.id = s.user_id          -- INNER: every sighting has a user
LEFT JOIN species sp ON sp.id = s.species_id  -- LEFT: keep "not sure" sightings (species NULL)
```

**INNER vs LEFT:** an inner join drops rows that have no match, while a left join keeps them, with NULLs for the missing side. `selectSightings()` is exactly this join.

### 2.4 Aggregates and GROUP BY

```sql
SELECT user_id, count(*) AS sightings, count(DISTINCT species_id) AS species
FROM sightings GROUP BY user_id;
```

- **Aggregates:** `count`, `min`, `max`, `sum`, `bool_or` (life list "verified"), `array_agg` (cluster `first_id`), `json_agg` (moderation queue).
- **`count(DISTINCT x)` ignores NULLs**, so unknown species don't count.
- **The rule:** every selected column must be either grouped or aggregated.

### 2.5 FILTER: conditional aggregates (user stats)

```sql
SELECT count(*),
       count(*) FILTER (WHERE status = 'verified') AS verified,
       count(*) FILTER (WHERE sp.is_sensitive)     AS sensitive
FROM sightings s LEFT JOIN species sp ON sp.id = s.species_id
WHERE s.user_id = $1 AND s.hidden_at IS NULL;
```

One table scan computes several counts. That's cleaner than `sum(CASE WHEN … THEN 1 ELSE 0 END)`.

### 2.6 Subqueries and CTEs (WITH)

A **CTE** names an intermediate result, like a variable in SQL. The leaderboard:

```sql
WITH scores AS (
  SELECT user_id, count(DISTINCT species_id)::int AS species, count(*)::int AS sightings
  FROM sightings WHERE created_at >= <week start> AND hidden_at IS NULL GROUP BY user_id)
SELECT rank() OVER (ORDER BY species DESC, sightings DESC) AS rank, users.username, species, sightings
FROM scores JOIN users ON users.id = scores.user_id;
```

The challenge code chains several CTEs (`hits`, `scores`, `firsts`, `counts`).

### 2.7 Window functions

- `rank() OVER (ORDER BY ...)` computes a value **per row**, looking at other rows, **without collapsing them** the way GROUP BY does.
- **Ranking functions compared:** `rank()` gives ties the same number and leaves gaps (1, 1, 3). `dense_rank()` leaves no gaps (1, 1, 2). `row_number()` gives each row its own number.
- **`PARTITION BY`** restarts the numbering per group. It's not used here, but it's the next thing to learn.

### 2.8 DISTINCT ON (Postgres-only): "first per group"

```sql
SELECT DISTINCT ON (species_id) species_id, user_id, observed_at
FROM hits ORDER BY species_id, observed_at, id;
```

This keeps the first row per `species_id` according to the ORDER BY. It answers "who found each species first".

### 2.9 Row-value comparison (cursor pagination)

```sql
WHERE (created_at, id) < ('2026-11-24T10:00:00.123Z'::timestamptz, '...'::uuid)
ORDER BY created_at DESC, id DESC LIMIT 21;
```

- It compares tuples lexicographically.
- **Why not OFFSET:** `OFFSET 10000` still reads 10,000 rows, and rows shift when new ones are inserted.
- **Why `id` too:** two rows can share a `created_at`.

### 2.10 Casts

- `count(*)::int`: Postgres `count` returns **bigint**, which node-pg returns as a JS **string** (to avoid precision loss). Casting to int gives JS numbers.
- `'…'::timestamptz`, `::uuid`, `::geography`, `::geometry`, `::float8`.

### 2.11 INSERT … RETURNING, UPSERT (ON CONFLICT)

```sql
INSERT INTO users (username, email, password_hash) VALUES (...) RETURNING *;

-- vote: insert or change, but only if it actually changes
INSERT INTO identifications (sighting_id, user_id, species_id) VALUES ($1,$2,$3)
ON CONFLICT (sighting_id, user_id) DO UPDATE
  SET species_id = excluded.species_id, created_at = now()
  WHERE identifications.species_id <> excluded.species_id;

-- report: ignore duplicates
INSERT INTO reports (...) VALUES (...) ON CONFLICT DO NOTHING;

-- seed: insert or update by natural key
INSERT INTO species (...) VALUES (...), (...), ...
ON CONFLICT (scientific_name) DO UPDATE SET common_name = excluded.common_name, ...;
```

`excluded` is the row you tried to insert. `ON CONFLICT` needs a unique constraint or index on the target columns.

### 2.12 UPDATE / DELETE … RETURNING (atomic claims)

```sql
UPDATE refresh_tokens SET revoked_at = now()
WHERE id = $1 AND revoked_at IS NULL
RETURNING id;     -- 1 row = you won; 0 rows = someone else used it first
```

This is a **compare-and-set** in one statement, with no separate read-then-write race. The same idea gets the photo id back on delete (`DELETE … RETURNING photo_public_id`).

---

## Part 3: Transactions and locking

### 3.1 ACID in one paragraph

A **transaction** groups statements so they all happen or none do (**atomicity**). Other sessions don't see half-done work (**isolation**). Committed data survives crashes (**durability**). Constraints hold (**consistency**).

### 3.2 Transactions in the repo

- **createSighting:** insert the sighting, then the poster's identification. Without a transaction, a crash in between leaves a sighting without its vote.
- **identify / withdraw:** lock, upsert or delete the vote, recount, then update the sighting.

### 3.3 Row locks: `SELECT … FOR UPDATE`

```sql
BEGIN;
SELECT id, location FROM sightings WHERE id = $1 FOR UPDATE;  -- other voters on this sighting wait here
INSERT/UPDATE identifications ...;
SELECT species_id, count(*) ... GROUP BY ...;                 -- tally sees a consistent picture
UPDATE sightings SET species_id = ..., status = ..., public_location = ... WHERE id = $1;
COMMIT;                                                        -- lock released
```

**Without the lock:** under the default **READ COMMITTED** isolation, two votes could each tally before seeing the other's vote. The last update would win with a stale count, which is a "lost update".

### 3.4 Isolation levels (for interviews)

- **READ COMMITTED** is Postgres' default: each statement sees data committed before it began.
- **REPEATABLE READ** gives the whole transaction one snapshot.
- **SERIALIZABLE** behaves as if transactions ran one at a time, and retries are needed on conflict.
- This project uses the default and **explicit row locks** where needed.

---

## Part 4: Indexes and query planning

### 4.1 B-tree indexes (the default)

- **What they're good for:** equality, ranges and sorting.
- **In this repo:**
  - `(created_at DESC, id DESC)`: matches the list's ORDER BY and cursor, so Postgres walks the index and stops after 21 rows.
  - `observed_at` (date filters), `user_id` (profiles), `species_id`.
  - Unique constraints create unique b-tree indexes automatically (`email`, `token_hash`).
- **A composite index on (a, b)** helps queries on `a`, or on `a` and `b`, but not on `b` alone.

### 4.2 GIST indexes (spatial)

`CREATE INDEX ... USING gist (public_location)` is an R-tree-like structure over bounding boxes. It speeds up `&&`, `ST_DWithin` and `<->`. See LEARN_04.

### 4.3 EXPLAIN ANALYZE

```sql
EXPLAIN ANALYZE SELECT ... FROM sightings WHERE public_location && ST_MakeEnvelope(...)::geography;
```

- **Read it bottom-up:** "Index Scan using sightings_public_location_idx" or "Bitmap Index Scan" means the index is used. "Seq Scan" means the whole table is read.
- **What Phase 3 showed:** small areas used the GIST index. A box covering most of the city used a Seq Scan, which is correct: when most rows match, reading the table directly is cheaper.
- **Exercise:** run `pnpm db:seed:demo --count 2000` and EXPLAIN a tiny box against the whole city.

### 4.4 When indexes hurt

Every index slows down writes and uses disk. Only index columns that are actually filtered or sorted on.

---

## Part 5: Schema changes and migrations

- **A migration** is a versioned SQL file that changes the schema. Migrations are applied in order, and the applied ones are recorded (here in the `drizzle.__drizzle_migrations` table).
- **Safe patterns used here:**
  - **Add a required column to existing rows:** add it nullable, backfill with an UPDATE, then `SET NOT NULL` (0003).
  - **Backfill related data** in the same migration (0005: posters' identifications).
  - **Add a column with a default:** `ADD COLUMN description text DEFAULT '' NOT NULL` (0008). This is instant in Postgres 11+.
- **Never edit a migration that has already run in production.** Write a new one.

---

## Part 6: node-postgres (`pg`)

- **`new pg.Pool({ connectionString })`** keeps a set of connections. `pool.query(text, params)` borrows one.
- **Parameters:** `$1, $2` placeholders with values sent separately. **This is what prevents SQL injection**, because values are never concatenated into the SQL text.
- **Type parsing:** bigint and numeric come back as strings; `timestamptz` comes back as a JS `Date`; json comes back parsed. A PostGIS geography comes back as a hex EWKB string, hence the custom decoder.
- **Ending the pool:** `await pool.end()` in scripts so the process exits.

---

## Part 7: Drizzle ORM

### 7.1 Philosophy

Drizzle is a **thin, typed SQL builder**. What you write maps nearly 1:1 to SQL, with types inferred from your schema. Where it can't express something, the `sql` template tag drops to raw SQL **safely**.

### 7.2 Defining tables

```ts
export const sightings = pgTable(
  'sightings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    speciesId: integer('species_id').references(() => species.id),
    status: sightingStatus('status').notNull().default('needs_id'),
    createdAt: timestamp('created_at', { withTimezone: true, precision: 3 })
      .notNull()
      .default(sql`now()`),
  },
  (table) => [
    index('sightings_public_location_idx').using('gist', table.publicLocation),
    index('sightings_created_at_idx').on(table.createdAt.desc(), table.id.desc()),
  ],
);
```

- **Naming:** JS property names are camelCase (`userId`) and SQL column names are snake_case (`'user_id'`).
- **`references(() => users.id)`** is a lazy function, so the order tables are declared in doesn't matter.
- **The third argument** returns the indexes and constraints.

### 7.3 Enums and custom types

- `pgEnum('sighting_status', ['needs_id', 'verified'])`.
- `customType<{ data: LatLng; driverData: string }>({ dataType, toDriver, fromDriver })` for geography (LEARN_04).

### 7.4 Querying

```ts
// select with joins and a nested result shape
db.select({ sighting: sightings, user: { id: users.id, username: users.username } })
  .from(sightings)
  .innerJoin(users, eq(users.id, sightings.userId))
  .leftJoin(species, eq(species.id, sightings.speciesId))
  .where(and(eq(sightings.userId, id), isNull(sightings.hiddenAt)))
  .orderBy(desc(sightings.createdAt), desc(sightings.id))
  .limit(21);
```

- **Operators:** `eq, ne, and, or, not, isNull, isNotNull, inArray, gte, lt, like, ilike, desc, asc`.
- **Aggregates:** `count()`, `countDistinct(col)`.
- **`and(...)` ignores `undefined` arguments**, which is handy for optional filters.

### 7.5 Raw SQL with `sql`

```ts
sql`ST_DWithin(${sightings.publicLocation}, ${here}, ${radiusKm * 1000})`;
sql<number>`count(*) filter (where ${sightings.status} = 'verified')::int`;
db.execute<Row>(sql`SELECT * FROM (${ranked}) r WHERE user_id = ${viewerId}`);
```

- **Column references** like `${sightings.publicLocation}` render as quoted column names.
- **Values** like `${radiusKm * 1000}` become **bound parameters**.
- **Other `sql` fragments** like `${ranked}` are inlined. That's how SQL is composed safely.
- **`sql<T>`** tells TS the type of the result. It's an assertion, not checked.

### 7.6 Insert, update, delete, upsert

```ts
await db.insert(users).values({...}).returning();
await tx.insert(identifications).values({...}).onConflictDoUpdate({
  target: [identifications.sightingId, identifications.userId],
  set: { speciesId, createdAt: sql`now()` },
  setWhere: sql`${identifications.speciesId} <> excluded.species_id`,
});
await db.update(sightings).set({ hiddenAt: new Date() }).where(eq(sightings.id, id));
await db.delete(sightings).where(eq(sightings.id, id)).returning({ photoPublicId: sightings.photoPublicId });
```

### 7.7 Transactions and locks

```ts
await db.transaction(async (tx) => {
  const [s] = await tx.select(...).from(sightings).where(eq(sightings.id, id)).for('update');
  ...
}); // a throw inside = ROLLBACK
```

### 7.8 Types from the schema

`typeof users.$inferSelect` gives the row type, and `$inferInsert` gives the insert type. Query result types come from the select shape.

### 7.9 drizzle-kit

- `drizzle.config.ts` sets `{ dialect: 'postgresql', schema, out, dbCredentials }`.
- `drizzle-kit generate` writes the SQL plus a snapshot. `drizzle-kit migrate` applies them.
- **Gotcha:** for custom types, check the generated SQL; it quotes the geography type.
- **Runtime alternative:** `migrate(db, { migrationsFolder })` from `drizzle-orm/node-postgres/migrator`, used in production.

---

## Part 8: Exercises (in order)

1. In psql: `\d sightings`. Name every index and say which query uses it.
2. Write SQL that lists each user's sighting count and distinct species, highest first.
3. Add `FILTER (WHERE status='verified')` to that.
4. Turn it into a CTE and add `rank() OVER (...)`.
5. Write a keyset-paginated query, then implement encode and decode of the cursor in TS.
6. Write the vote upsert with `ON CONFLICT ... DO UPDATE ... WHERE`.
7. Reproduce a lost update: two psql sessions, no `FOR UPDATE`, each reads a count and writes count+1. Then repeat with `FOR UPDATE` and watch the second session wait.
8. Write the same queries in Drizzle, and log the SQL (`drizzle(pool, { logger: true })`).
9. Write a migration that adds a NOT NULL column to a table with existing rows, using the backfill pattern.
10. `EXPLAIN ANALYZE` the list query with and without the `(created_at DESC, id DESC)` index (drop it in a scratch database).

# Learn 02: Node.js, Express 5 and Zod, as used in this repo

---

## 1. Node.js fundamentals you need

**What Node is:** a JavaScript runtime (V8 plus libuv) with **one main thread and an event loop**. I/O (network, files, the database) is asynchronous: you start an operation, and a callback or promise resolves later. Meanwhile, Node handles other requests.

**Consequence 1:** never block the thread with heavy CPU work. That's why ML inference lives in Python, in a separate service, and why bcrypt (deliberately slow) uses async calls.

**Consequence 2:** concurrency bugs still exist across `await`s. Two requests can interleave between two queries. Examples here:

- the refresh race (atomic UPDATE)
- the vote race (`SELECT ... FOR UPDATE`)
- the BullMQ state race (B09)

### ES modules (ESM)

- `"type": "module"` in package.json makes `.js` files ESM: `import` / `export`, and **top-level `await`** (used in `migrate.ts`, `seed/index.ts` and the scripts).
- **No `__dirname`.** Build paths with `new URL('../../../.env', import.meta.url)` and `fileURLToPath(...)` (`config/env.ts`, `db/migrate.ts`).
- **Relative imports need the file extension:** `'./app.js'`.

### Built-in modules used

| Module                                 | Used for                                                                                        | Where                                                   |
| -------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `node:crypto`                          | `randomBytes`, `createHash('sha256')`, `timingSafeEqual`, `randomUUID`                          | tokens.ts, storage.ts, logger.ts, suggestions.ts, tests |
| `node:fs`                              | `existsSync`                                                                                    | config/env.ts, drizzle.config.ts                        |
| `node:url`                             | `fileURLToPath`                                                                                 | env.ts, migrate.ts                                      |
| `node:util`                            | `parseArgs` (CLI flags)                                                                         | scripts/create-challenge.ts                             |
| `node:http` types                      | `IncomingMessage`, `ServerResponse`                                                             | logger.ts                                               |
| `process`                              | `process.env`, `process.loadEnvFile`, `process.exit`, `process.once('SIGTERM')`, `process.argv` | everywhere                                              |
| Global `fetch` + `AbortSignal.timeout` | Calling the ML service with a 30 s timeout                                                      | jobs/ml-client.ts                                       |
| `Buffer`                               | EWKB decoding (`readDoubleLE`), base64url cursors                                               | geography.ts, sightings.service.ts                      |

### Promises and async/await, the patterns in the repo

- **Sequential:** `const user = await findUserById(id);`
- **Parallel:** `await Promise.all([q1, q2, q3])` for the challenge queries and the leaderboard.
- **Parallel, tolerant of failures:** `await Promise.allSettled([db, redis])` in health.ts, which reports each result instead of failing fast.
- **Fire and forget, with logging:** `saveSuggestionsFor(...).catch(err => logger.error(...))`, and `void run()` in maintenance.ts. `void` marks a deliberately unawaited promise.
- **Sharing one in-flight promise:** `refreshInFlight ??= fetch(...).finally(() => refreshInFlight = null)`.

---

## 2. Express 5

### The model

An Express app is a **pipeline of middleware functions** `(req, res, next) => ...`. Each one can:

- read or modify `req` and `res`
- end the response (`res.json(...)`, `res.status(204).end()`)
- call `next()` to pass control on
- call `next(err)`, or throw, to jump to the error handler

### Core API you need (and where it's used)

| API                                                                                                                                                          | Purpose                                       | Repo example                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- | ------------------------------------------------------------------ |
| `express()`                                                                                                                                                  | Create the app                                | app.ts                                                             |
| `app.use(fn)` / `app.use('/path', router)`                                                                                                                   | Mount middleware or a router (prefix match)   | app.ts                                                             |
| `Router()`                                                                                                                                                   | A mini-app for a feature                      | every `*.routes.ts`                                                |
| `router.get/post/put/delete(path, ...handlers)`                                                                                                              | Route + method; several handlers run in order | `authRouter.post('/login', limits.login, async (req, res) => ...)` |
| `req.params`, `req.query`, `req.body`, `req.cookies`, `req.headers`, `req.get('user-agent')`, `req.ip`                                                       | Inputs                                        | everywhere                                                         |
| `res.status(n)`, `res.json(obj)`, `res.cookie(name, val, opts)`, `res.clearCookie`, `res.set(header, val)`, `res.type('html')`, `res.send(str)`, `res.end()` | Outputs                                       | auth.routes, share.ts                                              |
| `app.set('trust proxy', n)`                                                                                                                                  | Trust `X-Forwarded-For` for n hops            | app.ts                                                             |
| `express.json({ limit })`                                                                                                                                    | Parse JSON bodies                             | app.ts                                                             |
| `app.listen(port, cb)`                                                                                                                                       | Start the HTTP server, returns `http.Server`  | index.ts                                                           |
| Error middleware `(err, req, res, next)` (4 args)                                                                                                            | Central error handling                        | error-handler.ts                                                   |

### What changed in Express 5 (why this code has no try/catch in routes)

- **Async errors are caught.** If an `async` handler throws or rejects, Express 5 forwards the error to the error handler automatically. In Express 4 you needed `express-async-errors` or a wrapper. That's why handlers just `throw new AppError(...)`.
- **`req.params` values are typed `string | string[]`** in `@types/express` 5 for wildcard routes, which is why the code writes `String(req.params.id)`.
- Path syntax changed (stricter wildcards), and `req.query` is read-only.

### Middleware order matters (from app.ts)

1. `trust proxy`
2. logger: so every request is logged, even ones that fail later
3. helmet
4. cors
5. json body parser
6. cookieParser
7. global rate limiter
8. routers
9. `/api` not-found
10. error handler: **always last**

### Per-route middleware chains

```ts
reportsRouter.post('/:id/report', requireAuth, limits.report, async (req, res) => { ... });
adminRouter.use(requireAuth, requireAdmin);   // applies to every admin route
```

`requireAuth` comes before the limiter so the limiter can key by `req.userId`.

### Route order inside a router

`/nearby` is registered before `/:id`, or "nearby" would match as an id.

### Cookies

```ts
res.cookie('refresh_token', token, {
  httpOnly: true,
  secure: prod,
  sameSite: 'strict',
  path: '/api/auth',
  maxAge: ms,
});
```

- `cookie-parser` fills `req.cookies`.
- `clearCookie` must use the **same path and options**, or the browser keeps the cookie.

### Testing Express with Supertest

`request(app).post('/api/auth/login').send({...}).set('Authorization', ...)`. This runs the app in memory, with no port. It's the reason `app.ts` is separate from `index.ts`.

---

## 3. Zod 4 (validation at every boundary)

**Why:** TypeScript types disappear at runtime. Anything from outside (HTTP bodies, query strings, env vars, CLI args, the ML response) is `unknown` until it's checked. Zod schemas are runtime validators **and** type sources.

### The API used in this repo

| Zod                                                   | Meaning                                                          | Example                                                   |
| ----------------------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------- |
| `z.object({...})`                                     | Object shape (extra keys stripped by default)                    | every schema                                              |
| `z.string().min().max().trim().toLowerCase().regex()` | String rules and transforms                                      | username, comment body                                    |
| `z.email()`, `z.url()`, `z.uuid()`                    | Zod 4 top-level format schemas (Zod 3 used `z.string().email()`) | auth.schemas, env.ts, share.ts                            |
| `z.number().int().positive().min().max()`             | Numbers                                                          | speciesId, lat/lng                                        |
| `z.coerce.number()` / `z.coerce.date()`               | Converts strings (query params, env) first                       | `limit`, `from`, `observedAt`, `API_PORT`                 |
| `z.enum([...])`                                       | One of the given literals                                        | `status`, `reason`, `FILTER_GROUPS`                       |
| `.optional()`, `.nullable()`, `.default(x)`           | Missing / null / fallback                                        | `note`, `radiusKm` default 5                              |
| `.transform(fn)`                                      | Change the value                                                 | `group` comma string → array; empty note → null           |
| `.pipe(schema)`                                       | Validate the transformed value with another schema               | `email = z.string().trim().toLowerCase().pipe(z.email())` |
| `.refine(fn, message)`                                | Custom check                                                     | observedAt not in the future; bbox min < max              |
| `.superRefine((val, ctx) => ctx.addIssue(...))`       | Several custom issues                                            | production env checks                                     |
| `z.tuple([...])`                                      | Fixed array                                                      | bbox                                                      |
| `.extend({...})`                                      | Add fields to an object schema                                   | `listQuerySchema = filtersSchema.extend({...})`           |
| `schema.safeParse(x)`                                 | `{ success, data }` or `{ success: false, error }`               | `parse()`, env.ts, cursor checks                          |
| `z.flattenError(err).fieldErrors`                     | `{ field: [messages] }` (Zod 4; v3 used `err.flatten()`)         | validation.ts                                             |
| `z.infer<typeof schema>`                              | The TS type                                                      | `RegisterInput`, `Filters`, `Bbox`                        |

### Pattern: parse at the edge, use typed data inside

```ts
authRouter.post('/login', limits.login, async (req, res) => {
  const input = parse(loginSchema, req.body);   // throws 400 VALIDATION_ERROR with fields
  const user = await authenticate(input);       // input is typed { email; password }
  ...
});
```

---

## 4. The other Express-ecosystem libraries

### helmet

Sets security headers: `X-Content-Type-Options`, `X-Frame-Options`, `Strict-Transport-Security`, a default CSP for API responses, and so on. Mounted with one line: `app.use(helmet())`.

### cors

`cors({ origin: CLIENT_URL, credentials: true })` answers preflights and sets `Access-Control-Allow-Origin` and `-Credentials`. In this project, browsers talk same-origin (proxy and rewrites), so CORS rarely applies. It's there for direct calls.

### express-rate-limit

- **`rateLimit({ windowMs, limit, standardHeaders: 'draft-8', legacyHeaders: false, keyGenerator, skip, handler })`:**
  - `keyGenerator` decides _who_ is counted.
  - `ipKeyGenerator(ip)` normalises IPv6 to a /56 subnet.
  - The `handler` here calls `next(new AppError(429, ...))`, so the response uses the standard error shape.
- **The default store is memory.** A Redis store would be needed with multiple instances.
- **It depends on `trust proxy`.** Without it, behind Vercel and Render, every visitor would share the proxy's IP.

### pino / pino-http

- `pino({ level, transport })` gives a fast JSON logger. `logger.info(obj, msg)` and `logger.error({ err }, 'msg')`. The `err` key is serialized with its stack.
- `pinoHttp({ logger, genReqId, autoLogging, customLogLevel, serializers })` attaches `req.log` and `req.id` and logs on response finish.

### cookie-parser, bcryptjs, jose

See LEARN_08 (auth).

---

## 5. Project structure pattern (how to organise an Express API)

```
modules/<feature>/
  <feature>.routes.ts    HTTP only: middleware, parse input, call service, shape response
  <feature>.schemas.ts   Zod schemas + inferred types
  <feature>.service.ts   business logic + database; throws AppError; no req/res
lib/                     shared helpers with no HTTP knowledge
middleware/              cross-cutting request logic
```

- **Why:** services are testable and reusable. For example, `removeSighting` is used by both the owner delete and the admin delete, and `selectSightings` / `toSightingDto` are reused by challenges.
- **The error-shape contract** `{ error: { code, message, fields?, requestId? } }`: the client's `ApiError` mirrors it, and forms show `fields` inline.

---

## 6. Graceful shutdown and process signals

```ts
process.once('SIGINT', shutdown); // Ctrl+C
process.once('SIGTERM', shutdown); // container platforms (Render) on redeploy
```

`server.close()` stops new connections. Then the worker closes and in-flight jobs finish. Then `process.exit(0)`.

---

## 7. Exercises

1. Build a tiny Express 5 app with one async route that throws an `AppError`, and an error handler that returns `{ error: {code, message} }`. Check that the async throw is caught.
2. Add `express.json({ limit: '1kb' })` and send a bigger body. Handle `err.type === 'entity.too.large'`.
3. Write `parse(schema, data)` with Zod's `safeParse` and `flattenError`.
4. Write a middleware chain: `requireAuth` sets `req.userId`, then a limiter keyed per user, then the handler.
5. Use Supertest to assert the 401, 400 and 200 paths.
6. Put two routes `/:id` and `/nearby` in the wrong order and watch it break.

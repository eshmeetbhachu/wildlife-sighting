# Learn 08: Docker, CI, deployment, and auth and security fundamentals

---

## Part A: Docker

### A.1 Concepts

- **Image:** a read-only template (filesystem plus metadata), built from a `Dockerfile` in layers.
- **Container:** a running instance of an image, with its own process, network and filesystem.
- **Volume:** persistent storage outside a container's lifecycle (`postgres-data`, `redis-data`).
- **Registry:** where images come from (Docker Hub: `postgis/postgis`, `redis`, `python`).

### A.2 The project's Compose file (`docker-compose.yml`)

```yaml
services:
  postgres:
    image: postgis/postgis:16-3.4        # postgres 16 with postgis 3.4 preinstalled
    environment: { POSTGRES_USER: ${POSTGRES_USER}, ... }   # read from .env
    ports: ['5432:5432']                 # host:container
    volumes:
      - postgres-data:/var/lib/postgresql/data
      - ./docker/postgres/init:/docker-entrypoint-initdb.d   # *.sql here runs ONCE on first init
    healthcheck: { test: ['CMD-SHELL', 'pg_isready -U ...'], interval: 5s, retries: 10 }
  redis:
    image: redis:7-alpine
    ...
volumes: { postgres-data: {}, redis-data: {} }
```

| Command                                                          | Does                                                                               |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `docker compose up -d`                                           | Start in the background                                                            |
| `docker compose ps`                                              | Status and health                                                                  |
| `docker compose logs -f postgres`                                | Logs                                                                               |
| `docker compose down`                                            | Stop and remove the containers (**the volumes stay**)                              |
| `docker compose down -v`                                         | Also delete the volumes (**this wipes the data**; the init script then runs again) |
| `docker exec -it wildlife-postgres psql -U wildlife -d wildlife` | A shell in the database                                                            |

**Gotcha:** the init SQL (`CREATE DATABASE wildlife_test`) only runs when the volume is **first** created. If the test database is missing, either create it by hand or run `down -v`.

### A.3 The ML Dockerfile, line by line

```dockerfile
FROM python:3.13-slim                    # small Debian base with Python
RUN useradd --create-home --uid 1000 app # non-root user (HF Spaces use uid 1000)
USER app
WORKDIR /home/app/service
ENV PATH="/home/app/.local/bin:$PATH" HF_HOME=/home/app/.cache/huggingface PYTHONUNBUFFERED=1
COPY --chown=app requirements.txt .      # copy deps first → this layer is cached until requirements change
RUN pip install --no-cache-dir --user -r requirements.txt
COPY --chown=app app ./app               # then code (changes often, small layer)
RUN python -c "...SpeciesClassifier(); WildlifeCheck()"   # bake ~1.2 GB of weights into the image
EXPOSE 7860
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "7860"]
```

- **Layer caching:** order the instructions from the least to the most frequently changed.
- **`.dockerignore`:** keeps `.venv`, caches and tests out of the build context.
- **`0.0.0.0`:** listening on all interfaces is required inside a container.

---

## Part B: CI with GitHub Actions (`.github/workflows/ci.yml`)

- **Triggers:** `on: [push, pull_request]`.
- **The `web` job** runs on `ubuntu-latest`:
  - **`services:`** start containers next to the job (postgis on 5432, redis on 6379), with health options.
  - **`env:`** gives the job its configuration, since there's no `.env` in CI. It uses fake Cloudinary values and a long JWT secret.
  - **Steps:**
    1. `actions/checkout@v4`
    2. `pnpm/action-setup@v4` (reads `packageManager`)
    3. `actions/setup-node@v4` with `cache: pnpm`
    4. `pnpm install --frozen-lockfile` (fails if the lockfile is out of date)
    5. `lint`, `format:check`, `typecheck`, `test`
- **The `ml` job:** `setup-python@v5` with 3.13, then `pip install -r ml/requirements-ci.txt` (no torch), then `ruff check`, `ruff format --check` and pytest.
- **`backup.yml`:**
  - Runs on `schedule: cron '30 21 * * *'` (UTC, so 03:00 IST) and `workflow_dispatch` (a manual button).
  - It runs `pg_dump` inside `postgres:17-alpine`, with the dump version matching the server (Neon 17).
  - `actions/upload-artifact@v4` with `retention-days: 7`.
  - The secret comes from `${{ secrets.DATABASE_URL }}`.

---

## Part C: Deployment platforms (free tiers, as of Nov 2026)

| Platform                      | Hosts                 | Free-tier facts that shaped the design                                                                                                                                                                                                                                     |
| ----------------------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Vercel** (Hobby)            | Static React build    | Global CDN; `vercel.json` rewrites (proxy to other origins) and headers; env vars are injected **at build time** for Vite. Auto-detects monorepos and offers "Services", which you should ignore for long-running servers                                                  |
| **Render** (free web service) | Express API + worker  | **Sleeps after 15 min idle**, takes ~1 min to wake; 750 instance-hours a month (one always-on service fits); `render.yaml` Blueprint; `generateValue: true` for secrets; `sync: false` asks you for a value; `healthCheckPath`; may add a suffix to service URLs (`-2bjq`) |
| **Neon**                      | Postgres 17 + PostGIS | 0.5–1 GB storage; scales to zero; **pooled** (`-pooler`, PgBouncer) vs **direct** URLs; `sslmode=require`                                                                                                                                                                  |
| **Upstash**                   | Redis                 | 500K commands a month; TLS `rediss://`; use the TCP URL, not REST, for ioredis and BullMQ                                                                                                                                                                                  |
| **Cloudinary**                | Images                | ~25 GB; signed uploads; URL transformations; API keys have **roles/permissions** (the key needs "create")                                                                                                                                                                  |
| **Hugging Face Spaces**       | (ML, intended)        | 2026: **new Docker/Gradio Spaces need PRO** even on free CPU hardware; ZeroGPU only for Gradio                                                                                                                                                                             |
| **Oracle Cloud Always Free**  | (ML, planned)         | ARM VM, up to 4 OCPU / 24 GB; a card is needed for verification; capacity varies                                                                                                                                                                                           |
| **UptimeRobot**               | Keep-alive pings      | Free 5-minute HTTP checks; stops Render sleeping                                                                                                                                                                                                                           |

### C.1 Build and start on Render

- **Build:** `corepack enable && pnpm install --frozen-lockfile --prod=false && pnpm --filter api build`.
  - `corepack` provides the pnpm version pinned in `packageManager`.
  - `--prod=false` installs the dev dependencies (TypeScript is needed for the build) even though `NODE_ENV=production`.
- **Start:** `node dist/db/migrate.js && node dist/index.js`. Migrations run before the server starts serving.

### C.2 Proxies and real IPs

The request path is Browser → Vercel edge → Render load balancer → Express. Each proxy appends to `X-Forwarded-For`. `app.set('trust proxy', 2)` tells Express to take the client IP from 2 hops back. Without it, `req.ip` is a proxy's address and everyone shares one rate-limit bucket.

### C.3 Same-origin through rewrites

- **The problem:** the browser loads the site from `wildlife-sighting.vercel.app`, and the API is on `onrender.com`.
- **Calling Render directly** would be a cross-site request: the cookie would need `SameSite=None; Secure`, CORS with credentials, and CSRF protection.
- **The solution:** Vercel rewrites `/api/*`, so the browser only ever talks to vercel.app.

### C.4 Environment variables

- **Secrets** live in the platform dashboards, never in git. `.env.example` documents them with placeholders.
- **Build-time vs run-time:** `VITE_*` variables are baked into the client bundle at build time (so changing them needs a redeploy). API variables are read at process start (Render redeploys when they change).

### C.5 Cold starts and keep-alive

- **The problem:** a free service sleeps, so the first request after idle can return 502 or take about a minute.
- **The fix:** an uptime monitor hitting `/api/health` every 5–10 minutes. `autoLogging.ignore` keeps those pings out of the logs.

---

## Part D: Auth and security fundamentals (the theory behind Phase 1)

### D.1 Hashing passwords: bcrypt

- **Never store passwords**, only a slow, salted hash.
- **bcrypt** builds in a random **salt** (so identical passwords give different hashes) and a **cost factor** (2^cost rounds; 12 here, about 250 ms).
- **The 72-byte limit:** bcrypt ignores anything after it, hence the max length.
- **Verifying:** `bcrypt.compare(plain, hash)` re-hashes with the stored salt.
- **Why slow:** it makes offline guessing expensive if the database leaks.

### D.2 Hashing tokens: SHA-256

Refresh tokens are 256-bit random values, which can't be guessed, so a fast hash is enough. The database stores only the hash, so a database leak doesn't give usable tokens.

### D.3 JWT (JSON Web Token)

- **Format:** `base64url(header).base64url(payload).signature`.
  - The header is `{alg: 'HS256'}`.
  - The payload has the claims `sub` (user id), `iat` (issued at) and `exp` (expiry).
- **HS256** = HMAC-SHA256 with a shared secret. The server signs and verifies with the same key.
- **The payload is readable by anyone** (it's base64, not encrypted). Never put secrets in it.
- **Stateless:** the server verifies the signature and expiry without touching the database. That's why access tokens are short (15 min): they can't be revoked early.
- **Pin `algorithms: ['HS256']`** when verifying, to block algorithm-confusion attacks.
- **jose API:**
  - `new SignJWT().setProtectedHeader({alg}).setSubject(id).setIssuedAt().setExpirationTime('15m').sign(key)`
  - `jwtVerify(token, key, { algorithms })`

### D.4 Access + refresh token pattern

- **Access token:** short-lived and sent on every request (`Authorization: Bearer`). It lives in memory.
- **Refresh token:** long-lived, only used to get new access tokens. It lives in an **httpOnly cookie** and is checked against the database. It can be revoked.
- **Rotation:** each refresh issues a new refresh token and invalidates the old one.
- **Reuse detection:** if an invalidated token is used, someone copied it, so all sessions are revoked.

### D.5 Cookies

| Attribute         | Effect                                                           |
| ----------------- | ---------------------------------------------------------------- |
| `HttpOnly`        | JavaScript can't read it (XSS can't steal it)                    |
| `Secure`          | Sent only over HTTPS                                             |
| `SameSite=Strict` | Never sent on cross-site requests, which is the **CSRF** defence |
| `Path=/api/auth`  | Only sent to those URLs                                          |
| `Max-Age`         | Lifetime                                                         |

### D.6 XSS, CSRF and CSP

- **XSS:** an attacker's script runs on your page. React escapes text by default. The repo never uses `dangerouslySetInnerHTML`, and share pages escape their HTML by hand.
- **CSP (Content Security Policy):** a header listing where scripts, images and connections may come from. `script-src 'self'` blocks injected third-party scripts.
- **CSRF:** another site makes your browser send an authenticated request. It's stopped by SameSite cookies, plus Bearer tokens, which other sites can't read.

### D.7 Timing attacks and enumeration

- **Compare secrets in constant time:** `timingSafeEqual` (Node) and `hmac.compare_digest` (Python).
- **Don't reveal which emails exist:** use the same message and the same work (the dummy hash).

### D.8 SSRF

Server-Side Request Forgery: tricking a server into fetching URLs for you, often internal ones. The defence is an allowlist of hosts plus https only plus no redirects (ml/app/images.py).

### D.9 Rate limiting

Count requests per key (IP or user) per window, and return 429 over the limit. Behind proxies, trust the right number of hops.

---

## Exercises

1. Run `docker compose down -v` and then `up -d` in a scratch copy, and confirm `wildlife_test` is recreated.
2. Write a minimal Dockerfile for a FastAPI hello-world, build it, and run it with `-p 8000:8000`.
3. Decode a JWT from the app at jwt.io (it's your own local token) and read `sub` and `exp`.
4. In the browser devtools (Application → Cookies), inspect `refresh_token` and note `HttpOnly`, `SameSite` and `Path`.
5. Set a strict CSP on a test page and watch the console block an inline script.
6. Deploy a hello-world Express app to Render free and watch it sleep and wake.

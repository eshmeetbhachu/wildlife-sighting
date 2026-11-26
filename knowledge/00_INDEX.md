# Wildlife Sighting Map: Knowledge Archive

Written on 26 Nov 2026, at commit `7ac85d4` ("gave every page its own tab title"), the last commit in the repo.

This archive holds what the project's AI assistant knew about the project when the archive was written. It was put together from the real repository and the full conversation log, not from memory alone. Wherever the code and an earlier summary disagreed, the code was taken as correct, and those corrections are recorded in [PROJECT_MEMORY.md](PROJECT_MEMORY.md#corrections-made-while-writing-this-archive).

## Sources that were read

| Source                                                                                                     | What it contributed                                                                                                    | Accessible?                                                                                                                                               |
| ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Git repository `d:\WILDLIFE_SIGHTING`                                                                      | All 52 commits, every source file, migrations, tests, config and deploy files                                          | Yes, read in full except the 349-species data files, which were only counted and sampled                                                                  |
| Conversation transcript (one Claude Code session, 23–26 Nov 2026, about 29 MB of JSONL, compacted 3 times) | Every user message, every phase proposal, every approval, debugging sessions, deploy troubleshooting, the final review | Yes. The 36 user messages and all assistant proposals and summaries were extracted and read                                                               |
| Assistant memory files (`~/.claude/projects/d--WILDLIFE-SIGHTING/memory/`)                                 | 4 standing preferences (phase-by-phase approval, commit style, website only, medium scale/CPU)                         | Yes                                                                                                                                                       |
| Project Atlas (published HTML page, a copy is in this folder as [PROJECT_ATLAS.html](PROJECT_ATLAS.html))  | Starting reference; 26 sections                                                                                        | Yes                                                                                                                                                       |
| The original roadmap PDF the user shared at the start                                                      | Phase list and stack                                                                                                   | **No**. It was shared in the first message but is not in the repo. Its content is only known from how the assistant summarised it (stack plus phases 0–6) |
| The live site (wildlife-sighting.vercel.app) and the live API                                              | Checked during deployment and the final review (24–25 Nov)                                                             | Not re-checked while writing this archive                                                                                                                 |
| Neon, Render, Vercel, Upstash and Cloudinary dashboards                                                    | None. The assistant never had access; only what the user reported                                                      | No                                                                                                                                                        |

**Re-verified while writing this archive (26 Nov 2026):** `pnpm lint` passed and `pnpm typecheck` passed. The result of `pnpm test` is in the [test status section of TESTING_AND_SECURITY.md](TESTING_AND_SECURITY.md#test-status).

## Status legend used in every document

| Mark                             | Meaning                                                                                                          |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| ✅ **Verified**                  | Implemented, and checked by an automated test or a live/manual run that the assistant actually saw the result of |
| 🟡 **Implemented, not verified** | The code exists, but no test covers it, or it was never run end to end in the place it matters (e.g. production) |
| 🟠 **Partial**                   | Some of it exists, some doesn't, or it works with a known gap                                                    |
| 📋 **Planned, not built**        | Discussed or proposed, but no code exists                                                                        |
| ❌ **Abandoned / replaced**      | Built or chosen once, then removed or swapped for something else                                                 |

## The documents

| #   | File                                                                                       | What it covers                                                                                                                                        |
| --- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | `00_INDEX.md`                                                                              | This file: sources, legend, reading order                                                                                                             |
| A   | [PROJECT_MEMORY.md](PROJECT_MEMORY.md)                                                     | The story: original idea, how scope changed, every conversation decision, user preferences, mistakes, debugging, current state, corrections           |
| B1  | [ARCHITECTURE.md](ARCHITECTURE.md)                                                         | System map, folder structure, every dependency and version, request lifecycle, what runs where in dev and in production                               |
| B2  | [BACKEND_DEEP_DIVE.md](BACKEND_DEEP_DIVE.md)                                               | Every API file: entry point, config, middleware, all 39 endpoints, services, auth, uploads, jobs, logging, scripts                                    |
| B3  | [DATABASE_DEEP_DIVE.md](DATABASE_DEEP_DIVE.md)                                             | Every table and column, enums, indexes, the 9 migrations, Drizzle usage, every important SQL/PostGIS query explained                                  |
| B4  | [FRONTEND_DEEP_DIVE.md](FRONTEND_DEEP_DIVE.md)                                             | Routes, providers, every page, component and hook, data fetching, auth on the client, map, styling                                                    |
| B5  | [ML_DEEP_DIVE.md](ML_DEEP_DIVE.md)                                                         | The Python service, BioCLIP, the CLIP wildlife check, measured accuracy, the Docker image, why it's off in production                                 |
| B6  | [TESTING_AND_SECURITY.md](TESTING_AND_SECURITY.md)                                         | Every test file and what it proves, CI, the threat list and each defence, known security gaps                                                         |
| C   | [ENGINEERING_DECISIONS.md](ENGINEERING_DECISIONS.md)                                       | The decision register: 40+ decisions in chronological order, each with problem, choice, alternatives, trade-offs and whether it still holds           |
| D   | [DEVELOPMENT_HISTORY.md](DEVELOPMENT_HISTORY.md)                                           | Phase-by-phase and commit-by-commit history, every bug with root cause and fix, failed approaches, deploy log                                         |
| E   | `learning/` folder                                                                         | Teaching material, explained using this project's own code:                                                                                           |
| E1  | [learning/LEARN_01_TYPESCRIPT.md](learning/LEARN_01_TYPESCRIPT.md)                         | TypeScript as used in this repo                                                                                                                       |
| E2  | [learning/LEARN_02_NODE_EXPRESS.md](learning/LEARN_02_NODE_EXPRESS.md)                     | Node.js, ES modules, Express 5, middleware, Zod                                                                                                       |
| E3  | [learning/LEARN_03_POSTGRES_SQL_DRIZZLE.md](learning/LEARN_03_POSTGRES_SQL_DRIZZLE.md)     | PostgreSQL, SQL, transactions, indexes, Drizzle ORM                                                                                                   |
| E4  | [learning/LEARN_04_POSTGIS.md](learning/LEARN_04_POSTGIS.md)                               | PostGIS: geography vs geometry, SRID 4326, every spatial function used                                                                                |
| E5  | [learning/LEARN_05_REACT_TANSTACK_LEAFLET.md](learning/LEARN_05_REACT_TANSTACK_LEAFLET.md) | React 19, hooks, React Router, TanStack Query, Leaflet, Tailwind                                                                                      |
| E6  | [learning/LEARN_06_REDIS_BULLMQ.md](learning/LEARN_06_REDIS_BULLMQ.md)                     | Redis, queues, BullMQ jobs, workers, retries, polling costs                                                                                           |
| E7  | [learning/LEARN_07_PYTHON_FASTAPI_ML.md](learning/LEARN_07_PYTHON_FASTAPI_ML.md)           | Python, FastAPI, Pydantic, PyTorch basics, CLIP, BioCLIP, zero-shot classification                                                                    |
| E8  | [learning/LEARN_08_DOCKER_DEPLOYMENT_AUTH.md](learning/LEARN_08_DOCKER_DEPLOYMENT_AUTH.md) | Docker, Compose, CI, Vercel/Render/Neon/Upstash, plus JWTs, cookies and hashing                                                                       |
| F   | [REBUILD_ROADMAP.md](REBUILD_ROADMAP.md)                                                   | Dependency-ordered plan to rebuild the project yourself, phase by phase, with prerequisites, files to study, tests, common mistakes and done criteria |
| G   | [AI_HANDOVER.md](AI_HANDOVER.md)                                                           | For the next AI assistant: what the project is, what is done, how this person learns, how to help without taking over                                 |
| –   | [PROJECT_ATLAS.html](PROJECT_ATLAS.html)                                                   | The earlier visual atlas, kept as it was (open it in a browser)                                                                                       |

## Suggested reading order

1. If you are **the next AI**: read `AI_HANDOVER.md` first, then `PROJECT_MEMORY.md`, then whichever deep dive matches the question.
2. If you are **rebuilding the project**: start with `PROJECT_MEMORY.md`, then `ARCHITECTURE.md`, then work through `REBUILD_ROADMAP.md` one phase at a time. Open the matching `learning/` file before each phase.
3. If you are **preparing for an interview**: `ARCHITECTURE.md`, `ENGINEERING_DECISIONS.md`, and the "Bugs" section of `DEVELOPMENT_HISTORY.md`.

## What is deliberately not in this archive

- **No secrets.** No passwords, API keys, JWT secrets, Cloudinary credentials, Neon or Upstash connection strings. The live Render and Vercel addresses are included because they are public URLs.
- **No personal contact details** of the project owner.
- **The 349 species descriptions** are not copied. They live in `api/src/db/seed/species/*.ts`.

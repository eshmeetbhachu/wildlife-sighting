# Learn 01: TypeScript, as used in this repo

The goal is to understand every TypeScript feature that appears in the Wildlife Sighting Map code, explained with the project's own examples. Each section has the idea, the project example, and a small exercise.

---

## 0. What TypeScript is (and isn't)

- **A superset of JavaScript:** it adds **static types** that are checked at compile time and **erased** at runtime. The code that runs is plain JS.
- **`tsc`** is the compiler. In this repo:
  - `tsc --noEmit` only type-checks (`pnpm typecheck`).
  - `tsc -p tsconfig.build.json` emits `api/dist/` for production.
- **The client doesn't use `tsc` to build.** Vite (esbuild/rolldown) strips the types very fast, and `tsc --noEmit` runs before `vite build` to catch type errors.
- **Running `.ts` directly in dev:** `tsx` (`tsx watch src/index.ts`) strips the types on the fly.
- **Key mental model:** types describe the _shape_ of values. TS is **structural**: two types are compatible if their shapes match, whatever their names.

Official docs: the TypeScript Handbook (typescriptlang.org/docs/handbook). Read "The Basics", "Everyday Types", "Narrowing", "More on Functions", "Object Types", "Generics" and "Utility Types".

---

## 1. The compiler settings (`tsconfig.base.json`)

```json
{
  "target": "ES2022",
  "strict": true,
  "esModuleInterop": true,
  "skipLibCheck": true,
  "forceConsistentCasingInFileNames": true,
  "resolveJsonModule": true,
  "isolatedModules": true,
  "noUnusedLocals": true,
  "noUnusedParameters": true,
  "noFallthroughCasesInSwitch": true
}
```

| Option                      | Meaning                                               | Why it matters here                                                                      |
| --------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `strict`                    | Turns on `strictNullChecks`, `noImplicitAny` and more | `null` and `undefined` must be handled explicitly; this catches most bugs                |
| `target ES2022`             | Output JS level                                       | Allows `??=`, top-level await, class fields                                              |
| `isolatedModules`           | Each file must compile on its own                     | Required by esbuild/tsx; you must write `import type` for type-only imports              |
| `noUnusedLocals/Parameters` | Unused things are errors                              | Why Express's 4th parameter is written `_next` (with eslint's `argsIgnorePattern: '^_'`) |
| `esModuleInterop`           | Default-import CommonJS packages                      | `import bcrypt from 'bcryptjs'`, `import pg from 'pg'`                                   |
| `skipLibCheck`              | Don't type-check `.d.ts` files in node_modules        | Faster, and avoids library typing conflicts                                              |

`api/tsconfig.json` adds `"module": "NodeNext", "moduleResolution": "NodeNext"`. This is real Node ESM, which is why **relative imports end in `.js`** even in `.ts` files: `import { env } from './config/env.js'`. The client uses `"moduleResolution": "bundler"`, where Vite resolves extensions, so no `.js` is needed.

**Exercise:** delete `.js` from one API import and run `pnpm typecheck`. Read the error.

---

## 2. Basic and everyday types

```ts
let count: number = 0; // annotations are usually inferred: let count = 0
const name = 'House Sparrow'; // type is the literal 'House Sparrow' because const
type LatLng = { lat: number; lng: number }; // api/src/db/geography.ts
type FieldErrors = Partial<Record<string, string[]>>; // api/src/lib/errors.ts
```

- **`type` vs `interface`:** both describe object shapes. This repo uses `type` almost everywhere. `interface` appears only where **declaration merging** is needed (see §10).
- **Optional properties:** `description?: string` in `client/src/types.ts`. The type becomes `string | undefined`.
- **Arrays:** `Sighting[]` or `Array<Sighting>`.
- **Tuples:** fixed-length arrays. `bounds: [[number, number], [number, number]]` in `MapCluster`, and the bbox schema produces `[number, number, number, number]`.

---

## 3. Union types and literal types (used everywhere)

```ts
export type SpeciesGroup = 'bird' | 'mammal' | 'reptile' | 'amphibian' | 'insect' | 'other';
status: 'needs_id' | 'verified';
role: 'user' | 'admin';
```

A union of string literals is TS's way of writing an enum. The compiler rejects `'fish'`.

**Discriminated unions** model state machines. From `client/src/pages/NewSightingPage.tsx`:

```ts
type UploadState =
  | { status: 'idle' }
  | { status: 'uploading'; progress: number }
  | { status: 'done'; photo: UploadedPhoto }
  | { status: 'error'; message: string };
```

`status` is the **discriminant**. After `if (upload.status === 'done')`, TS knows `upload.photo` exists. This is called **narrowing**. The same pattern appears in `SuggestionsState` in `lib/suggestions.ts` and in the `JobResult` type.

**Exercise:** in `NewSightingPage`, try reading `upload.photo` without the status check. See the error.

---

## 4. Narrowing

TS refines a type inside branches:

- `typeof x === 'string'`. Used in `logger.ts`: `typeof incoming === 'string' && /regex/.test(incoming)`.
- `x instanceof ApiError`. Used in `query-client.ts` and `formErrors()`.
- **Truthiness:** `if (!user) ...`.
- **`in` operator:** `'sightingId' in target` in `reports.service.ts`, where `target: { sightingId: string } | { commentId: string }`.
- **Equality on the discriminant** (§3).
- **User-defined type guards:** `(g): g is FilterGroup => groupValues.has(g as FilterGroup)` in `lib/filters.ts`. The return type `g is FilterGroup` tells TS what a `true` result means, which is how `.filter()` turns `string[]` into `FilterGroup[]`.
- **`never` for functions that never return:** `function notFound(): never { throw ... }` in `reports.service.ts`. After `if (!restored) notFound();`, TS knows `restored` is defined.

---

## 5. null, undefined, `?.`, `??`, `!`

- **Optional chaining:** `sighting.species?.commonName`. It gives `undefined` if `species` is null or undefined.
- **Nullish coalescing:** `user?.passwordHash ?? (await dummyHash)` uses the right side only if the left is `null` or `undefined`. This is not the same as `||`: `0` and `''` are kept.
- **Nullish assignment:** `queue ??= new Queue(...)` (lazy creation in `jobs/suggestions.ts`), `refreshInFlight ??= fetch(...)` (`lib/api.ts`), and `process.env.VITE_SITE_URL ??= '...'`.
- **The non-null assertion `!`:** `created!.id`, `rows[0]!`, `process.env.TEST_DATABASE_URL!`. It means "trust me, it's not null". Use it sparingly: it turns off the check and can hide bugs. The repo uses it after `.returning()` on inserts, where a row is guaranteed.
- **Why `noUncheckedIndexedAccess`-style thinking appears:** `items[0]` can be `undefined`. The repo writes `tally[0]` and then uses `top?.speciesId`.

---

## 6. Functions

- **Parameter and return types:** `export function isVerified(topVotes: number, totalVotes: number) { return ... }`. The return type `boolean` is inferred.
- **Destructuring with types:** `function snapToGrid(value: number)`, and `function toSightingDto({ sighting, species, user }: SightingRow, viewerId?: string)`.
- **Default parameters:** `export function createLimiter({ windowMs, limit, message, skipInTests = true }: LimiterOptions)`.
- **Rest and spread:** `getMapView({ bbox, zoom, viewerId, ...filters }: MapOptions)`. Here `...filters` collects the remaining properties, and its type is inferred as the rest of `MapOptions`.
- **Async functions** return `Promise<T>`: `async function verifyAccessToken(token: string): Promise<string>`.
- **Function types:** `onChange: (viewport: Viewport) => void`, `earned: (c: BadgeCounts) => boolean`.

---

## 7. Generics

Generics are type parameters, so one function or type can work with many types.

```ts
// api/src/lib/validation.ts
export function parse<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> { ... }
```

- `T extends z.ZodType` is a **constraint**: T must be a Zod schema.
- The return type `z.infer<T>` is computed from the schema. `parse(loginSchema, req.body)` therefore returns `{ email: string; password: string }` with no annotation.

```ts
// client/src/lib/api.ts
export async function apiFetch<T>(path: string, options = {}) { ... return (await res.json()) as T; }
apiFetch<{ sighting: Sighting }>(`/sightings/${id}`)
```

The caller supplies `T`. The `as T` is a **type assertion**: TS can't know what the server sends, so the code asserts it. This trusts the server.

Other generics in the repo:

- `useDebouncedValue<T>(value: T, delay = 200)`
- `pick<T>(items: T[])`
- `pickWeighted<T extends { weight: number }>(items: T[])` in `demo.ts`
- `Tabs<T extends string>` in `ProfileTabs.tsx`
- `db.execute<Row>(sql...)`
- `new Queue<SuggestionJob, Prediction>(...)`
- `Profile<U = PublicUser>`: a **default type parameter** in `types.ts`

**Exercise:** write `function first<T>(items: T[]): T | undefined` and call it with a `Sighting[]`.

---

## 8. Utility types and type operators

| Utility              | Example in repo                                                                               | Meaning                                                                                      |
| -------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `Partial<T>`         | `Partial<Filters>` in `ListOptions`                                                           | All properties optional                                                                      |
| `Record<K, V>`       | `Record<SpeciesGroup, string>` (`groupLabels`), `Record<string, string>` (API params)         | Object with keys K and values V                                                              |
| `Awaited<T>`         | `Awaited<ReturnType<typeof selectSightings>>[number]`                                         | The resolved type of a promise                                                               |
| `ReturnType<F>`      | as above                                                                                      | What a function returns                                                                      |
| `Parameters<F>`      | `Parameters<Parameters<typeof db.transaction>[0]>[0]` (the Transaction type)                  | A tuple of a function's parameter types                                                      |
| `[number]` index     | `...[number]`                                                                                 | Element type of an array                                                                     |
| `typeof value`       | `typeof users.$inferSelect`, `typeof REPORT_REASONS`                                          | The type of a value                                                                          |
| `keyof T`            | `size?: keyof typeof sizes` in `Avatar.tsx`                                                   | Union of the keys                                                                            |
| `T['prop']`          | `Sighting['status']`, `SightingsMapProps['focus']`, `Prediction['notWildlife']`               | An indexed access type                                                                       |
| `as const`           | `export const FILTER_GROUPS = [...] as const;`, `REPORT_REASONS`                              | Makes the array a readonly tuple of literals                                                 |
| `(typeof X)[number]` | `type ReportReason = (typeof REPORT_REASONS)[number]`                                         | Turns a const array into a union type: a single source of truth for runtime values and types |
| `satisfies`          | `return {...} satisfies UploadedPhoto` in `photo.ts`                                          | Checks the value matches the type without widening or narrowing the inferred type            |
| Intersection `&`     | `NearbySighting = Sighting & { distanceMeters: number }`, `LatLng & { approximate: boolean }` | Combines types                                                                               |

**Reading the hardest line in the repo:**

```ts
type SightingRow = Awaited<ReturnType<typeof selectSightings>>[number];
```

1. `selectSightings` is a function that returns a Drizzle query.
2. `ReturnType<...>` is that query type.
3. `Awaited<...>` is what awaiting it gives: an array of rows.
4. `[number]` is one row.

So the row type is derived from the query itself. Change the selected fields and the type follows.

---

## 9. Classes

```ts
export class AppError extends Error {
  status: number;
  code: string;
  fields?: FieldErrors;
  constructor(status: number, code: string, message: string, fields?: FieldErrors) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}
```

- `extends Error` makes it a real error with a stack trace. `instanceof AppError` works in the error handler.
- The client mirrors it with `ApiError`. The `ErrorBoundary` is a React class component with typed generics: `Component<Props, State>`.

---

## 10. Modules, declaration files and declaration merging

- **`export` / `import`** are ES modules. `import type { User } from '...'` imports types only, and is erased at compile time.
- **Namespace imports:** `import * as schema from './schema.js'`.
- **Declaration merging** in `api/src/types/express.d.ts`:
  ```ts
  declare global {
    namespace Express {
      interface Request {
        userId?: string;
      }
    }
  }
  export {};
  ```
  - This **adds** a property to Express's existing `Request` interface (only interfaces can merge).
  - The empty `export {}` makes the file a module, so `declare global` is allowed.
  - After this, `req.userId` type-checks everywhere.

---

## 11. Types that come from libraries (inference everywhere)

- **Drizzle:** `typeof users.$inferSelect` gives a `User` type from the table definition. Query results are typed from the `select({...})` object.
- **Zod:** `z.infer<typeof registerSchema>` gives `RegisterInput`. The schema is written **once** and both the runtime validation and the TS type come from it.
- **Env:** `env` is `z.infer` of the env schema, so `env.API_PORT` is a `number` because of `z.coerce.number()`.
- **TanStack Query:** `useQuery` infers `data` from the `queryFn` return type.
- **jose / bullmq / pino:** typed APIs.

**Big lesson:** in a well-typed codebase you rarely write types by hand. You define the source (a table, a schema) and derive the rest.

---

## 12. Type assertions: when the repo uses them, and the risk

- `(await res.json()) as T` (server responses)
- `params.get('when') as DatePreset` (then validated with a Set)
- `z.flattenError(...) as { fieldErrors: Record<string, string[]> }`
- `(err as { cause?: { code?: string } })?.cause` in `isUniqueViolation`

Assertions don't check anything at runtime. That's why runtime validation (Zod) exists at the trust boundaries: incoming requests, env vars and CLI arguments.

---

## 13. React-specific TypeScript (the client)

- **Props types:** `function Button({ variant = 'primary', loading, ...props }: ButtonProps)`.
- **`ReactNode`** for children. `ChangeEvent<HTMLInputElement>` and `FormEvent` for events. `KeyboardEvent<HTMLInputElement>` in SpeciesPicker.
- **`useState<Viewport | null>(null)`:** a generic state type.
- **`useRef(0)`** infers `MutableRefObject<number>`.
- **Context:** `createContext<AuthContextValue | null>(null)`, with a hook that throws if it's null, so consumers get a non-null type.

---

## 14. Practice plan (do these while rebuilding)

1. Write `LatLng`, `SpeciesGroup` and `Sighting` types from memory, then compare them with `client/src/types.ts`.
2. Model the upload flow as a discriminated union and write a `switch` with an exhaustive `never` check:
   ```ts
   default: { const _exhaustive: never = state; throw new Error('unhandled'); }
   ```
3. Write a generic `parse()` with Zod yourself.
4. Derive a type from a `const` array with `(typeof X)[number]`.
5. Explain `Awaited<ReturnType<typeof fn>>[number]` out loud.
6. Add `userId` to Express's `Request` with declaration merging, in a fresh project.

# Frontend Deep Dive (`client/`)

The React single-page app as built at commit `7ac85d4`. Status marks: ✅ verified · 🟡 implemented, not verified.

**About verification:** the client has **no automated tests**. Most of the UI was built without the assistant seeing it in a browser, so the user was asked to check each phase. On 24–25 Nov, the assistant reviewed every page with Playwright screenshots at desktop (1440×900) and phone (360/390 px) sizes, against the live API. "✅" below means it was seen in those screenshots or checked live. "🟡" means the code exists but it was never observed working.

---

## 1. Build and tooling

- **Vite 8** with `@vitejs/plugin-react` and `@tailwindcss/vite`.
- **The dev server runs on port 5173**, with a proxy that sends `/api` → `http://localhost:4000` and `/s/` → `http://localhost:4000`. The browser only ever talks to one origin, so cookies work, CORS is never involved, and the code uses relative URLs like `fetch('/api/...')`.
- **`process.env.VITE_SITE_URL ??= 'http://localhost:5173'`** is set in vite.config. Vite replaces `%VITE_SITE_URL%` in `index.html` at build time. On Vercel the variable is set to the real domain. It **must be set before the build**: changing it needs a redeploy, which was a deploy-day bug.
- **`build` = `tsc --noEmit && vite build`**, so type errors fail the build.
- **tsconfig:** `moduleResolution: bundler`, `jsx: react-jsx`, DOM libs, `types: ['vite/client','node']`. It extends the strict base config.

---

## 2. Bootstrapping: `main.tsx` ✅

```
<StrictMode>
  <ErrorBoundary>                 ← catches any render crash, shows the reload screen, POSTs /api/client-errors
    <BrowserRouter>               ← react-router (history API URLs)
      <QueryClientProvider>       ← TanStack Query cache
        <AuthProvider>            ← session state; must sit inside QueryClientProvider (it clears the cache)
          <App/>
```

Global imports, in order:

1. `@fontsource-variable/inter`
2. `leaflet/dist/leaflet.css`
3. `./index.css`

**Leaflet's CSS is imported here, not in the lazy map pages.** If it were loaded lazily it would arrive _after_ our CSS and override our map styles. This problem was found and fixed in Phase 6.

---

## 3. Routing: `App.tsx` ✅

| Path                | Page                  | Guard                                        | Lazy?    |
| ------------------- | --------------------- | -------------------------------------------- | -------- |
| `/` (index)         | MapPage               | —                                            | **lazy** |
| `/sightings`        | SightingsPage         | —                                            |          |
| `/sightings/:id`    | SightingDetailPage    | —                                            | **lazy** |
| `/u/:username`      | PublicProfilePage     | —                                            |          |
| `/leaderboard`      | LeaderboardPage       | —                                            |          |
| `/about`            | AboutPage             | —                                            |          |
| `/challenges/:slug` | ChallengePage         | —                                            | **lazy** |
| `/login`, `/signup` | LoginPage, SignupPage | `GuestOnly`                                  |          |
| `/profile`          | ProfilePage           | `RequireAuth`                                |          |
| `/sightings/new`    | NewSightingPage       | `RequireAuth`                                | **lazy** |
| `/admin/reports`    | AdminReportsPage      | `RequireAuth` (+ role check inside the page) |          |
| `*`                 | NotFoundPage          | —                                            |          |

- **All routes sit under `<Layout/>`**, which renders the header, an `<Outlet/>` wrapped in `<Suspense fallback={<PageLoader/>}>` (for the lazy pages), and a footer.
- **Lazy loading:** `lazy(() => import('./pages/MapPage').then(m => ({ default: m.MapPage })))`. The pages use named exports, and `lazy` needs a default export, hence the `.then`.
- **Effect:** the four pages that pull in Leaflet or exifr are split out of the main bundle, which went from about **600 KB to 265 KB** ✅.
- **`/sightings/new` is declared after `/sightings/:id`.** React Router v7+/v8 ranks routes by specificity, so a static segment like `new` beats `:id` whatever the order.

### Route guards: `auth/route-guards.tsx`

- **`RequireAuth`:**
  - Shows `<PageLoader/>` while the session is still being restored (`loading`).
  - Sends guests to `<Navigate to="/login" replace state={{ from: location.pathname }}/>`.
  - Otherwise renders `<Outlet/>`.
- **`GuestOnly`:** sends a logged-in user to `state.from`, or to `/profile`.
- **Why wait for `loading`:** on a reload, the access token is gone from memory until `/auth/refresh` returns. Without the loader, a logged-in user would be bounced to /login for a moment.

---

## 4. Talking to the API: `lib/api.ts` ✅

- **Module-level state:**
  - `accessToken`: **in memory only, never in localStorage**. An XSS bug can't read it from storage, and it disappears on reload, when the cookie restores it.
  - `refreshInFlight`: a shared promise.
  - `onSessionLost`: a callback.
- **`refreshSession()`:**
  - `refreshInFlight ??= fetch('/api/auth/refresh', { method: 'POST' })...finally(() => refreshInFlight = null)`. If five requests get a 401 at the same moment, they all await **one** refresh.
  - This matters because refresh tokens rotate. Two parallel refreshes with the same cookie would look like token theft to the server, and it would revoke every session.
- **`apiFetch<T>(path, { method, body })`:**
  1. Sends JSON with `Authorization: Bearer <token>` when there is a token.
  2. On a 401 when a token was present, it refreshes once and retries the request once. If the refresh fails, it calls `onSessionLost()`, and the AuthProvider sets the user to null.
  3. A non-OK response throws `ApiError(status, code, message + " (ref xxxxxxxx)" if there's a requestId, fields)`.
  4. A 204 returns `undefined`.
- **`formErrors(err)`:**
  - Returns `{fields, message}` for forms.
  - A non-ApiError (a network failure) becomes "Could not reach the server".
  - If the error has field errors, they are shown inline and the general message is left null.

### `lib/query-client.ts`

- `staleTime: 30_000`: data counts as fresh for 30 s, so remounting a page doesn't refetch straight away.
- `retry`: up to 2 retries, but **never for 4xx `ApiError`s**. Retrying a 404 or 403 can't change the answer.

---

## 5. Authentication on the client: `auth/` ✅

- **`auth-context.ts`:**
  - `AuthContext` and `useAuth()`, which throws if it is used outside the provider.
  - `AuthContextValue = { user, loading, login, signup, logout }`.
- **`AuthProvider.tsx`:**
  - **On mount:** it registers the session-lost handler, then calls `refreshSession()`. The `user` comes from the session, and `loading` becomes false when the call settles.
  - **`startSession(session)`:** sets the token and the user, and calls **`queryClient.clear()`**. Cached data depends on who is viewing (`isOwner`, exact locations), so it has to be dropped when that changes.
  - **`logout`:** POSTs `/auth/logout` (errors ignored), clears the token, the user and the cache.
  - The value is wrapped in `useMemo` and the callbacks in `useCallback`, so consumers don't re-render on every provider render.

---

## 6. Server state: `lib/queries.ts` (TanStack Query hooks) ✅

| Hook                                                   | Endpoint                              | Notes                                                                                                                                                                                  |
| ------------------------------------------------------ | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useSightingList(username?, status?)`                  | `/sightings` or `/users/:u/sightings` | **`useInfiniteQuery`** with `initialPageParam: null` and `getNextPageParam: last.nextCursor`                                                                                           |
| `useSighting(id, enabled)`                             | `/sightings/:id`                      | `enabled` lets MapPage call it unconditionally (the rules of hooks)                                                                                                                    |
| `useCreateSighting()`                                  | POST `/sightings`                     | `onSuccess`: `setQueryData` for the detail, then invalidates `['sightings']`, `['map']` and `['users']`                                                                                |
| `useDeleteSighting()`                                  | DELETE                                | `removeQueries` for the detail, plus the same invalidations                                                                                                                            |
| `useMe()`, `useUserProfile(u)`, `useLifeList(u)`       | users                                 |                                                                                                                                                                                        |
| `useIdentifications(id)`, `useVote(id)`                | identifications                       | The vote sends PUT or DELETE (a `null` species means withdraw). On success it **writes both returned objects into the cache** and invalidates lists, map, users, leaderboard and stats |
| `useComments`, `useAddComment`, `useDeleteComment`     | comments                              | Comments update the cache directly (append or filter) instead of refetching                                                                                                            |
| `useLeaderboard()`, `useModelStats()`                  |                                       | Stats use `staleTime` 5 min                                                                                                                                                            |
| `useMapView(viewport, filters)`                        | `/map`                                | Key `['map', bbox, zoom, filters]`; `placeholderData: keepPreviousData`, so the old markers stay on screen while new ones load (no flicker)                                            |
| `useAreaSightings(bbox, filters)`                      | `/sightings?bbox`                     | Infinite query                                                                                                                                                                         |
| `useNearbySightings(near, filters)`                    | `/sightings/nearby`                   |                                                                                                                                                                                        |
| `useSpecies(id)`                                       | `/species/:id`                        | `staleTime: Infinity`                                                                                                                                                                  |
| `useReport()`, `useModerationQueue()`, `useModerate()` | moderation                            | `useModerate` → `invalidateQueries()` (refetch everything)                                                                                                                             |
| `useChallenges()`, `useChallenge(slug)`                | challenges                            |                                                                                                                                                                                        |

**Query key design:** hierarchical arrays like `['sightings', 'list', user, status]`. Invalidating `['sightings']` refreshes every query that starts with `'sightings'` (lists, area lists, nearby, detail). `queryKeys` holds the shared ones.

---

## 7. Photo pipeline: `lib/photo.ts` ✅ (real sambar upload worked) / 🟡 HEIC

1. **`readPhotoMetadata(file)`:**
   - Runs `exifr.gps(file)` and `exifr.parse(file, ['DateTimeOriginal'])` in parallel. Errors become null.
   - Rejects a NaN or (0,0) GPS position and future dates.
2. **`preparePhoto(file)`:**
   - `createImageBitmap(file, { imageOrientation: 'from-image' })` respects the EXIF rotation.
   - It scales the image to fit 2048 px and draws it on a `<canvas>`, then calls `canvas.toBlob(..., 'image/jpeg', 0.85)`.
   - **Re-encoding drops every EXIF tag, GPS included.** This is the privacy step.
   - If the browser can't decode the file (HEIC in Chrome), it returns null and the original is uploaded. Cloudinary's delivery transformations still strip metadata when serving it.
3. **The size check:** the blob must be under 10 MB (Cloudinary free tier). The pick limit is 15 MB before resizing.
4. **`POST /api/uploads/sign`** returns the signed parameters.
5. **A `FormData` upload by XHR** sends `file`, `api_key`, `timestamp`, `signature`, `folder` and `allowed_formats`, all exactly as signed. **XHR rather than fetch, because fetch can't report upload progress** (`xhr.upload.onprogress`).
6. **It returns `{publicId, version, signature, width, height}`.** That is the proof the API checks.

### `lib/suggestions.ts`: `useSpeciesSuggestions(photo)` ✅ (mocked) / shows "unavailable" in production

- **Query 1** POSTs `/suggestions` with the photo proof. It uses `staleTime: Infinity` and `retry: false`, and its key is `['suggestions','job',publicId]`, so it runs once per photo.
- **Query 2** GETs `/suggestions/:jobId`:
  - `refetchInterval` returns 1000 ms while the status is `pending` and less than 30 s has passed since the job was queued (`dataUpdatedAt - queuedAt`). Otherwise it returns `false`, which stops the polling.
  - **`dataUpdatedAt`** is used because `dataUpdateCount` doesn't exist on TanStack query results. That was a type error during the build.
- **The result is a small state machine:** `idle | loading | unavailable | done{suggestions, notWildlife}`.

### `lib/filters.ts` ✅

- **The `Filters` object:**
  - `groups` (with 'unknown' shown as "Needs ID")
  - `speciesId`
  - `when` (any, week, month, year or custom)
  - `from` and `to` (yyyy-mm-dd)
- **`readFilters` / `writeFilters`** convert between the object and URL params (`group`, `species`, `when`, `from`, `to`). Filters live in the URL, so links can be shared and Back undoes a change.
- **`toApiParams`:**
  - Turns the presets into an ISO `from` date **rounded to the start of the day**. Otherwise the query key would change every millisecond and the cache would never hit.
  - The custom `to` date is exclusive: the next day at 00:00, which makes the chosen end date inclusive.

### `lib/format.ts`

- `timeAgo` uses `Intl.RelativeTimeFormat`.
- `formatDateTime` uses `Intl.DateTimeFormat` with medium date and short time.
- `toDateTimeInputValue` gives a local `yyyy-MM-ddTHH:mm` for `<input type="datetime-local">`, by shifting by the timezone offset before `toISOString()`.
- `groupLabels`.

---

## 8. Hooks (`hooks/`)

| Hook                                  | How it works                                                                                     | Used by                                                                              |
| ------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `useDebouncedValue(value, delay=200)` | `setTimeout` inside an effect, cleared on change                                                 | Species search (200 ms), map viewport (300 ms)                                       |
| `useMediaQuery(query)`                | **`useSyncExternalStore`**, subscribing to `matchMedia(query).addEventListener('change')`        | MapPage chooses the desktop panel or the phone bottom sheet at `(min-width: 1024px)` |
| `usePageTitle(title?)`                | Sets `document.title = "<title> · Wildlife Map"` and restores "Wildlife Sighting Map" on unmount | Every page ✅                                                                        |

---

## 9. Pages

### MapPage (`pages/MapPage.tsx`) ✅ (screenshots, live)

**State:**

- Filters come from the URL.
- `initialView` is read once from `?lat&lng&z`. The default is India: centre (22.5, 79), zoom 5.
- `viewport`, `nearMe`, `sheet` (filters, list or null), `jumpTo`.
- `isDesktop` comes from the media query.
- `selectedId` = `?s`. `linkedId` is the `?s` present when the page first loaded.

**Behaviour:**

- **Geolocation on the first visit:** if there's no position in the link and no shared sighting, `getCurrentPosition` jumps the map to zoom 12 at the visitor. If the visitor refuses, nothing happens.
- **Viewport changes** write `lat`, `lng` and `z` to the URL with **`{ replace: true }`**, so panning doesn't fill the history.
- **The 300 ms debounced viewport** drives `useMapView` and `useAreaSightings`. Near-me mode turns both off and uses `useNearbySightings`.
- **Selecting a sighting** sets `?s=<id>`, which is a _push_, so Back closes the panel. Closing it deletes `s`.
- **`focus`:** `{id, location, zoomIn: id === linkedId}` is passed down. A sighting opened from a shared link zooms in.
- **Layout:**
  - **Desktop:** a 340 px left aside (filters + list), the map, and a right `SightingPanel` (w-96). The "Near me" button moves to `right-99` while the panel is open.
  - **Phone:** full-screen map, floating **Filters (n)** and **List** buttons that open BottomSheets, and the sighting in a BottomSheet titled "Sighting".
- **GuestIntro** shows only for logged-out visitors with no sighting open. It is at the top on desktop and `bottom-20` on phones, so it doesn't cover north India. This was a review fix.
- **`isolate`** on the map wrapper creates a new stacking context, so Leaflet's high z-indexes can't cover the header menu.

### SightingDetailPage ✅

- Photo (with width and height to reserve the space), StatusBadge, species name, scientific name and group, description, model guess, user and time, note, approximate-location notice.
- `LocationMap`: a shaded 2 km circle when the location is approximate, otherwise a pin.
- IdentificationsPanel, CommentsPanel.
- Delete (owner, with a confirm step), Share (if not hidden), Report (if not the owner).
- Tab title: the species name, or "Unknown species".

### NewSightingPage ✅ (real upload done by the user) / 🟡 the location-picker path

- **The state machine:** `upload: idle | uploading{progress} | done{photo} | error{message}`.
- **`uploadRun` ref:** if the photo changes mid-upload, results from the old upload are ignored. This uses a counter compared on completion.
- **Picking a photo:**
  1. The type must be image/* and the size ≤ 15 MB.
  2. It sets the preview with `URL.createObjectURL`, which is revoked in an effect's cleanup.
  3. It starts the upload and reads the EXIF data **at the same time**.
- **Location:** if the photo has none, the LocationPicker map opens ("Tap the map"), with a "Use my location" button. The location source becomes `manual`.
- **When:** a `datetime-local` input with `max` set to now. A time read from the photo is marked "✓ Time from photo".
- **Species:** a SpeciesPicker, plus SuggestionChips (tap one to fill the species), plus a "Not sure" checkbox.
- **Note:** up to 500 characters, with a counter.
- **Posting:** the button is disabled until the upload is done, a location is set, and a species is chosen or "Not sure" is ticked. `missingHint()` explains what is still missing. On success the page navigates to the new sighting. On error, field errors appear inline.

### SightingsPage ✅

- Tabs: All / Needs ID (the `status` filter).
- A model-accuracy line (from `/stats/model`), a leaderboard link, and a SightingGrid with "Load more".

### ProfilePage / PublicProfilePage ✅

- **ProfileCard:** avatar initial, username, joined date, counts, badges, and the email on your own profile only.
- **ProfileTabs:** Sightings | Life list.
- **ProfilePage** uses `/users/me`, not the session, so the stats are always fresh.

### LeaderboardPage ✅

`LeaderboardTable`: the top 20, with your own row underneath if you're outside them. Plus `ChallengeList`, which is hidden when there are no challenges.

### ChallengePage ✅ (API tested; page 🟡, never seen with real data)

- A countdown (`timeLeft`), the dates (`formatChallengeDates`, where the end is midnight after the last day, so it steps back a moment), and the totals.
- `ChallengeMap`: a circle and pins, using popups because it has no `onSelect`.
- `FoundList`, grouped by species group, showing who found each species first.
- The leaderboard.

### AdminReportsPage ✅ (API tested; page 🟡)

- Redirects anyone who isn't an admin to `/`.
- Lists the sightings and comments in the queue, with `HiddenTag`, `ReportSummary` (counts per reason) and the model flag.
- Restore and Delete buttons.

### Others

- **AboutPage:** how it works, how sensitive species are protected, photo privacy.
- **LoginPage / SignupPage:** AuthCard + TextField + FormError. They redirect to `state.from`.
- **NotFoundPage.**

---

## 10. Components

### Layout and shell

- **`Layout.tsx`:**
  - **Header:** Logo, then the NavLinks: Map (`hidden sm:block`), Sightings, Leaderboard (text on desktop, a **trophy icon** with `aria-label` on phones), then "+ Add" and the UserMenu, or Log in / Sign up.
  - `fullBleed` when `pathname === '/'`: no padding and no footer on the map.
  - The footer links to "About & privacy".
- **`UserMenu.tsx`:** a dropdown with Profile, About, Reports (admins only) and Log out. It closes on an outside click or Escape.
- **`Logo.tsx`:** has `aria-label="Wildlife Map"`.
- **`ErrorBoundary.tsx`:** a class component, because there are no error-boundary hooks. `getDerivedStateFromError` gives `{crashed: true}`, and `componentDidCatch` POSTs `/api/client-errors`. 🟡 it has never been seen triggering.

### Map (`components/map/`)

- **`BaseTiles.tsx`:**
  - Esri World Street Map tiles: `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}`. Note the order: **y before x**.
  - `maxZoom 19`, short attribution.
  - Used by all 4 maps. A new tile host must also be added to the CSP `img-src` in `vercel.json`.
- **`SightingsMap.tsx`:**
  - `MapContainer` holds: `BaseTiles`, `ViewportWatcher`, `JumpTo`, `FocusOn`, the near-me `Circle` + `FitCircle`, `ClusterMarker`s, and either a `SightingMarker` or a `StackMarker` per point.
  - **`ViewportWatcher`:**
    - Reports the clamped bbox (Leaflet can report longitudes beyond ±180 when zoomed out, and PostGIS rejects them), the zoom and the centre, on `moveend` and once at the start.
    - **It keeps the callback in a ref**, so the listener isn't re-registered every time the URL changes.
  - **`JumpTo`:** `map.setView` when `target` changes.
  - **`FocusOn`:**
    - When a different sighting opens: if `zoomIn` (from a shared link), it does `setView(location, approximate ? 12 : 14)`. Otherwise, only if the sighting is off screen, it does `setView(location, max(zoom, 14))`.
    - **The effect deliberately depends on `[map, id]` only**, so refreshed data doesn't move the map. There is an eslint-disable comment for that.
    - It is a component _inside_ the map because the map instance comes from `useMap()`, which also avoids calling setState in an effect.
  - **`FitCircle`:** `fitBounds` on the near-me circle.
  - **`ClusterMarker`:** a `divIcon` bubble sized 32/40/48 by count. A click calls `fitBounds(cluster.bounds, { padding: 48, maxZoom: 18 })`.
  - **`stackByPoint`:** groups sightings with identical lat/lng (to 6 decimals). Sensitive sightings snapped to the same cell stack this way too.
  - **`SightingMarker`:**
    - A `CircleMarker` with the CSS classes `pin pin-<group>` plus `pin-approx` (dashed hollow ring) and `pin-selected`.
    - If it has `onSelect`, a click selects it. Without one (the challenge map), it shows a `SightingPopup`.
  - **`StackMarker`:** a numbered `divIcon` (`map-cluster map-stack`, with a dashed border) whose popup is a `StackPopup` list. Picking one closes the popup and selects it.
- **`SightingPanel.tsx`:** `SightingPanelContent({id})` shows the photo, badge, names, description, user and time, note, approximate notice, ID and comment counts, "Open full page →" and Share. `SightingPanel` is the desktop aside with a ✕.
- **`FilterPanel.tsx`:** group chips (the coloured dots double as the legend), a SpeciesPicker that looks up the name when a link only has the id (it remounts once the name loads), and the date presets with custom date inputs.
- **`AreaList.tsx`:** a compact list of rows that select the sighting, with "Load more".
- **`NearMeControl.tsx`:** asks for the position once (never saved) and offers radius buttons for 1, 5, 10 and 25 km.
- **`MapLegend.tsx`.**
- **`GuestIntro.tsx`:** "Spot it. Share it. Name it." with Sign up and How it works. It can be dismissed, and the dismissal is stored in `localStorage` (`guest-intro-dismissed`) inside try/catch, because storage can be blocked.
- **`SightingPopup.tsx`.**
- **`StackPopup.tsx`.**

### Sightings

- **`SpeciesPicker.tsx`:** an accessible combobox.
  - **ARIA:** `role="combobox"`, `aria-expanded`, `aria-activedescendant`, and a listbox of options.
  - **Search:** debounced by 200 ms, with `keepPreviousData` and a 5-minute stale time.
  - **Keyboard:** arrows, Enter and Escape.
  - **Mouse:** **`onMouseDown` + preventDefault** instead of onClick, so the input doesn't blur and close the list before the click lands.
  - **"Derived state from props":** when the value is set from outside (a suggestion chip), `if (value !== shownValue) { setShownValue(value); setQuery(...) }` runs _during render_. This is the officially recommended alternative to an effect.
- **`SuggestionChips.tsx`:** loading ("Looking at your photo…"), unavailable ("Species suggestions aren't available right now."), the not-wildlife notice, or the chips with percentages.
- **`maps.tsx`:**
  - **`LocationPicker`:** click to pick, with `FollowPin` moving the map when the pin is set from outside.
  - **`LocationMap`:** read-only, with `scrollWheelZoom={false}`.
- **`ShareButton.tsx`:** `navigator.share` (the phone's share sheet). Failing that, `navigator.clipboard.writeText` with "Link copied", and failing that, `window.prompt`. It shares `${origin}/s/${id}`.
- **`SightingCard`, `SightingGrid`, `StatusBadge`.**

### Community

- **`IdentificationsPanel.tsx`:**
  - The list shows a "poster" tag.
  - **Buttons:**
    - ✓ Agree, when there's a current species and you haven't voted for it.
    - Suggest a species / Suggest another species / Change my ID.
    - Withdraw my ID.
  - **The model shortcut:** "Use the model's guess: X", shown when it differs from the current ID.
  - **Guests** see "Log in to help identify".
- **`CommentsPanel.tsx`:** a list, a textarea (up to 1000 characters), delete for your own comments, and a Report button per comment.
- **`ReportButton.tsx`:** a small "Report" link that opens the reason radio buttons inline.

### Profile and UI

- **Profile:** `BadgeList` (earned badges in colour, the rest greyed out), `LifeList` (grouped by species group), and `ProfileTabs` (also exports a generic `Tabs<T extends string>`).
- **UI:**
  - `Button`: variants primary, ghost and danger, with a `loading` prop.
  - `TextField`: label, error and hint.
  - `Avatar`: the first letter of the username.
  - `PageLoader`, `FormError`, `BottomSheet`.
  - **`BottomSheet`** is `fixed inset-0 z-30 lg:hidden`. A backdrop click or Escape closes it, it uses `role="dialog"` and `aria-modal`, and it has a max height of 75dvh.

---

## 11. Styling: `index.css` + Tailwind 4 ✅

- **`@import 'tailwindcss'`.** There's no tailwind.config file; v4 is configured in CSS.
- **Colour tokens on `:root`:**
  - `--canvas #f7f7f2`, `--surface #fff`, `--ink #1c2420`, `--muted #5d6a62`, `--line #e2e5dc`
  - `--accent #2f6b3a` (forest green), with `-hover`, `-ink` and `-soft` variants
  - `--danger`
- **Dark mode:** `@media (prefers-color-scheme: dark)` swaps the token values, so it follows the system setting automatically. There's no manual toggle.
- **`@theme inline { --color-canvas: var(--canvas); ... }`** exposes the tokens as Tailwind classes: `bg-canvas`, `text-muted`, `border-line`, `bg-accent`.
- **Species group colours** (`--g-bird` and friends, with dark variants) are used by `.pin-<group>`, the filter chips and the legend.
- **Map classes:**
  - `.pin-approx` is a hollow dashed ring. `.pin-selected` highlights the selected pin.
  - `.map-cluster` is the bubble, and `.map-stack` adds a dashed border.
  - `.near-me-area`, `.map-pin`, `.map-area`.
  - The Leaflet popup is themed, and the `.leaflet-container` z-index is fixed.
- **Font:** Inter Variable, self-hosted.
- **Responsive breakpoints:** `sm` (640 px) changes the header, and `lg` (1024 px) changes the map page layout.

---

## 12. `index.html`, `public/` and `vercel.json`

- **`index.html`:**
  - Viewport meta, description, `favicon.svg`, `theme-color #2f6b3a`.
  - **OG tags:** `og:type website`, `og:site_name`, `og:title`, `og:description` ("Spot it. Share it. Name it."), `og:url` and `og:image` = `%VITE_SITE_URL%/og.png`, `twitter:card summary_large_image`.
- **`public/og.png`:** 1200×630. It was generated with PIL during the build session.
- **`vercel.json`:**
  - **Rewrites:** `/api/:path*` and `/s/:id` go to Render. `/((?!assets/).*)` goes to `/index.html` (the SPA fallback, which excludes hashed assets).
  - **Headers on everything:**
    - `X-Content-Type-Options: nosniff`
    - `Referrer-Policy: strict-origin-when-cross-origin`
    - `Permissions-Policy: camera=(), microphone=(), geolocation=(self)`
    - **CSP:**
      - `default-src 'self'`, `script-src 'self'`
      - `style-src 'self' 'unsafe-inline'`: Leaflet and React set inline styles.
      - `img-src 'self' data: blob: https://res.cloudinary.com https://server.arcgisonline.com`: data URLs for the demo placeholder, blob URLs for the upload preview.
      - `font-src 'self'`
      - `connect-src 'self' https://api.cloudinary.com`: the direct upload.
      - `frame-ancestors 'none'`: no clickjacking. `base-uri 'self'`, `form-action 'self'`.
  - **`/assets/*`** gets `Cache-Control: public, max-age=31536000, immutable`. The file names contain content hashes, so they can be cached forever.
- **Verified live:** with the Esri tiles there were 0 CSP violations (44 tiles loaded).

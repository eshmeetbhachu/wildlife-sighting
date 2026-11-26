# Learn 05: React 19, React Router, TanStack Query, Leaflet and Tailwind

---

## 1. React fundamentals, as used here

### 1.1 Components and JSX

A component is a function that returns JSX. Props come in as a single object:

```tsx
export function StatusBadge({ status }: { status: Sighting['status'] }) { ... }
```

- **JSX is compiled** to `jsx()` calls (`"jsx": "react-jsx"` in tsconfig).
- **Lists need `key`:** `clusters.map(c => <ClusterMarker key={`${c.lat},${c.lng}`} ... />)`.

### 1.2 State and re-rendering

- `const [x, setX] = useState(initial)`. Calling `setX` schedules a re-render.
- **Lazy initial state** runs only once: `useState(() => readInitialView(params))` in MapPage, which reads the URL once.
- **Functional updates:** `setParams(current => { const u = new URLSearchParams(current); ...; return u; })`.

### 1.3 Effects: `useEffect`

They are for **synchronising with things outside React**: the DOM, timers, browser APIs, Leaflet.

```ts
useEffect(() => {
  const timer = setTimeout(() => setDebounced(value), delay);
  return () => clearTimeout(timer); // cleanup runs before the next effect and on unmount
}, [value, delay]); // dependency array
```

**Effects in the repo:**

- debounce timers
- the keydown listener in BottomSheet
- revoking the photo preview URL
- geolocation on the map's first visit
- `document.title`
- Leaflet `map.setView` / `map.on('moveend')`

**What React 19 lint pushes against:** calling `setState` inside effects just to derive state. The repo does two things instead:

1. **Derive state during render.** SpeciesPicker's `if (value !== shownValue) { setShownValue(value); setQuery(...) }`, the documented "adjusting state when a prop changes" pattern.
2. **Use an imperative API** inside a child component (FocusOn calls `map.setView`, not React state).

### 1.4 Refs

- **Mutable values that don't trigger re-renders.** `uploadRun = useRef(0)` ignores stale upload results. In `ViewportWatcher`, `onChangeRef.current = onChange` keeps the latest callback without re-subscribing the listener.

### 1.5 Memoisation

- `useMemo` to build Leaflet `divIcon`s only when the count changes.
- `useCallback` for handlers passed down (`selectSighting`, `closeSheet`).
- `useMemo` for the AuthContext value.

### 1.6 Context

`AuthContext` with `useAuth()`. The provider wraps the app, and the hook throws outside it.

### 1.7 `useSyncExternalStore`

The correct way to subscribe to external mutable sources (here `window.matchMedia`) without tearing. See `useMediaQuery`.

### 1.8 Error boundaries

A class component with `static getDerivedStateFromError` and `componentDidCatch`. Hooks can't catch render errors.

### 1.9 Code splitting: `React.lazy` and `<Suspense>`

```ts
const MapPage = lazy(() => import('./pages/MapPage').then(m => ({ default: m.MapPage })));
<Suspense fallback={<PageLoader/>}><Outlet/></Suspense>
```

This cut the main bundle from 600 KB to 265 KB.

### 1.10 StrictMode

In development it renders twice and runs effects twice, to surface impure code. A one-off effect like the refresh on mount is still safe, because the refresh function shares a single in-flight promise.

### 1.11 Accessibility patterns used

- The combobox ARIA in SpeciesPicker
- `role="dialog" aria-modal` in BottomSheet
- `aria-label` on icon links
- `sr-only` file input labels

---

## 2. React Router (v8; the API is the same as v7's "declarative mode")

| API                                                      | Purpose                         | Repo                                |
| -------------------------------------------------------- | ------------------------------- | ----------------------------------- |
| `<BrowserRouter>`                                        | History-API routing             | main.tsx                            |
| `<Routes><Route path element>`                           | Route table                     | App.tsx                             |
| Layout route `<Route element={<Layout/>}>` + `<Outlet/>` | Shared header and footer        | Layout.tsx                          |
| Pathless guard routes `<Route element={<RequireAuth/>}>` | Protect children                | route-guards.tsx                    |
| `<Navigate to replace state>`                            | Redirect                        | guards, AdminReportsPage            |
| `useParams()`                                            | `:id`, `:slug`, `:username`     | detail pages                        |
| `useSearchParams()`                                      | Read and write the query string | MapPage (lat, lng, z, filters, s)   |
| `useNavigate()`                                          | Navigate in code                | after posting or deleting           |
| `useLocation()`                                          | Current path and state          | Layout (fullBleed), guards (`from`) |
| `<Link>`, `<NavLink className={({isActive}) => ...}>`    | Links                           | everywhere                          |

**URL-as-state pattern:**

- `setParams(fn, { replace: true })` for map moves, so they don't pile up in history.
- Plain `setParams` for opening a sighting, so Back closes it.

---

## 3. TanStack Query v5 (server state)

### 3.1 Why

Server data is a **cache**, not app state. TanStack Query handles fetching, caching, de-duplicating, refetching, pagination, mutations and polling.

### 3.2 Core API

```ts
const { data, error, isPending, isError } = useQuery({
  queryKey: ['sightings', 'detail', id],       // identity of this data; arrays, hierarchical
  queryFn: () => apiFetch(...),
  enabled: Boolean(id),                         // don't run until ready
  staleTime: 30_000,                            // fresh for 30 s, no refetch on remount
  placeholderData: keepPreviousData,            // keep old data while the new key loads (map!)
  refetchInterval: (query) => condition ? 1000 : false,   // polling (suggestions)
  retry: false,
});
```

| Concept            | Meaning                                                                          |
| ------------------ | -------------------------------------------------------------------------------- |
| **queryKey**       | Cache key. Same key = same cache entry, shared by every component                |
| **stale vs fresh** | Stale data is shown and refetched in the background on mount, focus or reconnect |
| **gcTime**         | How long unused data stays cached (default 5 min)                                |
| **isPending**      | No data yet                                                                      |
| **enabled**        | A dependent query only runs when its input exists                                |
| **select**         | Transform data (not used; the repo does `.then(d => d.sighting)` in queryFn)     |

### 3.3 Infinite queries (cursor pagination)

```ts
useInfiniteQuery({
  queryKey,
  queryFn: ({ pageParam }) => fetchPage(pageParam),
  initialPageParam: null as string | null,
  getNextPageParam: (lastPage) => lastPage.nextCursor, // null = no more
});
// data.pages.flatMap(p => p.items), fetchNextPage(), hasNextPage, isFetchingNextPage
```

### 3.4 Mutations and cache updates

```ts
useMutation({
  mutationFn: (input) => apiFetch('/sightings', { method: 'POST', body: input }),
  onSuccess: (sighting) => {
    queryClient.setQueryData(['sightings', 'detail', sighting.id], sighting); // put the result in the cache
    queryClient.invalidateQueries({ queryKey: ['sightings'] }); // mark related data stale → refetch
  },
});
```

- **Invalidation is by prefix:** `['sightings']` matches `['sightings','list',...]`, `['sightings','area',...]` and the rest.
- **Direct cache edits** for comments (`setQueryData(old => [...old, c])`) avoid a refetch.
- **`queryClient.clear()`** on login and logout, because the data depends on the viewer.

### 3.5 Global defaults (`query-client.ts`)

- 30 s `staleTime`.
- `retry` only for network and 5xx errors, at most 2 times.

### 3.6 Polling pattern (`lib/suggestions.ts`)

1. Query A: POST to queue the job (once per photo).
2. Query B: GET the status with `refetchInterval` returning 1000 while pending and less than 30 s have passed. It compares `dataUpdatedAt` to time the give-up.

---

## 4. Leaflet and react-leaflet

### 4.1 Leaflet concepts

- **Map:** a container with a centre, a zoom, and **tile layers** (256 px images per z/x/y, here Esri's `{z}/{y}/{x}`).
- **Vector layers:** `CircleMarker` (pixel radius, used for pins), `Circle` (metre radius, used for the near-me area, approximate locations and the challenge area), `Marker` with a `divIcon` (HTML, used for clusters and stacks).
- **Events:** `moveend`, `click`, and others.
- **Methods:** `setView(center, zoom)`, `fitBounds(bounds, {padding, maxZoom})`, `getBounds()`, `getZoom()`, `getCenter()`, `closePopup()`.
- **Leaflet is imperative**, so in React you reach it through a hook.

### 4.2 react-leaflet v5

| API                                                                                     | Use                                                                                                     |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `<MapContainer center zoom className>`                                                  | Creates the map. Its **props are only read on first render**, so later moves must go through `useMap()` |
| `<TileLayer url attribution maxZoom>`                                                   | Base tiles (BaseTiles.tsx)                                                                              |
| `<CircleMarker center radius pathOptions eventHandlers>`                                | Sighting pins (`pathOptions.className` for CSS colours)                                                 |
| `<Circle center radius>`                                                                | Areas in metres                                                                                         |
| `<Marker position icon title eventHandlers>` + `L.divIcon({html, className, iconSize})` | Clusters and stacks                                                                                     |
| `<Popup>`                                                                               | Popups                                                                                                  |
| `useMap()`                                                                              | Get the Leaflet map inside a child of MapContainer                                                      |
| `useMapEvents({ click })`                                                               | Event hooks (LocationPicker)                                                                            |

**The "controller component" pattern** used several times: a component that renders `null` but calls `useMap()` and runs effects (`ViewportWatcher`, `JumpTo`, `FocusOn`, `FitCircle`, `FollowPin`, `ClickToPick`). This is how you drive an imperative library from React state.

### 4.3 Styling the map with CSS classes

`pathOptions={{ className: 'pin pin-bird pin-approx' }}` puts classes on the SVG path, which index.css styles with CSS variables. Colours then follow dark mode. `.leaflet-container` z-index and `isolate` keep the map under the menus.

---

## 5. Tailwind CSS 4

- **Utility classes:** `flex`, `gap-2`, `rounded-xl`, `px-3`, `text-sm`, `lg:block`, `hover:underline`, `dark` via tokens.
- **v4 is CSS-first:** `@import 'tailwindcss'` and `@theme inline { --color-accent: var(--accent); }` create `bg-accent`, `text-accent`, `border-accent` and so on. There's no JS config file.
- **Design tokens** are CSS variables on `:root`, overridden in `@media (prefers-color-scheme: dark)`. One change re-themes the whole app.
- **Responsive prefixes:** `sm:` (≥640 px) and `lg:` (≥1024 px). The app is designed mobile-first.
- **Arbitrary values:** `w-[340px]`, `h-[calc(100dvh-57px)]`, `max-h-[75dvh]`, `accent-[var(--accent)]`.

---

## 6. Browser APIs used

| API                                                                            | Where                                                 |
| ------------------------------------------------------------------------------ | ----------------------------------------------------- |
| `navigator.geolocation.getCurrentPosition`                                     | MapPage first visit, NearMeControl, "Use my location" |
| `createImageBitmap(file, {imageOrientation:'from-image'})` + `<canvas>.toBlob` | photo resizing                                        |
| `URL.createObjectURL` / `revokeObjectURL`                                      | photo preview                                         |
| `XMLHttpRequest` + `upload.onprogress`                                         | upload progress                                       |
| `navigator.share`, `navigator.clipboard.writeText`, `window.prompt`            | ShareButton                                           |
| `window.matchMedia`                                                            | useMediaQuery                                         |
| `localStorage` (in try/catch)                                                  | GuestIntro dismissal                                  |
| `Intl.RelativeTimeFormat`, `Intl.DateTimeFormat`                               | lib/format.ts                                         |

---

## 7. Exercises

1. Build `useDebouncedValue` and use it in a search input.
2. Write a `useQuery` for `/api/species?q=` with `keepPreviousData`, and see why the list no longer flickers.
3. Write a `useInfiniteQuery` against `/api/sightings` with a "Load more" button.
4. Make a mutation that invalidates `['sightings']`. Watch the Network tab to see which queries refetch.
5. Build a react-leaflet map with a `ViewportWatcher` controller that prints the bbox on `moveend`.
6. Put the map centre in the URL with `useSearchParams`, using `replace` for moves.
7. Model a form's upload as a discriminated-union state machine.
